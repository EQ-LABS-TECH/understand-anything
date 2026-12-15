import { describe, expect, it } from "vitest";
import type { GraphNode, KnowledgeGraph, Layer } from "@understand-anything/core/types";
import { buildLayerInspectorData } from "./layerInspector";

function node(id: string, type: GraphNode["type"] = "file"): GraphNode {
  return {
    id,
    type,
    name: id,
    summary: "",
    tags: [],
    complexity: "simple",
  };
}

function graph(nodes: GraphNode[], edges: KnowledgeGraph["edges"] = []): KnowledgeGraph {
  return {
    version: "1",
    project: {
      name: "fixture",
      languages: [],
      frameworks: [],
      description: "",
      analyzedAt: "",
      gitCommitHash: "",
    },
    nodes,
    edges,
    layers: [],
    tour: [],
  };
}

const layer: Layer = {
  id: "layer:scripts",
  name: "scripts",
  description: "Source files under scripts",
  nodeIds: ["a", "b", "missing"],
};

describe("buildLayerInspectorData", () => {
  it("counts only resolved unique nodes and calculates type percentages", () => {
    const result = buildLayerInspectorData(
      { ...layer, nodeIds: ["a", "b", "a", "missing"] },
      graph([node("a", "file"), node("b", "function")]),
    );

    expect(result.nodes.map((item) => item.id)).toEqual(["a", "b"]);
    expect(result.typeCounts).toEqual([
      { type: "file", count: 1, percentage: 50 },
      { type: "function", count: 1, percentage: 50 },
    ]);
    expect(result.typeCounts.reduce((sum, item) => sum + item.count, 0)).toBe(2);
  });

  it("counts files in the layer and nested classes/functions in their files", () => {
    const result = buildLayerInspectorData(
      { ...layer, nodeIds: ["file-a", "file-b"] },
      graph(
        [
          node("file-a", "file"),
          node("file-b", "file"),
          node("class-a", "class"),
          node("method-a", "function"),
          node("function-a", "function"),
          node("nested-class", "class"),
          node("outside-class", "class"),
        ],
        [
          { source: "file-a", target: "class-a", type: "contains", direction: "forward", weight: 1 },
          { source: "class-a", target: "method-a", type: "contains", direction: "forward", weight: 1 },
          { source: "file-a", target: "function-a", type: "contains", direction: "forward", weight: 1 },
          { source: "file-b", target: "nested-class", type: "contains", direction: "forward", weight: 1 },
          { source: "outside-class", target: "method-a", type: "contains", direction: "forward", weight: 1 },
        ],
      ),
    );

    expect(result.contentCounts).toEqual({ files: 2, classes: 2, functions: 2 });
  });

  it("returns zero content counts for an empty or unresolved layer", () => {
    const result = buildLayerInspectorData(layer, graph([]));
    expect(result.nodes).toEqual([]);
    expect(result.typeCounts).toEqual([]);
    expect(result.contentCounts).toEqual({ files: 0, classes: 0, functions: 0 });
    expect(result.relationships).toEqual([]);
  });

  it("separates internal and external relationships and preserves direction", () => {
    const result = buildLayerInspectorData(
      layer,
      graph(
        [node("a"), node("b", "function"), node("outside", "class")],
        [
          { source: "a", target: "b", type: "contains", direction: "forward", weight: 1 },
          { source: "a", target: "outside", type: "imports", direction: "forward", weight: 1 },
          { source: "outside", target: "b", type: "calls", direction: "forward", weight: 1 },
        ],
      ),
    );

    expect(result.relationships.map(({ direction, scope, node: other }) => ({
      direction, scope, other: other.id,
    }))).toEqual([
      { direction: "outgoing", scope: "internal", other: "b" },
      { direction: "outgoing", scope: "external", other: "outside" },
      { direction: "incoming", scope: "external", other: "outside" },
    ]);
  });

  it("ignores edges with unresolved endpoints and edges unrelated to the layer", () => {
    const result = buildLayerInspectorData(
      layer,
      graph(
        [node("a"), node("unrelated")],
        [
          { source: "a", target: "missing", type: "imports", direction: "forward", weight: 1 },
          { source: "unrelated", target: "unresolved", type: "calls", direction: "forward", weight: 1 },
          { source: "unrelated", target: "unrelated", type: "related", direction: "bidirectional", weight: 1 },
        ],
      ),
    );

    expect(result.relationships).toEqual([]);
  });
});
