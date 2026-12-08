import { describe, expect, it } from "vitest";
import type { GraphNode, KnowledgeGraph } from "@understand-anything/core/types";
import { ALL_COMPLEXITIES, ALL_EDGE_CATEGORIES, ALL_NODE_TYPES } from "../store";
import { filterKnowledgeGraph, matchesEdgeFilters } from "./graphFilters";
import type { FilterState, NodeCategory } from "../store";

const categories: Record<NodeCategory, boolean> = {
  code: true, config: true, docs: true, infra: true, data: true, domain: true, knowledge: true,
};
const filters: FilterState = {
  nodeTypes: new Set(ALL_NODE_TYPES),
  complexities: new Set(ALL_COMPLEXITIES),
  layerIds: new Set(["layer-a"]),
  edgeCategories: new Set(ALL_EDGE_CATEGORIES),
};
const node = (id: string, type: string, complexity = "simple") =>
  ({ id, type, complexity, name: id } as GraphNode);
const graph = {
  nodes: [node("a", "file"), node("b", "document"), node("c", "config")],
  edges: [
    { source: "a", target: "b", type: "imports" },
    { source: "a", target: "c", type: "depends_on" },
  ],
  layers: [
    { id: "layer-a", name: "A", nodeIds: ["a", "b"] },
    { id: "layer-b", name: "B", nodeIds: ["c"] },
  ],
} as unknown as KnowledgeGraph;

describe("graph filtering", () => {
  it("filters the overview graph by selected layers and node categories", () => {
    const result = filterKnowledgeGraph(graph, filters, { ...categories, docs: false });
    expect(result.nodes.map((item) => item.id)).toEqual(["a"]);
    expect(result.layers.map((layer) => layer.id)).toEqual(["layer-a"]);
    expect(result.layers[0].nodeIds).toEqual(["a"]);
  });

  it("filters edges by the selected edge categories", () => {
    const dependencyFilters = {
      ...filters,
      layerIds: new Set(["layer-a", "layer-b"]),
      edgeCategories: new Set(["dependencies"] as const),
    };
    const result = filterKnowledgeGraph(graph, dependencyFilters, categories);
    expect(result.edges.map((edge) => edge.type)).toEqual(["depends_on"]);
    expect(matchesEdgeFilters(graph.edges[1] as never, dependencyFilters)).toBe(true);
    expect(matchesEdgeFilters(graph.edges[0] as never, dependencyFilters)).toBe(false);
  });

  it("filters nodes by complexity and type", () => {
    const result = filterKnowledgeGraph(graph, {
      ...filters,
      nodeTypes: new Set(["file"]),
      complexities: new Set(["complex"]),
    }, categories);
    expect(result.nodes).toEqual([]);
  });

  it("does not apply structural layer selection to the domain view", () => {
    const result = filterKnowledgeGraph(graph, {
      ...filters,
      nodeTypes: new Set(["config"]),
    }, categories, false);
    expect(result.nodes.map((item) => item.id)).toEqual(["c"]);
  });
});
