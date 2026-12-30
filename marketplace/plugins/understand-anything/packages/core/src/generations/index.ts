import {
  createHash,
  randomUUID,
} from "node:crypto";
import {
  existsSync,
  mkdirSync,
  closeSync,
  openSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import type { KnowledgeGraph } from "../types.js";
import { validateGraph } from "../schema.js";
import { resolveUaPath } from "../persistence/index.js";

const GENERATIONS_DIR = "generations";
const LATEST_FILE = "latest.json";
const INDEX_FILE = "index.json";
const DEFAULT_RETENTION = 50;

export interface GenerationProvenance {
  repository: string;
  requestedRef: string;
  commitSha: string;
  analyzerVersion: string;
  analyzerCommitSha: string;
  schemaVersion: string;
  trigger: "manual" | "push" | "pull_request" | "workflow_dispatch" | "schedule";
  mode: "full" | "incremental";
  startedAt: string;
  completedAt: string;
}

export interface GenerationManifest extends Omit<GenerationProvenance, "analyzerCommitSha"> {
  analyzerCommitSha?: string;
  generationId: string;
  status: "success";
  graphSha256: string;
  nodeCount: number;
  edgeCount: number;
}

export interface GenerationPointer {
  generationId: string;
  commitSha: string;
  updatedAt: string;
}

export interface GenerationIndex {
  version: 1;
  latest: GenerationPointer | null;
  generations: GenerationManifest[];
}

export interface GenerationDiff {
  from: string;
  to: string;
  nodes: { added: string[]; removed: string[]; changed: string[] };
  edges: { added: string[]; removed: string[]; changed: string[] };
}

export interface GenerationManifestPage {
  items: GenerationManifest[];
  total: number;
  offset: number;
  limit: number;
  nextOffset: number | null;
}

function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  if (value && typeof value === "object") {
    const object = value as Record<string, unknown>;
    return `{${Object.keys(object).sort().map((key) => `${JSON.stringify(key)}:${stableJson(object[key])}`).join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

function digest(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function atomicJson(projectRoot: string, pathParts: string[], value: unknown): void {
  if (pathParts.length === 0) throw new Error("Atomic UA path cannot be empty");
  resolveUaPath(projectRoot, ...pathParts);
  const temporaryParts = [
    ...pathParts.slice(0, -1),
    `${pathParts[pathParts.length - 1]}.${process.pid}.${randomUUID()}.tmp`,
  ];
  const temporaryPath = resolveUaPath(projectRoot, ...temporaryParts);
  const temporaryFd = openSync(temporaryPath, "wx");
  let temporaryFdOpen = true;
  try {
    writeFileSync(temporaryFd, JSON.stringify(value, null, 2) + "\n", "utf-8");
    closeSync(temporaryFd);
    temporaryFdOpen = false;
    const verifiedTargetPath = resolveUaPath(projectRoot, ...pathParts);
    renameSync(temporaryPath, verifiedTargetPath);
  } catch (error) {
    if (temporaryFdOpen) {
      try {
        closeSync(temporaryFd);
      } catch {
        // Preserve the original write/rename error.
      }
    }
    try {
      rmSync(resolveUaPath(projectRoot, ...temporaryParts), { force: true });
    } catch {
      // Preserve the original write/rename error.
    }
    throw error;
  }
}

function generationsPath(projectRoot: string): string {
  return resolveUaPath(projectRoot, GENERATIONS_DIR);
}

export function publishGeneration(
  projectRoot: string,
  graph: KnowledgeGraph,
  provenance: GenerationProvenance,
): GenerationManifest {
  const validation = validateGraph(graph);
  if (!validation.success) {
    throw new Error(`Cannot publish invalid graph: ${validation.fatal ?? "validation failed"}`);
  }
  if (!provenance.repository.trim() || !provenance.requestedRef.trim()
    || !provenance.commitSha.trim() || !provenance.analyzerVersion.trim()
    || typeof provenance.analyzerCommitSha !== "string" || !provenance.analyzerCommitSha.trim()
    || !provenance.schemaVersion.trim()) {
    throw new Error("Generation provenance is missing required source or version fields");
  }
  if (!/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/i.test(provenance.analyzerCommitSha)) {
    throw new Error("Generation provenance analyzerCommitSha must be a full Git commit SHA");
  }
  const startedAt = Date.parse(provenance.startedAt);
  const completedAt = Date.parse(provenance.completedAt);
  if (!Number.isFinite(startedAt) || !Number.isFinite(completedAt) || completedAt < startedAt) {
    throw new Error("Generation provenance timestamps must be valid and ordered ISO 8601 values");
  }
  if (provenance.schemaVersion !== graph.version) {
    throw new Error("Graph schema version does not match generation provenance");
  }
  if (graph.project.gitCommitHash !== provenance.commitSha) {
    throw new Error("Graph commit SHA does not match generation provenance");
  }

  const serializedGraph = JSON.stringify(graph, null, 2) + "\n";
  const graphSha256 = digest(serializedGraph);
  const generationId = `${provenance.completedAt.replace(/[^0-9TZ]/g, "-")}-${graphSha256.slice(0, 12)}`;
  const root = generationsPath(projectRoot);
  const destination = resolveUaPath(projectRoot, GENERATIONS_DIR, generationId);
  if (existsSync(destination)) throw new Error(`Generation already exists: ${generationId}`);

  mkdirSync(root, { recursive: true });
  resolveUaPath(projectRoot, GENERATIONS_DIR);
  mkdirSync(destination, { recursive: false });
  resolveUaPath(projectRoot, GENERATIONS_DIR, generationId);

  const manifest: GenerationManifest = {
    ...provenance,
    generationId,
    status: "success",
    graphSha256,
    nodeCount: graph.nodes.length,
    edgeCount: graph.edges.length,
  };

  try {
    writeFileSync(resolveUaPath(projectRoot, GENERATIONS_DIR, generationId, "knowledge-graph.json"), serializedGraph, "utf-8");
    atomicJson(projectRoot, [GENERATIONS_DIR, generationId, "manifest.json"], manifest);

    // Read-after-write verification must pass before latest can move.
    const stored = readFileSync(resolveUaPath(projectRoot, GENERATIONS_DIR, generationId, "knowledge-graph.json"), "utf-8");
    if (digest(stored) !== graphSha256) throw new Error("Stored graph checksum mismatch");
    const storedGraph = JSON.parse(stored) as KnowledgeGraph;
    const storedValidation = validateGraph(storedGraph);
    if (!storedValidation.success) throw new Error("Stored graph failed validation");

    const pointer: GenerationPointer = {
      generationId,
      commitSha: provenance.commitSha,
      updatedAt: provenance.completedAt,
    };
    const latestPath = resolveUaPath(projectRoot, LATEST_FILE);
    const previousPointer = loadLatestGeneration(projectRoot)
      ? JSON.parse(readFileSync(latestPath, "utf-8")) as GenerationPointer
      : null;
    writeGenerationIndex(projectRoot, pointer);
    try {
      atomicJson(projectRoot, [LATEST_FILE], pointer);
    } catch (error) {
      rmSync(resolveUaPath(projectRoot, GENERATIONS_DIR, generationId), { recursive: true, force: true });
      try {
        writeGenerationIndex(projectRoot, previousPointer);
      } catch (indexError) {
        throw new AggregateError([error, indexError], "Failed to restore generation index after latest pointer update failed");
      }
      throw error;
    }
    return manifest;
  } catch (error) {
    // An incomplete generation is not addressable through latest.
    rmSync(resolveUaPath(projectRoot, GENERATIONS_DIR, generationId), { recursive: true, force: true });
    throw error;
  }
}

export function loadLatestGeneration(projectRoot: string): {
  graph: KnowledgeGraph;
  manifest: GenerationManifest;
} | null {
  const pointerPath = resolveUaPath(projectRoot, LATEST_FILE);
  if (!existsSync(pointerPath)) return null;
  const pointer = JSON.parse(readFileSync(pointerPath, "utf-8")) as GenerationPointer;
  if (!pointer || typeof pointer.generationId !== "string"
    || typeof pointer.commitSha !== "string" || !pointer.commitSha.trim()
    || !Number.isFinite(Date.parse(pointer.updatedAt))) {
    throw new Error("Latest generation pointer is invalid");
  }
  const generation = loadGeneration(projectRoot, pointer.generationId);
  if (!generation) {
    throw new Error("Latest generation pointer references a missing generation");
  }
  if (generation.manifest.commitSha !== pointer.commitSha
    || generation.manifest.completedAt !== pointer.updatedAt) {
    throw new Error("Latest generation pointer provenance does not match its manifest");
  }
  return generation;
}

export function loadGeneration(
  projectRoot: string,
  generationId: string,
): { graph: KnowledgeGraph; manifest: GenerationManifest } | null {
  if (!/^[0-9TZ-]+-[a-f0-9]{12}$/.test(generationId)) {
    throw new Error("Invalid generation ID");
  }
  const graphPath = resolveUaPath(projectRoot, GENERATIONS_DIR, generationId, "knowledge-graph.json");
  const manifestPath = resolveUaPath(projectRoot, GENERATIONS_DIR, generationId, "manifest.json");
  if (!existsSync(graphPath) || !existsSync(manifestPath)) return null;

  const graphText = readFileSync(graphPath, "utf-8");
  const manifest = JSON.parse(readFileSync(manifestPath, "utf-8")) as GenerationManifest;
  if (manifest.generationId !== generationId || manifest.status !== "success") {
    throw new Error(`Generation manifest mismatch: ${generationId}`);
  }
  if (digest(graphText) !== manifest.graphSha256) {
    throw new Error(`Generation checksum mismatch: ${generationId}`);
  }
  const graph = JSON.parse(graphText) as KnowledgeGraph;
  const validation = validateGraph(graph);
  if (!validation.success) throw new Error(`Invalid stored generation: ${validation.fatal ?? "unknown error"}`);
  if (manifest.schemaVersion !== graph.version
    || graph.project.gitCommitHash !== manifest.commitSha
    || graph.nodes.length !== manifest.nodeCount
    || graph.edges.length !== manifest.edgeCount) {
    throw new Error(`Generation provenance or counts mismatch: ${generationId}`);
  }
  return { graph, manifest };
}

export function listGenerationManifestPage(projectRoot: string, options: { offset?: number; limit?: number } = {}): GenerationManifestPage {
  const offset = options.offset ?? 0;
  const limit = options.limit ?? 25;
  if (!Number.isSafeInteger(offset) || offset < 0) throw new Error("offset must be a non-negative safe integer");
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) throw new Error("limit must be an integer between 1 and 100");
  const root = generationsPath(projectRoot);
  if (!existsSync(root)) return { items: [], total: 0, offset, limit, nextOffset: null };
  const manifests = readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && /^[0-9TZ-]+-[a-f0-9]{12}$/.test(entry.name))
    .map((entry) => {
      const manifestPath = resolveUaPath(projectRoot, GENERATIONS_DIR, entry.name, "manifest.json");
      if (!existsSync(manifestPath)) return null;
      const manifest = JSON.parse(readFileSync(manifestPath, "utf-8")) as GenerationManifest;
      const requiredStrings: Array<keyof GenerationManifest> = ["repository", "requestedRef", "commitSha", "analyzerVersion", "schemaVersion", "startedAt", "completedAt", "graphSha256"];
      if (manifest.generationId !== entry.name || manifest.status !== "success"
        || requiredStrings.some((key) => typeof manifest[key] !== "string")
        || !Number.isFinite(Date.parse(manifest.startedAt)) || !Number.isFinite(Date.parse(manifest.completedAt))
        || Date.parse(manifest.completedAt) < Date.parse(manifest.startedAt)
        || !/^[a-f0-9]{64}$/i.test(manifest.graphSha256)
        || !Number.isSafeInteger(manifest.nodeCount) || manifest.nodeCount < 0
        || !Number.isSafeInteger(manifest.edgeCount) || manifest.edgeCount < 0
        || (manifest.analyzerCommitSha !== undefined && !/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/i.test(manifest.analyzerCommitSha))) {
        throw new Error(`Generation manifest is invalid: ${entry.name}`);
      }
      return manifest;
    })
    .filter((manifest): manifest is GenerationManifest => manifest !== null)
    .sort((a, b) => b.completedAt.localeCompare(a.completedAt));
  if (offset > manifests.length) throw new Error("offset exceeds the generation count");
  const items = manifests.slice(offset, offset + limit);
  const nextOffset = offset + items.length < manifests.length ? offset + items.length : null;
  return { items, total: manifests.length, offset, limit, nextOffset };
}

export function listGenerations(projectRoot: string): GenerationManifest[] {
  const root = generationsPath(projectRoot);
  if (!existsSync(root)) return [];
  return readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => loadGeneration(projectRoot, entry.name)?.manifest)
    .filter((manifest): manifest is GenerationManifest => manifest !== undefined)
    .sort((a, b) => b.completedAt.localeCompare(a.completedAt));
}

export function writeGenerationIndex(
  projectRoot: string,
  latestOverride?: GenerationPointer | null,
): GenerationIndex {
  const root = generationsPath(projectRoot);
  mkdirSync(root, { recursive: true });
  const latest = latestOverride === undefined
    ? loadLatestGeneration(projectRoot)
      ? JSON.parse(readFileSync(resolveUaPath(projectRoot, LATEST_FILE), "utf-8")) as GenerationPointer
      : null
    : latestOverride;
  const generations = listGenerations(projectRoot);
  if (!latest && generations.length > 0) {
    throw new Error("Cannot write generation index without a latest pointer");
  }
  const index: GenerationIndex = {
    version: 1,
    latest,
    generations,
  };
  atomicJson(projectRoot, [GENERATIONS_DIR, INDEX_FILE], index);
  return index;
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
  return {
    added: added.sort(),
    removed: removed.sort(),
    changed: changed.sort(),
  };
}

export function compareGenerations(
  projectRoot: string,
  fromId: string,
  toId: string,
): GenerationDiff {
  const from = loadGeneration(projectRoot, fromId);
  const to = loadGeneration(projectRoot, toId);
  if (!from || !to) throw new Error("Both generations must exist to compare them");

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

/**
 * Explicit retention operation. Keeps the latest generation and the newest
 * `keep` successful generations. Publication callers decide when to invoke it.
 */
export function pruneGenerations(projectRoot: string, keep = DEFAULT_RETENTION): string[] {
  if (!Number.isInteger(keep) || keep < 1) throw new Error("keep must be a positive integer");
  const latest = loadLatestGeneration(projectRoot)?.manifest.generationId;
  const generations = listGenerations(projectRoot);
  const retained = new Set(generations.slice(0, keep).map((item) => item.generationId));
  if (latest) retained.add(latest);

  const removed: string[] = [];
  for (const item of generations) {
    if (retained.has(item.generationId)) continue;
    rmSync(resolveUaPath(projectRoot, GENERATIONS_DIR, item.generationId), { recursive: true, force: true });
    removed.push(item.generationId);
  }
  writeGenerationIndex(projectRoot);
  return removed;
}
