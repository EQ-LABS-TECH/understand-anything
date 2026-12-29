import { createHash } from "node:crypto";
import type { KnowledgeGraph } from "../types.js";
import { validateGraph } from "../schema.js";
import type { GenerationIndex, GenerationManifest, GenerationPointer } from "./index.js";

export interface RemoteGenerationOptions {
  branch?: string;
  token?: string;
  fetcher?: typeof fetch;
  limit?: number;
  before?: string;
  cacheTtlMs?: number;
}

export interface RemoteGeneration {
  graph: KnowledgeGraph;
  graphText: string;
  manifest: GenerationManifest;
  pointer?: GenerationPointer;
  index?: GenerationIndex;
}

export interface RemoteGenerationDiff {
  from: string;
  to: string;
  nodes: { added: string[]; removed: string[]; changed: string[] };
  edges: { added: string[]; removed: string[]; changed: string[] };
}

const GENERATION_ID_PATTERN = /^[0-9TZ-]+-[a-f0-9]{12}$/;
const SHA256_PATTERN = /^[a-f0-9]{64}$/i;
const ANALYZER_SHA_PATTERN = /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/i;
const DEFAULT_CACHE_TTL_MS = 30_000;
const MAX_REMOTE_CACHE_ENTRIES = 32;
const MAX_REMOTE_CACHE_BODY_CHARS = 5_000_000;

interface CachedRemoteResponse {
  body: string;
  status: number;
  headers: [string, string][];
  etag?: string;
  lastModified?: string;
  fetchedAt: number;
}

const remoteResponseCache = new Map<string, CachedRemoteResponse>();

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function clearRemoteGenerationCache(): void {
  remoteResponseCache.clear();
}

function validateRemoteLocation(repository: string, branch: string): void {
  const repositoryParts = repository.split("/");
  if (repositoryParts.length !== 2
    || repositoryParts.some((part) => !/^[A-Za-z0-9_.-]+$/.test(part)
      || part === "." || part === "..")) {
    throw new Error("repository must use owner/name format");
  }
  const branchSegments = branch.split("/");
  const invalidBranchCharacters = /[\x00-\x20\x7f~^:?*\[\]\\]/;
  if (!branch || branch === "@" || branch.startsWith("/") || branch.endsWith("/")
    || branch.includes("//") || branch.includes("..") || branch.includes("@{")
    || invalidBranchCharacters.test(branch)
    || branchSegments.some((segment) => segment.startsWith(".")
      || segment.endsWith(".") || segment.endsWith(".lock"))) {
    throw new Error("storage branch must be a valid branch name");
  }
}

function rateLimitError(response: Response): Error {
  const retryAfter = response.headers.get("retry-after");
  const reset = response.headers.get("x-ratelimit-reset");
  const remaining = response.headers.get("x-ratelimit-remaining");
  let retryAt: Date | null = null;
  if (retryAfter) {
    const seconds = Number(retryAfter);
    retryAt = Number.isFinite(seconds)
      ? new Date(Date.now() + Math.max(0, seconds) * 1000)
      : Number.isFinite(Date.parse(retryAfter)) ? new Date(retryAfter) : null;
  }
  if (!retryAt && reset && Number.isFinite(Number(reset))) {
    retryAt = new Date(Number(reset) * 1000);
  }
  const retryMessage = retryAt ? `; retry after ${retryAt.toISOString()}` : "";
  return new Error(
    `GitHub API rate limit reached (HTTP ${response.status}; remaining ${remaining ?? "unknown"})${retryMessage}. `
    + "The request was not retried; configure UA_GRAPH_READ_TOKEN for authenticated API quota.",
  );
}

function cachedResponse(entry: CachedRemoteResponse): Response {
  return new Response(entry.body, {
    status: entry.status,
    headers: new Headers(entry.headers),
  });
}

