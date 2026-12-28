import { describe, expect, it } from "vitest";
import { compareGraphs, edgeKey, nodeKey } from "../../scripts/compare-knowledge-graphs.mjs";

function graph({ nodes = [], edges = [], commit = "abc123" } = {}) {
  return {
    version: "1.0.0",
    kind: "codebase",
    project: {
      name: "fixture",
      languages: ["TypeScript"],
      frameworks: [],
      description: "Fixture",
      analyzedAt: "2026-12-17T00:00:00.000Z",
      gitCommitHash: commit,
    },
    nodes,
    edges,
    layers: [],
    tour: [],
  };
}

function node(id, overrides = {}) {
  return {
    id,
    type: "function",
    name: "loadConfig",
    filePath: "src/config.ts",
    qualifiedName: "loadConfig",
    summary: "Loads configuration",
    tags: [],
    complexity: "simple",
    ...overrides,
  };
}

describe("knowledge graph comparison", () => {
  it("uses semantic identity instead of generator-specific node IDs", () => {
    expect(nodeKey(node("ci-1"))).toBe(nodeKey(node("ai-99")));
  });

  it("matches edges through semantic endpoint identities", () => {
    const baseline = graph({
      nodes: [node("ci-a"), node("ci-b", { name: "saveConfig", qualifiedName: "saveConfig" })],
      edges: [{ source: "ci-a", target: "ci-b", type: "calls", direction: "forward", weight: 1 }],
    });
    const candidate = graph({
      nodes: [node("ai-a"), node("ai-b", { name: "saveConfig", qualifiedName: "saveConfig" })],
      edges: [{ source: "ai-a", target: "ai-b", type: "calls", direction: "forward", weight: 1 }],
    });

    const report = compareGraphs(baseline, candidate, "baseline-hash", "candidate-hash");
    expect(report.metrics.nodes).toMatchObject({ baseline: 2, candidate: 2, matched: 2, f1: 1 });
    expect(report.metrics.edges).toMatchObject({ baseline: 1, candidate: 1, matched: 1, f1: 1 });
    expect(report.comparability.sameSourceCommit).toBe(true);
  });

  it("reports omissions, additions and attribute divergences", () => {
    const baseline = graph({ nodes: [node("a"), node("b", { name: "saveConfig", qualifiedName: "saveConfig" })] });
    const candidate = graph({
      nodes: [
        node("x", { summary: "Loads runtime configuration" }),
        node("z", { name: "parseConfig", qualifiedName: "parseConfig" }),
      ],
    });

    const report = compareGraphs(baseline, candidate, "b", "c");
    expect(report.metrics.nodes).toMatchObject({ matched: 1, omitted: 1, added: 1 });
    expect(report.metrics.nodeAttributeDifferences).toEqual([
      { key: JSON.stringify(["function", "src/config.ts", "loadConfig"]), fields: ["summary"] },
    ]);
  });

  it("does not create an edge identity when an endpoint is unresolved", () => {
    expect(edgeKey(
      { source: "missing", target: "also-missing", type: "calls" },
      new Map(),
    )).toBeNull();
  });

  it("flags duplicate semantic identities and dangling references", () => {
    const invalid = graph({
      nodes: [node("a"), node("b")],
      edges: [{ source: "a", target: "missing", type: "calls", direction: "forward", weight: 1 }],
    });
    const report = compareGraphs(invalid, graph(), "b", "c");
    expect(report.structure.baseline.duplicateNodeSemanticKeys).toContain(JSON.stringify(["function", "src/config.ts", "loadConfig"]));
    expect(report.structure.baseline.danglingEdges).toHaveLength(1);
  });

  it("does not claim comparable commits when source metadata is missing", () => {
    const baseline = graph();
    const candidate = graph();
    delete baseline.project.gitCommitHash;
    delete candidate.project.gitCommitHash;
    const report = compareGraphs(baseline, candidate, "b", "c");
    expect(report.comparability.sameSourceCommit).toBe(false);
  });
});
