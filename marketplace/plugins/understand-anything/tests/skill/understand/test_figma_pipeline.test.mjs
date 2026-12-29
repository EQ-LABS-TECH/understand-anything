import { afterEach, describe, expect, it } from "vitest";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  isValidAnalysisBatch,
  isValidDesignManifest,
  loadAnalysisBatches,
  loadUsableDesignGraph,
} from "../../../skills/understand-figma/figma-merge-helpers.mjs";

const temporaryDirectories = [];

function createTempDirectory() {
  const directory = mkdtempSync(join(tmpdir(), "ua-figma-pipeline-"));
  temporaryDirectories.push(directory);
  return directory;
}

afterEach(() => {
  for (const directory of temporaryDirectories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

describe("Figma analysis batch validation", () => {
  it("accepts optional arrays with valid object entries", () => {
    expect(isValidAnalysisBatch({})).toBe(false);
    expect(isValidAnalysisBatch({ nodes: [], edges: [] })).toBe(false);
    expect(isValidAnalysisBatch({ nodes: [] })).toBe(false);
    expect(isValidAnalysisBatch({ edges: [] })).toBe(false);
    expect(isValidAnalysisBatch({ nodes: [{ id: "   " }] })).toBe(false);
    expect(isValidAnalysisBatch({
      edges: [{ source: "a", target: " ", type: "uses" }],
    })).toBe(false);
    expect(isValidAnalysisBatch({
      edges: [{ source: "a", target: "b", type: "  " }],
    })).toBe(false);
    expect(isValidAnalysisBatch({ nodes: [{ id: "screen:1", summary: "Home" }] })).toBe(true);
    expect(isValidAnalysisBatch({
      edges: [{ source: "screen:1", target: "component:1", type: "uses" }],
    })).toBe(true);
  });

  it("rejects non-object roots and malformed nodes/edges", () => {
    expect(isValidAnalysisBatch(null)).toBe(false);
    expect(isValidAnalysisBatch([])).toBe(false);
    expect(isValidAnalysisBatch("invalid")).toBe(false);
    expect(isValidAnalysisBatch({ nodes: {} })).toBe(false);
    expect(isValidAnalysisBatch({ nodes: [null] })).toBe(false);
    expect(isValidAnalysisBatch({ nodes: [{}] })).toBe(false);
    expect(isValidAnalysisBatch({ nodes: [{ id: "" }] })).toBe(false);
    expect(isValidAnalysisBatch({ edges: "invalid" })).toBe(false);
    expect(isValidAnalysisBatch({ edges: [{ source: "", target: "b", type: "uses" }] })).toBe(false);
    expect(isValidAnalysisBatch({ edges: [{ source: "a", target: "b", type: "" }] })).toBe(false);
    expect(isValidAnalysisBatch({ edges: [{ source: "a" }] })).toBe(false);
  });

  it("skips invalid or truncated files and keeps valid batches", () => {
    const directory = createTempDirectory();
    writeFileSync(join(directory, "analysis-batch-01.json"), JSON.stringify({
      nodes: [{ id: "screen:1", summary: "Valid batch" }],
    }));
    writeFileSync(join(directory, "analysis-batch-02.json"), "{ truncated");
    writeFileSync(join(directory, "analysis-batch-03.json"), "null");
    writeFileSync(join(directory, "analysis-batch-04.json"), JSON.stringify({ nodes: "invalid" }));
    writeFileSync(join(directory, "analysis-batch-05.json"), JSON.stringify({
      edges: [{ source: "screen:1", target: "component:1", type: "uses" }],
    }));
    mkdirSync(join(directory, "analysis-batch-06.json"));
    const warnings = [];
    const batches = loadAnalysisBatches(directory, { warn: (message) => warnings.push(message) });
    expect(batches).toHaveLength(2);
    expect(batches[0].nodes[0].id).toBe("screen:1");
    expect(batches[1].edges[0].type).toBe("uses");
    expect(warnings).toHaveLength(4);
    expect(warnings.some((warning) => warning.includes("non-regular files"))).toBe(true);
  });
});

describe("Figma persisted graph validation", () => {
  it("requires a design graph with node and edge arrays and successful schema validation", () => {
    const graphPath = join(createTempDirectory(), "graph.json");
    const graph = { kind: "design", nodes: [], edges: [] };
    writeFileSync(graphPath, JSON.stringify(graph));
    const valid = loadUsableDesignGraph(graphPath, {
      exists: () => true,
      readFile: () => JSON.stringify(graph),
      validateGraph: () => ({ success: true }),
    });
    expect(valid).toEqual(graph);

    expect(loadUsableDesignGraph(graphPath, {
      exists: () => true,
      readFile: () => JSON.stringify({ nodes: [], edges: [] }),
      validateGraph: () => ({ success: true }),
    })).toBeNull();

    expect(loadUsableDesignGraph(graphPath, {
      exists: () => true,
      readFile: () => JSON.stringify(graph),
      validateGraph: () => ({ success: false }),
    })).toBeNull();
  });

  it("rejects a directory where the persisted graph file is expected", () => {
    const graphPath = join(createTempDirectory(), "graph.json");
    mkdirSync(graphPath);
    expect(loadUsableDesignGraph(graphPath, {
      exists: () => true,
      readFile: () => JSON.stringify({ kind: "design", nodes: [], edges: [] }),
      validateGraph: () => ({ success: true }),
    })).toBeNull();
  });

  it("returns null when the graph is missing, truncated, or invalid JSON", () => {
    expect(loadUsableDesignGraph("missing.json", {
      exists: () => false,
      readFile: readFileSync,
      validateGraph: () => ({ success: true }),
    })).toBeNull();

    expect(loadUsableDesignGraph("broken.json", {
      exists: () => true,
      readFile: () => "{ truncated",
      validateGraph: () => ({ success: true }),
    })).toBeNull();
  });
});

describe("Figma manifest validation", () => {
  it("requires project metadata and node/edge arrays", () => {
    expect(isValidDesignManifest({ project: {}, nodes: [], edges: [] })).toBe(true);
    expect(isValidDesignManifest({ project: {}, nodes: [], edges: {} })).toBe(false);
    expect(isValidDesignManifest({ nodes: [], edges: [] })).toBe(false);
    expect(isValidDesignManifest({ project: {}, nodes: [null], edges: [] })).toBe(false);
    expect(isValidDesignManifest({ project: {}, nodes: [{ id: "", type: "screen" }], edges: [] })).toBe(false);
    expect(isValidDesignManifest({ project: {}, nodes: [{ id: "screen:1", type: " " }], edges: [] })).toBe(false);
    expect(isValidDesignManifest({ project: {}, nodes: [], edges: [{ source: "a" }] })).toBe(false);
    expect(isValidDesignManifest({ project: {}, nodes: [], edges: [{ source: "", target: "b", type: "uses" }] })).toBe(false);
    expect(isValidDesignManifest({ project: {}, nodes: [], edges: [{ source: "a", target: " ", type: "uses" }] })).toBe(false);
    expect(isValidDesignManifest({ project: {}, nodes: [], edges: [{ source: "a", target: "b", type: "" }] })).toBe(false);
  });
});
