import { describe, expect, it } from "vitest";
import type { GraphNode, KnowledgeGraph } from "@understand-anything/core/types";
import { ALL_COMPLEXITIES, ALL_EDGE_CATEGORIES, ALL_NODE_TYPES } from "../store";
import { filterClassDetailNodes, filterKnowledgeGraph, filterLayerConnectionsGraph, matchesEdgeFilters } from "./graphFilters";
import { computePortals } from "./edgeAggregation";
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

describe("class detail node selection", () => {
  const detailNodes = [
    node("file-a", "file"),
    node("class-a", "class"),
    node("function-a", "function"),
    node("service-a", "service"),
  ];

  it("shows only classes when function expansion is disabled", () => {
    expect(filterClassDetailNodes(detailNodes, false).map((item) => item.id))
      .toEqual(["class-a"]);
  });

  it("includes functions only when function expansion is enabled", () => {
    expect(filterClassDetailNodes(detailNodes, true).map((item) => item.id))
      .toEqual(["class-a", "function-a"]);
  });
});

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

  it("does not create a portal from a node hidden by its category filter", () => {
    const portalGraph = filterLayerConnectionsGraph(
      graph,
      { ...filters, layerIds: new Set(["layer-a", "layer-b"]) },
      { ...categories, config: false },
    );

    expect(portalGraph.nodes.map((item) => item.id)).toEqual(["a", "b"]);
    expect(portalGraph.edges.map((edge) => edge.type)).toEqual(["imports"]);
    expect(computePortals(portalGraph, "layer-a")).toEqual([]);
  });

  it("keeps only category-visible endpoints when aggregating cross-layer connections", () => {
    const portalGraph = filterLayerConnectionsGraph(
      graph,
      { ...filters, layerIds: new Set(["layer-a", "layer-b"]) },
      { ...categories, docs: false },
    );

    expect(portalGraph.nodes.map((item) => item.id)).toEqual(["a", "c"]);
    expect(portalGraph.edges.map((edge) => edge.target)).toEqual(["c"]);
    expect(computePortals(portalGraph, "layer-a").map((portal) => portal.layerId))
      .toEqual(["layer-b"]);
  });

  it("does not apply structural layer selection to the domain view", () => {
    const result = filterKnowledgeGraph(graph, {
      ...filters,
      nodeTypes: new Set(["config"]),
    }, categories, false);
    expect(result.nodes.map((item) => item.id)).toEqual(["c"]);
  });
});
