import { readFileSync, writeFileSync, mkdirSync, existsSync, renameSync, unlinkSync, lstatSync, realpathSync, openSync, closeSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { join, isAbsolute, relative, basename, resolve, sep, win32 } from "node:path";
import type { KnowledgeGraph, AnalysisMeta, ProjectConfig } from "../types.js";
import type { FingerprintStore } from "../fingerprint.js";
import { validateGraph } from "../schema.js";

const UA_DIR = ".ua";
const LEGACY_UA_DIR = ".understand-anything";
const GRAPH_FILE = "knowledge-graph.json";
const META_FILE = "meta.json";
const FINGERPRINT_FILE = "fingerprints.json";
const CONFIG_FILE = "config.json";

function assertNoSymlinkPath(projectRoot: string, targetPath: string): void {
  const realRoot = realpathSync(projectRoot);
  const absoluteTarget = resolve(targetPath);
  const relativeTarget = relative(realRoot, absoluteTarget);
  if (relativeTarget === ".." || relativeTarget.startsWith(`..${sep}`) || isAbsolute(relativeTarget)) {
    throw new Error("Unsafe UA data path: path escapes the project root");
  }

  let current = realRoot;
  for (const segment of relativeTarget.split(sep).filter(Boolean)) {
    current = join(current, segment);
    try {
      const entry = lstatSync(current);
      if (entry.isSymbolicLink()) {
        throw new Error("Unsafe UA data path: symbolic links are not allowed");
      }
      const realEntry = realpathSync(current);
      const relativeEntry = relative(realRoot, realEntry);
      if (relativeEntry === ".." || relativeEntry.startsWith(`..${sep}`) || isAbsolute(relativeEntry)) {
        throw new Error("Unsafe UA data path: resolved path escapes the project root");
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") break;
      throw error;
    }
  }
}

export function assertSafeProjectPath(projectRoot: string, targetPath: string): string {
  assertNoSymlinkPath(projectRoot, targetPath);
  return resolve(targetPath);
}

/**
 * Resolve the data directory NAME for a project. Projects analyzed before
 * the `.ua` rename keep their existing `.understand-anything/` for both
 * reads and writes (no migration needed); fresh projects get `.ua/`.
 */
export function resolveUaDirName(projectRoot: string): string {
  const root = realpathSync(projectRoot);
  const legacyPath = join(root, LEGACY_UA_DIR);
  try {
    const legacy = lstatSync(legacyPath);
    if (legacy.isSymbolicLink()) throw new Error("Unsafe UA data path: symbolic links are not allowed");
    if (!legacy.isDirectory()) throw new Error("Unsafe UA data path: legacy data path is not a directory");
    assertNoSymlinkPath(root, legacyPath);
    return LEGACY_UA_DIR;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }

  const currentPath = join(root, UA_DIR);
  try {
    const current = lstatSync(currentPath);
    if (current.isSymbolicLink()) throw new Error("Unsafe UA data path: symbolic links are not allowed");
    if (!current.isDirectory()) throw new Error("Unsafe UA data path: data path is not a directory");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  assertNoSymlinkPath(root, currentPath);
  return UA_DIR;
}

/** Absolute path of the project's data directory (see resolveUaDirName). */
export function resolveUaDir(projectRoot: string): string {
  const root = realpathSync(projectRoot);
  const dir = join(root, resolveUaDirName(root));
  assertNoSymlinkPath(root, dir);
  return dir;
}

/** Resolve a path under the UA data directory and reject symlink components. */
export function resolveUaPath(projectRoot: string, ...segments: string[]): string {
  const root = realpathSync(projectRoot);
  const dataDir = resolveUaDir(root);
  const target = resolve(dataDir, ...segments);
  const relativeTarget = relative(dataDir, target);
  if (
    relativeTarget === ".." ||
    relativeTarget.startsWith(`..${sep}`) ||
    isAbsolute(relativeTarget)
  ) {
    throw new Error("Unsafe UA data path: path escapes the UA data directory");
  }
  assertNoSymlinkPath(root, target);
  return target;
}

function ensureDir(projectRoot: string): string {
  const dir = resolveUaDir(projectRoot);
  if (!existsSync(dir)) mkdirSync(dir);
  assertNoSymlinkPath(projectRoot, dir);
  return dir;
}

/**
 * Sanitise every node's filePath before writing to disk.
 *
 * The analysis agent produces absolute paths like:
 *   /Users/alice/company/src/auth.ts
 *
 * We convert them to paths relative to projectRoot:
 *   src/auth.ts
 *
 * Three cases are handled:
 *   1. Path is inside projectRoot      → make it relative
 *   2. Path is absolute but outside    → keep only the filename (last segment)
 *   3. Path is already relative        → leave it untouched
 *
 * This means the developer's home directory, username, and company
 * directory layout are never written to knowledge-graph.json.
 */
function sanitiseFilePaths(
  graph: KnowledgeGraph,
  projectRoot: string,
): KnowledgeGraph {
  const sanitisedNodes = graph.nodes.map((node) => {
    if (typeof node.filePath !== "string") return node;

    const fp = node.filePath;
    const windowsAbsolute = /^[A-Za-z]:[\\/]|^\\\\/.test(fp) && win32.isAbsolute(fp);
    if (!isAbsolute(fp) && !windowsAbsolute) return node;

    // Use path.relative rather than a textual prefix: /repo-other is not a
    // descendant of /repo, and Windows comparisons follow Windows semantics.
    if (isAbsolute(fp)) {
      const relativePath = relative(resolve(projectRoot), resolve(fp));
      const insideRoot =
        relativePath === "" ||
        (relativePath !== ".." &&
          !relativePath.startsWith(`..${sep}`) &&
          !isAbsolute(relativePath));
      if (insideRoot) {
        return { ...node, filePath: relativePath.split(sep).join("/") };
      }
    }

    // A graph may have been generated on another OS. Do not leak its absolute
    // path, and use the matching basename implementation for Windows paths.
    return {
      ...node,
      filePath: windowsAbsolute ? win32.basename(fp) : basename(fp),
    };
  });

  return { ...graph, nodes: sanitisedNodes };
}

/**
 * Persist a validated graph using a same-directory temporary file and rename.
 * A failed validation or write leaves the previously published graph intact.
 */
export function saveGraph(projectRoot: string, graph: KnowledgeGraph): void {
  const sanitised = sanitiseFilePaths(graph, projectRoot);
  const validation = validateGraph(sanitised);
  if (!validation.success) {
    throw new Error(
      `Cannot save invalid knowledge graph: ${validation.fatal ?? "unknown validation error"}`,
    );
  }

  ensureDir(projectRoot);
  resolveUaPath(projectRoot, GRAPH_FILE);
  const temporaryName = `.${GRAPH_FILE}.${process.pid}.${randomUUID()}.tmp`;
  const temporaryPath = resolveUaPath(projectRoot, temporaryName);

  const temporaryFd = openSync(temporaryPath, "wx");
  let temporaryFdOpen = true;
  try {
    writeFileSync(temporaryFd, JSON.stringify(sanitised, null, 2), "utf-8");
    closeSync(temporaryFd);
    temporaryFdOpen = false;
    const verifiedTargetPath = resolveUaPath(projectRoot, GRAPH_FILE);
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
      unlinkSync(resolveUaPath(projectRoot, temporaryName));
    } catch {
      // Preserve the original write/rename error.
    }
    throw error;
  }
}

export function loadGraph(
  projectRoot: string,
  options?: { validate?: boolean },
): KnowledgeGraph | null {
  const filePath = resolveUaPath(projectRoot, GRAPH_FILE);
  if (!existsSync(filePath)) return null;

  const data = JSON.parse(readFileSync(filePath, "utf-8"));

  if (options?.validate !== false) {
    const result = validateGraph(data, { classifyArchitecture: false });
    if (!result.success) {
      throw new Error(
        `Invalid knowledge graph: ${result.fatal ?? "unknown error"}`,
      );
    }
    return result.data as KnowledgeGraph;
  }

  return data as KnowledgeGraph;
}

export function saveMeta(projectRoot: string, meta: AnalysisMeta): void {
  const dir = ensureDir(projectRoot);
  writeFileSync(resolveUaPath(projectRoot, META_FILE), JSON.stringify(meta, null, 2), "utf-8");
}

export function loadMeta(projectRoot: string): AnalysisMeta | null {
  const filePath = resolveUaPath(projectRoot, META_FILE);
  if (!existsSync(filePath)) return null;
  return JSON.parse(readFileSync(filePath, "utf-8")) as AnalysisMeta;
}

export function saveFingerprints(projectRoot: string, store: FingerprintStore): void {
  const dir = ensureDir(projectRoot);
  writeFileSync(resolveUaPath(projectRoot, FINGERPRINT_FILE), JSON.stringify(store, null, 2), "utf-8");
}

export function loadFingerprints(projectRoot: string): FingerprintStore | null {
  const filePath = resolveUaPath(projectRoot, FINGERPRINT_FILE);
  if (!existsSync(filePath)) return null;
  try {
    return JSON.parse(readFileSync(filePath, "utf-8")) as FingerprintStore;
  } catch {
    return null;
  }
}

const DEFAULT_CONFIG: ProjectConfig = { autoUpdate: false, outputLanguage: "en" };

export function saveConfig(projectRoot: string, config: ProjectConfig): void {
  const dir = ensureDir(projectRoot);
  writeFileSync(resolveUaPath(projectRoot, CONFIG_FILE), JSON.stringify(config, null, 2), "utf-8");
}

function normalizeProjectConfig(value: unknown): ProjectConfig {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return { ...DEFAULT_CONFIG };
  }

  const candidate = value as Record<string, unknown>;
  return {
    autoUpdate:
      typeof candidate.autoUpdate === "boolean"
        ? candidate.autoUpdate
        : DEFAULT_CONFIG.autoUpdate,
    outputLanguage:
      typeof candidate.outputLanguage === "string"
        ? candidate.outputLanguage
        : DEFAULT_CONFIG.outputLanguage,
  };
}

export function loadConfig(projectRoot: string): ProjectConfig {
  const filePath = resolveUaPath(projectRoot, CONFIG_FILE);
  if (!existsSync(filePath)) return { ...DEFAULT_CONFIG };
  try {
    const value: unknown = JSON.parse(readFileSync(filePath, "utf-8"));
    return normalizeProjectConfig(value);
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

const DOMAIN_GRAPH_FILE = "domain-graph.json";

export function saveDomainGraph(projectRoot: string, graph: KnowledgeGraph): void {
  const sanitised = sanitiseFilePaths(graph, projectRoot);
  const validation = validateGraph(sanitised);
  if (!validation.success) {
    throw new Error(
      `Cannot save invalid domain graph: ${validation.fatal ?? "unknown validation error"}`,
    );
  }

  ensureDir(projectRoot);
  resolveUaPath(projectRoot, DOMAIN_GRAPH_FILE);
  const temporaryName = `.${DOMAIN_GRAPH_FILE}.${process.pid}.${randomUUID()}.tmp`;
  const temporaryPath = resolveUaPath(projectRoot, temporaryName);
  const temporaryFd = openSync(temporaryPath, "wx");
  let temporaryFdOpen = true;

  try {
    writeFileSync(temporaryFd, JSON.stringify(sanitised, null, 2), "utf-8");
    closeSync(temporaryFd);
    temporaryFdOpen = false;
    const verifiedTargetPath = resolveUaPath(projectRoot, DOMAIN_GRAPH_FILE);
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
      unlinkSync(resolveUaPath(projectRoot, temporaryName));
    } catch {
      // Preserve the original write/rename error.
    }
    throw error;
  }
}

export function loadDomainGraph(
  projectRoot: string,
  options?: { validate?: boolean },
): KnowledgeGraph | null {
  const filePath = resolveUaPath(projectRoot, DOMAIN_GRAPH_FILE);
  if (!existsSync(filePath)) return null;

  const data = JSON.parse(readFileSync(filePath, "utf-8"));

  if (options?.validate !== false) {
    const result = validateGraph(data, { classifyArchitecture: false });
    if (!result.success) {
      throw new Error(
        `Invalid domain graph: ${result.fatal ?? "unknown error"}`,
      );
    }
    return result.data as KnowledgeGraph;
  }

  return data as KnowledgeGraph;
}
