import { createHash } from "node:crypto";
import type { KnowledgeGraph } from "../types.js";
import { validateGraph } from "../schema.js";
import type { GenerationManifest, GenerationPointer } from "./index.js";

export interface RemoteGenerationOptions {
  branch?: string;
  token?: string;
  fetcher?: typeof fetch;
  limit?: number;
}

export interface RemoteGeneration {
  graph: KnowledgeGraph;
  manifest: GenerationManifest;
  pointer?: GenerationPointer;
}

export interface RemoteGenerationDiff {
  from: string;
  to: string;
  nodes: { added: string[]; removed: string[]; changed: string[] };
  edges: { added: string[]; removed: string[]; changed: string[] };
}

const GENERATION_ID_PATTERN = /^[0-9TZ-]+-[a-f0-9]{12}$/;

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function validateRemoteLocation(repository: string, branch: string): void {
  const repositoryParts = repository.split("/");
  if (repositoryParts.length !== 2
    || repositoryParts.some((part) => !/^[A-Za-z0-9_.-]+$/.test(part)
      || part === "." || part === "..")) {
    throw new Error("repository must use owner/name format");
  }
  const branchSegments = branch.split("/");
  if (!/^[A-Za-z0-9._-]+(?:\/[A-Za-z0-9._-]+)*$/.test(branch)
    || branchSegments.some((segment) => segment.startsWith(".")
      || segment.endsWith(".") || segment.endsWith(".lock") || segment.includes(".."))) {
    throw new Error("storage branch must be a valid branch name");
  }
}

function createReader(repository: string, branch: string, options: RemoteGenerationOptions) {
  const fetcher = options.fetcher ?? fetch;
  const apiBase = `https://api.github.com/repos/${repository}/contents`;
  const headers: Record<string, string> = {
    Accept: "application/vnd.github.raw+json",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (options.token) headers.Authorization = `Bearer ${options.token}`;

  return async (path: string): Promise<Response> => fetcher(
    `${apiBase}/${path.split("/").map(encodeURIComponent).join("/")}?ref=${encodeURIComponent(branch)}`,
    { headers },
  );
}

async function readGeneration(
  repository: string,
  generationId: string,
  options: RemoteGenerationOptions,
): Promise<RemoteGeneration> {
  if (!GENERATION_ID_PATTERN.test(generationId)) {
    throw new Error("Invalid remote generation ID");
  }
  const branch = options.branch ?? "ua-graphs";
  validateRemoteLocation(repository, branch);
  const readFile = createReader(repository, branch, options);
  const generationPath = `generations/${generationId}`;
  const [manifestResponse, graphResponse] = await Promise.all([
    readFile(`${generationPath}/manifest.json`),
    readFile(`${generationPath}/knowledge-graph.json`),
  ]);
  if (!manifestResponse.ok || !graphResponse.ok) {
    throw new Error("Remote generation is incomplete or unavailable");
  }

  let manifest: GenerationManifest;
  try {
    manifest = JSON.parse(await manifestResponse.text()) as GenerationManifest;
  } catch {
    throw new Error("Remote generation manifest is not valid JSON");
  }
  const graphText = await graphResponse.text();
  if (manifest.generationId !== generationId || manifest.status !== "success"
    || manifest.repository !== repository) {
    throw new Error("Remote generation manifest does not match its repository or identifier");
  }
  if (manifest.analyzerCommitSha !== undefined
    && !/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/i.test(manifest.analyzerCommitSha)) {
    throw new Error("Remote generation manifest has an invalid analyzer commit SHA");
  }
  if (sha256(graphText) !== manifest.graphSha256) {
    throw new Error("Remote graph checksum mismatch");
  }

  let graph: KnowledgeGraph;
  try {
    graph = JSON.parse(graphText) as KnowledgeGraph;
  } catch {
    throw new Error("Remote graph is not valid JSON");
  }
  const validation = validateGraph(graph);
  if (!validation.success) {
    throw new Error(`Remote graph failed validation: ${validation.fatal ?? "unknown error"}`);
  }
  if (manifest.schemaVersion !== graph.version) {
    throw new Error("Remote graph schema version does not match generation manifest");
  }
  if (graph.project.gitCommitHash !== manifest.commitSha) {
    throw new Error("Remote graph commit provenance is inconsistent");
  }
  if (graph.nodes.length !== manifest.nodeCount || graph.edges.length !== manifest.edgeCount) {
    throw new Error("Remote graph counts do not match generation manifest");
  }
  return { graph, manifest };
}

/**
 * Read the latest immutable graph from a GitHub storage branch.
 * Private-repository tokens are used only for the read requests and are never
 * persisted or included in errors.
 */
export async function fetchLatestPublishedGraph(
  repository: string,
  options: RemoteGenerationOptions = {},
): Promise<RemoteGeneration> {
  const branch = options.branch ?? "ua-graphs";
  validateRemoteLocation(repository, branch);
  const readFile = createReader(repository, branch, options);
  const response = await readFile("latest.json");
  if (!response.ok) {
    throw new Error(`Unable to read latest graph pointer (HTTP ${response.status})`);
  }

  let pointer: GenerationPointer;
  try {
    pointer = JSON.parse(await response.text()) as GenerationPointer;
  } catch {
    throw new Error("Remote latest pointer is not valid JSON");
  }
  if (!pointer || typeof pointer.generationId !== "string"
    || !GENERATION_ID_PATTERN.test(pointer.generationId)
    || typeof pointer.commitSha !== "string" || !pointer.commitSha.trim()
    || !Number.isFinite(Date.parse(pointer.updatedAt))) {
    throw new Error("Remote latest pointer is invalid");
  }

  const generation = await readGeneration(repository, pointer.generationId, options);
  if (pointer.commitSha !== generation.manifest.commitSha
    || pointer.updatedAt !== generation.manifest.completedAt) {
    throw new Error("Remote latest pointer provenance does not match its generation");
  }
  return { ...generation, pointer };
}

export async function fetchPublishedGeneration(
  repository: string,
  generationId: string,
  options: RemoteGenerationOptions = {},
): Promise<RemoteGeneration> {
  return readGeneration(repository, generationId, options);
}

export async function listPublishedGenerations(
  repository: string,
  options: RemoteGenerationOptions = {},
): Promise<GenerationManifest[]> {
  const branch = options.branch ?? "ua-graphs";
  validateRemoteLocation(repository, branch);
  const limit = options.limit ?? 50;
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new Error("remote history limit must be an integer between 1 and 100");
  }
  const fetcher = options.fetcher ?? fetch;
  const apiBase = `https://api.github.com/repos/${repository}/contents/generations?ref=${encodeURIComponent(branch)}`;
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  const response = await fetcher(apiBase, { headers });
  if (!response.ok) {
    throw new Error(`Unable to list remote graph history (HTTP ${response.status})`);
  }

  const entries = await response.json() as Array<{ name?: string; type?: string }>;
  if (!Array.isArray(entries)) throw new Error("Remote generation listing is invalid");
  const readFile = createReader(repository, branch, options);
  const generationEntries = entries
    .filter((entry) => entry.type === "dir" && typeof entry.name === "string"
      && GENERATION_ID_PATTERN.test(entry.name))
    .sort((a, b) => b.name!.localeCompare(a.name!))
    .slice(0, limit);
  const manifests = await Promise.all(generationEntries.map(async (entry) => {
      const response = await readFile(`generations/${entry.name}/manifest.json`);
      if (!response.ok) throw new Error(`Remote generation manifest unavailable: ${entry.name}`);
      let manifest: GenerationManifest;
      try {
        manifest = JSON.parse(await response.text()) as GenerationManifest;
      } catch {
        throw new Error(`Remote generation manifest is invalid: ${entry.name}`);
      }
      if (manifest.generationId !== entry.name || manifest.repository !== repository
        || manifest.status !== "success") {
        throw new Error(`Remote generation provenance mismatch: ${entry.name}`);
      }
      return manifest;
    }));
  return manifests.sort((a, b) => b.completedAt.localeCompare(a.completedAt));
}

