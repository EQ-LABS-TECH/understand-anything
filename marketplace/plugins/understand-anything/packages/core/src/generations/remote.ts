import { createHash } from "node:crypto";
import type { KnowledgeGraph } from "../types.js";
import { validateGraph } from "../schema.js";
import type { GenerationManifest, GenerationPointer } from "./index.js";

export interface RemoteGenerationOptions {
  branch?: string;
  token?: string;
  fetcher?: typeof fetch;
}

export interface RemoteGeneration {
  graph: KnowledgeGraph;
  manifest: GenerationManifest;
  pointer: GenerationPointer;
}

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

/**
 * Read the latest immutable graph from a GitHub storage branch.
 *
 * Authentication is supplied by the caller for private repositories and is
 * used only for these read requests. The token is never written to disk or
 * included in errors. The function has no write capability.
 */
export async function fetchLatestPublishedGraph(
  repository: string,
  options: RemoteGenerationOptions = {},
): Promise<RemoteGeneration> {
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository)) {
    throw new Error("repository must use owner/name format");
  }
  const branch = options.branch ?? "ua-graphs";
  if (!/^[A-Za-z0-9._-]+$/.test(branch)) {
    throw new Error("storage branch must be a simple branch name");
  }

  const fetcher = options.fetcher ?? fetch;
  const apiBase = `https://api.github.com/repos/${repository}/contents`;
  const headers: Record<string, string> = {
    Accept: "application/vnd.github.raw+json",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (options.token) headers.Authorization = `Bearer ${options.token}`;

  const readFile = (path: string) => fetcher(
    `${apiBase}/${path.split("/").map(encodeURIComponent).join("/")}?ref=${encodeURIComponent(branch)}`,
    { headers },
  );

  const latestResponse = await readFile("latest.json");
  if (!latestResponse.ok) {
    throw new Error(`Unable to read latest graph pointer (HTTP ${latestResponse.status})`);
  }
  let pointer: GenerationPointer;
  try {
    pointer = JSON.parse(await latestResponse.text()) as GenerationPointer;
  } catch {
    throw new Error("Remote latest pointer is not valid JSON");
  }
  if (!pointer || typeof pointer.generationId !== "string"
    || !/^[0-9TZ-]+-[a-f0-9]{12}$/.test(pointer.generationId)) {
    throw new Error("Remote latest pointer is invalid");
  }

  const generationPath = `generations/${pointer.generationId}`;
  const [manifestResponse, graphResponse] = await Promise.all([
    readFile(`${generationPath}/manifest.json`),
    readFile(`${generationPath}/knowledge-graph.json`),
  ]);
  if (!manifestResponse.ok || !graphResponse.ok) {
    throw new Error("The generation referenced by latest is incomplete or unavailable");
  }
  let manifest: GenerationManifest;
  try {
    manifest = JSON.parse(await manifestResponse.text()) as GenerationManifest;
  } catch {
    throw new Error("Remote generation manifest is not valid JSON");
  }
  const graphText = await graphResponse.text();
  const manifest = await manifestResponse.json() as GenerationManifest;
  const graphText = await graphResponse.text();
  if (manifest.generationId !== pointer.generationId || manifest.status !== "success") {
    throw new Error("Remote generation manifest does not match latest pointer");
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
  if (graph.project.gitCommitHash !== manifest.commitSha
    || pointer.commitSha !== manifest.commitSha) {
    throw new Error("Remote graph commit provenance is inconsistent");
  }

  return { graph, manifest, pointer };
}