function createReader(repository: string, branch: string, options: RemoteGenerationOptions) {
  const fetcher = options.fetcher ?? fetch;
  const apiBase = `https://api.github.com/repos/${repository}/contents`;
  const baseHeaders: Record<string, string> = {
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (options.token) baseHeaders.Authorization = `Bearer ${options.token}`;
  const cacheTtlMs = options.cacheTtlMs ?? DEFAULT_CACHE_TTL_MS;
  if (!Number.isFinite(cacheTtlMs) || cacheTtlMs < 0) {
    throw new Error("remote cache TTL must be a non-negative number");
  }
  const tokenKey = options.token ? sha256(options.token) : "anonymous";

  return async (path: string, accept = "application/vnd.github.raw+json"): Promise<Response> => {
    const url = `${apiBase}/${path.split("/").map(encodeURIComponent).join("/")}?ref=${encodeURIComponent(branch)}`;
    const cacheKey = `${url}|accept:${accept}|token:${tokenKey}`;
    const cached = remoteResponseCache.get(cacheKey);
    if (cached && cacheTtlMs > 0 && Date.now() - cached.fetchedAt < cacheTtlMs) {
      return cachedResponse(cached);
    }

    const headers: Record<string, string> = { ...baseHeaders, Accept: accept };
    if (cached?.etag) headers["If-None-Match"] = cached.etag;
    if (cached?.lastModified) headers["If-Modified-Since"] = cached.lastModified;

    const response = await fetcher(url, { headers });
    if (response.status === 429
      || (response.status === 403 && response.headers.get("x-ratelimit-remaining") === "0")) {
      throw rateLimitError(response);
    }
    if (response.status === 304) {
      if (!cached) throw new Error("GitHub returned 304 without a cached response");
      cached.fetchedAt = Date.now();
      return cachedResponse(cached);
    }
    if (!response.ok) return response;

    const body = await response.text();
    const responseHeaders = new Headers(response.headers);
    responseHeaders.delete("content-length");
    responseHeaders.delete("content-encoding");
    if (body.length > MAX_REMOTE_CACHE_BODY_CHARS) {
      return new Response(body, { status: response.status, headers: responseHeaders });
    }
    const entry: CachedRemoteResponse = {
      body,
      status: response.status,
      headers: [...responseHeaders.entries()],
      etag: responseHeaders.get("etag") ?? undefined,
      lastModified: responseHeaders.get("last-modified") ?? undefined,
      fetchedAt: Date.now(),
    };
    if (!remoteResponseCache.has(cacheKey) && remoteResponseCache.size >= MAX_REMOTE_CACHE_ENTRIES) {
      const oldestKey = remoteResponseCache.keys().next().value;
      if (oldestKey) remoteResponseCache.delete(oldestKey);
    }
    remoteResponseCache.set(cacheKey, entry);
    return cachedResponse(entry);
  };
}

function validateRemoteManifest(
  manifest: GenerationManifest,
  generationId: string,
  repository: string,
): void {
  if (!manifest || typeof manifest !== "object"
    || manifest.generationId !== generationId || manifest.status !== "success"
    || manifest.repository !== repository
    || typeof manifest.commitSha !== "string" || !manifest.commitSha.trim()
    || typeof manifest.schemaVersion !== "string" || !manifest.schemaVersion.trim()
    || typeof manifest.completedAt !== "string" || !Number.isFinite(Date.parse(manifest.completedAt))
    || typeof manifest.graphSha256 !== "string" || !SHA256_PATTERN.test(manifest.graphSha256)
    || !Number.isInteger(manifest.nodeCount) || manifest.nodeCount < 0
    || !Number.isInteger(manifest.edgeCount) || manifest.edgeCount < 0) {
    throw new Error(`Remote generation provenance mismatch: ${generationId}`);
  }
  if (manifest.analyzerCommitSha !== undefined
    && !ANALYZER_SHA_PATTERN.test(manifest.analyzerCommitSha)) {
    throw new Error("Remote generation manifest has an invalid analyzer commit SHA");
  }
}

function parseGenerationIndex(text: string, repository: string): GenerationIndex {
  let index: GenerationIndex;
  try {
    index = JSON.parse(text) as GenerationIndex;
  } catch {
    throw new Error("Remote generation index is not valid JSON");
  }
  if (!index || index.version !== 1 || !Array.isArray(index.generations)
    || (index.latest !== null && (!index.latest
      || typeof index.latest.generationId !== "string"
      || !GENERATION_ID_PATTERN.test(index.latest.generationId)
      || typeof index.latest.commitSha !== "string" || !index.latest.commitSha.trim()
      || !Number.isFinite(Date.parse(index.latest.updatedAt))))) {
    throw new Error("Remote generation index is invalid");
  }
  const seen = new Set<string>();
  for (const manifest of index.generations) {
    if (!manifest || typeof manifest.generationId !== "string"
      || !GENERATION_ID_PATTERN.test(manifest.generationId) || seen.has(manifest.generationId)) {
      throw new Error("Remote generation index contains an invalid or duplicate generation");
    }
    seen.add(manifest.generationId);
    validateRemoteManifest(manifest, manifest.generationId, repository);
  }
  if (index.latest) {
    const latestManifest = index.generations.find((item) => item.generationId === index.latest?.generationId);
    if (!latestManifest || latestManifest.commitSha !== index.latest.commitSha
      || latestManifest.completedAt !== index.latest.updatedAt) {
      throw new Error("Remote generation index latest pointer does not match its manifest");
    }
  } else if (index.generations.length > 0) {
    throw new Error("Remote generation index omits its latest pointer");
  }
  return index;
}

async function readGeneration(
  repository: string,
  generationId: string,
  options: RemoteGenerationOptions,
  knownManifest?: GenerationManifest,
): Promise<RemoteGeneration> {
  if (!GENERATION_ID_PATTERN.test(generationId)) {
    throw new Error("Invalid remote generation ID");
  }
  const branch = options.branch ?? "ua-graphs";
  validateRemoteLocation(repository, branch);
  const readFile = createReader(repository, branch, options);
  const generationPath = `generations/${generationId}`;
  const [manifestResponse, graphResponse] = await Promise.all([
    knownManifest ? Promise.resolve(null) : readFile(`${generationPath}/manifest.json`),
    readFile(`${generationPath}/knowledge-graph.json`),
  ]);
  if (!graphResponse.ok || (!knownManifest && !manifestResponse?.ok)) {
    throw new Error("Remote generation is incomplete or unavailable");
  }

  let manifest = knownManifest;
  if (!manifest) {
    try {
      manifest = JSON.parse(await manifestResponse!.text()) as GenerationManifest;
    } catch {
      throw new Error("Remote generation manifest is not valid JSON");
    }
  }
  validateRemoteManifest(manifest, generationId, repository);
  const graphText = await graphResponse.text();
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
  return { graph, graphText, manifest };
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
  const indexResponse = await readFile("generations/index.json");
  if (indexResponse.ok) {
    const index = parseGenerationIndex(await indexResponse.text(), repository);
    const pointer = index.latest;
    if (!pointer) throw new Error("Remote generation index has no latest generation");
    const manifest = index.generations.find((item) => item.generationId === pointer.generationId);
    if (!manifest) throw new Error("Remote generation index latest manifest is missing");
    const generation = await readGeneration(repository, pointer.generationId, options, manifest);
    if (pointer.commitSha !== generation.manifest.commitSha
      || pointer.updatedAt !== generation.manifest.completedAt) {
      throw new Error("Remote latest pointer provenance does not match its generation index");
    }
    return { ...generation, pointer, index };
  }
  if (indexResponse.status !== 404) {
    throw new Error(`Unable to read remote generation index (HTTP ${indexResponse.status})`);
  }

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
  knownManifest?: GenerationManifest,
): Promise<RemoteGeneration> {
  return readGeneration(repository, generationId, options, knownManifest);
}

export async function listPublishedGenerations(
  repository: string,
  options: RemoteGenerationOptions = {},
): Promise<GenerationManifest[]> {
  const branch = options.branch ?? "ua-graphs";
  validateRemoteLocation(repository, branch);
  const limit = options.limit ?? 10;
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new Error("remote history limit must be an integer between 1 and 100");
  }
  if (options.before !== undefined && !GENERATION_ID_PATTERN.test(options.before)) {
    throw new Error("remote history cursor must be a valid generation ID");
  }
  const readFile = createReader(repository, branch, options);
  const indexResponse = await readFile("generations/index.json");
  if (indexResponse.ok) {
    const index = parseGenerationIndex(await indexResponse.text(), repository);
    let manifests = [...index.generations].sort((a, b) => b.completedAt.localeCompare(a.completedAt));
    if (options.before) {
      const cursor = manifests.findIndex((item) => item.generationId === options.before);
      if (cursor < 0) throw new Error("Remote history cursor was not found");
      manifests = manifests.slice(cursor + 1);
    }
    const page = manifests.slice(0, limit);
    await Promise.all(page.map((manifest) =>
      readGeneration(repository, manifest.generationId, options, manifest)));
    return page;
  }
  if (indexResponse.status !== 404) {
    throw new Error(`Unable to read remote generation index (HTTP ${indexResponse.status})`);
  }

  const fetcher = options.fetcher ?? fetch;
  const apiBase = `https://api.github.com/repos/${repository}`;
  const headers: Record<string, string> = {
    "X-GitHub-Api-Version": "2022-11-28",
    Accept: "application/vnd.github+json",
  };
  if (options.token) headers.Authorization = `Bearer ${options.token}`;

  const branchPath = branch.split("/").map(encodeURIComponent).join("/");
  const refResponse = await fetcher(`${apiBase}/git/ref/heads/${branchPath}`, { headers });
  if (refResponse.status === 429
    || (refResponse.status === 403 && refResponse.headers.get("x-ratelimit-remaining") === "0")) {
    throw rateLimitError(refResponse);
  }
  if (!refResponse.ok) {
    throw new Error(`Unable to resolve remote storage branch (HTTP ${refResponse.status})`);
  }
  const refData = await refResponse.json() as { object?: { sha?: string } };
  if (!refData.object?.sha || !/^[a-f0-9]{40}$/i.test(refData.object.sha)) {
    throw new Error("Remote storage branch reference is invalid");
  }

  const commitResponse = await fetcher(`${apiBase}/git/commits/${encodeURIComponent(refData.object.sha)}`, { headers });
  if (commitResponse.status === 429
    || (commitResponse.status === 403 && commitResponse.headers.get("x-ratelimit-remaining") === "0")) {
    throw rateLimitError(commitResponse);
  }
  if (!commitResponse.ok) {
    throw new Error(`Unable to read remote storage commit (HTTP ${commitResponse.status})`);
  }
  const commitData = await commitResponse.json() as { tree?: { sha?: string } };
  if (!commitData.tree?.sha || !/^[a-f0-9]{40}$/i.test(commitData.tree.sha)) {
    throw new Error("Remote storage commit tree is invalid");
  }

  const treeResponse = await fetcher(
    `${apiBase}/git/trees/${encodeURIComponent(commitData.tree.sha)}?recursive=1`,
    { headers },
  );
  if (treeResponse.status === 429
    || (treeResponse.status === 403 && treeResponse.headers.get("x-ratelimit-remaining") === "0")) {
    throw rateLimitError(treeResponse);
  }
  if (!treeResponse.ok) {
    throw new Error(`Unable to enumerate remote generation tree (HTTP ${treeResponse.status})`);
  }
  const treeData = await treeResponse.json() as {
    truncated?: boolean;
    tree?: Array<{ path?: string; type?: string }>;
  };
  if (treeData.truncated) {
    throw new Error("Remote generation tree is truncated by GitHub; refusing to return incomplete history");
  }
  if (!Array.isArray(treeData.tree)) throw new Error("Remote generation tree listing is invalid");

  let generationIds = [...new Set(treeData.tree
    .filter((entry) => entry.type === "blob" && typeof entry.path === "string")
    .map((entry) => {
      const segments = entry.path!.split("/");
      return segments.length === 3 && segments[0] === "generations" && segments[2] === "manifest.json"
        ? segments[1]
        : undefined;
    })
    .filter((id): id is string => id !== undefined && GENERATION_ID_PATTERN.test(id)))]
    .sort((a, b) => b.localeCompare(a));
  if (options.before) {
    const cursor = generationIds.findIndex((id) => id === options.before);
    if (cursor < 0) throw new Error("Remote history cursor was not found");
    generationIds = generationIds.slice(cursor + 1);
  }
  generationIds = generationIds.slice(0, limit);
  const manifests = await Promise.all(generationIds.map(async (id) => {
    const manifestResponse = await readFile(`generations/${id}/manifest.json`);
    if (!manifestResponse.ok) throw new Error(`Remote generation manifest unavailable: ${id}`);
    let manifest: GenerationManifest;
    try {
      manifest = JSON.parse(await manifestResponse.text()) as GenerationManifest;
    } catch {
      throw new Error(`Remote generation manifest is invalid: ${id}`);
    }
    validateRemoteManifest(manifest, id, repository);
    await readGeneration(repository, id, options, manifest);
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
  if (!GENERATION_ID_PATTERN.test(fromId) || !GENERATION_ID_PATTERN.test(toId)) {
    throw new Error("Invalid remote generation ID");
  }
  const branch = options.branch ?? "ua-graphs";
  validateRemoteLocation(repository, branch);
  const readFile = createReader(repository, branch, options);
  const indexResponse = await readFile("generations/index.json");
  let fromManifest: GenerationManifest | undefined;
  let toManifest: GenerationManifest | undefined;
  if (indexResponse.ok) {
    const index = parseGenerationIndex(await indexResponse.text(), repository);
    fromManifest = index.generations.find((item) => item.generationId === fromId);
    toManifest = index.generations.find((item) => item.generationId === toId);
    if (!fromManifest || !toManifest) {
      throw new Error("One or both generations are not present in the remote index");
    }
  } else if (indexResponse.status !== 404) {
    throw new Error(`Unable to read remote generation index (HTTP ${indexResponse.status})`);
  }
  const [from, to] = await Promise.all([
    readGeneration(repository, fromId, options, fromManifest),
    readGeneration(repository, toId, options, toManifest),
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
