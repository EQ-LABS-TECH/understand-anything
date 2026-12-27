import { readFileSync, readdirSync, lstatSync } from "node:fs";
import { join } from "node:path";

function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isValidAnalysisBatch(value) {
  if (!isRecord(value)) return false;
  if (value.nodes === undefined && value.edges === undefined) return false;
  if (value.nodes !== undefined) {
    if (!Array.isArray(value.nodes)) return false;
    if (!value.nodes.every((node) => isRecord(node) && typeof node.id === "string" && node.id.length > 0)) {
      return false;
    }
  }
  if (value.edges !== undefined) {
    if (!Array.isArray(value.edges)) return false;
    if (!value.edges.every((edge) =>
      isRecord(edge) &&
      typeof edge.source === "string" && edge.source.length > 0 &&
      typeof edge.target === "string" && edge.target.length > 0 &&
      typeof edge.type === "string" && edge.type.length > 0
    )) {
      return false;
    }
  }
  return true;
}

export function isValidDesignManifest(value) {
  return isRecord(value) &&
    isRecord(value.project) &&
    Array.isArray(value.nodes) &&
    value.nodes.every((node) => isRecord(node) && typeof node.id === "string" && typeof node.type === "string") &&
    Array.isArray(value.edges) &&
    value.edges.every((edge) =>
      isRecord(edge) &&
      typeof edge.source === "string" &&
      typeof edge.target === "string" &&
      typeof edge.type === "string"
    );
}

export function loadAnalysisBatches(
  intermediateDir,
  {
    readDir = readdirSync,
    readFile = readFileSync,
    warn = (message) => console.warn(message),
  } = {},
) {
  const files = readDir(intermediateDir)
    .filter((file) => /^analysis-batch-.*\.json$/.test(file))
    .sort();
  const analyses = [];

  for (const file of files) {
    try {
      const batchPath = join(intermediateDir, file);
      const entry = lstatSync(batchPath);
      if (entry.isSymbolicLink() || !entry.isFile()) {
        throw new Error("symbolic links and non-regular files are not allowed");
      }
      const parsed = JSON.parse(readFile(batchPath, "utf8"));
      if (!isValidAnalysisBatch(parsed)) {
        warn(`Skipping malformed Figma analysis batch ${file}: expected an object with valid nodes/edges arrays.`);
        continue;
      }
      analyses.push(parsed);
    } catch (error) {
      warn(`Skipping unreadable Figma analysis batch ${file}: ${error.message}`);
    }
  }

  return analyses;
}

export function loadUsableDesignGraph(
  graphPath,
  {
    exists = (path) => {
      try {
        readFileSync(path, "utf8");
        return true;
      } catch {
        return false;
      }
    },
    readFile = readFileSync,
    validateGraph,
  },
) {
  try {
    const entry = lstatSync(graphPath);
    if (entry.isSymbolicLink() || !entry.isFile()) return null;
  } catch {
    return null;
  }
  if (!exists(graphPath)) return null;
  try {
    const graph = JSON.parse(readFile(graphPath, "utf8"));
    if (!isRecord(graph) || graph.kind !== "design" ||
        !Array.isArray(graph.nodes) || !Array.isArray(graph.edges)) {
      return null;
    }
    const validation = validateGraph(graph);
    return validation?.success ? graph : null;
  } catch {
    return null;
  }
}