function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  if (value && typeof value === "object") {
    const object = value as Record<string, unknown>;
    return `{${Object.keys(object).sort().map((key) => `${JSON.stringify(key)}:${stableJson(object[key])}`).join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

function compareItems(
  before: Map<string, string>,
  after: Map<string, string>,
): { added: string[]; removed: string[]; changed: string[] } {
  const added: string[] = [];
  const removed: string[] = [];
  const changed: string[] = [];
  for (const [id, value] of after) {
    if (!before.has(id)) added.push(id);
    else if (before.get(id) !== value) changed.push(id);
  }
  for (const id of before.keys()) if (!after.has(id)) removed.push(id);
  return { added: added.sort(), removed: removed.sort(), changed: changed.sort() };
}

function keyed<T>(items: T[], key: (item: T) => string): Map<string, string> {
  const groups = new Map<string, string[]>();
  for (const item of items) {
    const id = key(item);
    const values = groups.get(id) ?? [];
    values.push(stableJson(item));
    groups.set(id, values);
  }
  return new Map([...groups].map(([id, values]) => [id, JSON.stringify(values.sort())]));
}

export async function comparePublishedGenerations(
  repository: string,
  fromId: string,
  toId: string,
  options: RemoteGenerationOptions = {},
): Promise<RemoteGenerationDiff> {
  const [from, to] = await Promise.all([
    readGeneration(repository, fromId, options),
    readGeneration(repository, toId, options),
  ]);
  return {
    from: fromId,
    to: toId,
    nodes: compareItems(
      keyed(from.graph.nodes, (node) => node.id),
      keyed(to.graph.nodes, (node) => node.id),
    ),
    edges: compareItems(
      keyed(from.graph.edges, (edge) => JSON.stringify([edge.source, edge.type, edge.target])),
      keyed(to.graph.edges, (edge) => JSON.stringify([edge.source, edge.type, edge.target])),
    ),
  };
}
