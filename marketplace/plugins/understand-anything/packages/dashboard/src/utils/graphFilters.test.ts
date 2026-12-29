import { describe, expect, it } from "vitest";
import type { GraphEdge, GraphNode, KnowledgeGraph } from "@understand-anything/core/types";
import { ALL_COMPLEXITIES, ALL_EDGE_CATEGORIES, ALL_NODE_TYPES } from "../store";
import {
  expandCodeHierarchyNodeIds,
  getRelatedFileNodeIds,
  getRelatedSymbolNodeIds,
  getRelatedNodeIds,
  filterClassDetailNodes,
  getLayerCodeSymbolAvailability,
  filterKnowledgeGraph,
  filterLayerConnectionsGraph,
  filterEdgesByCategory,
  matchesEdgeFilters,
  matchesLayerFilter,
} from "./graphFilters";
import { computePortals } from "./edgeAggregation";
import { filterEdges } from "./filters";
import type { FilterState, NodeCategory } from "../store";

const categories: Record<NodeCategory, boolean> = {
  code: true, config: true, docs: true, infra: true, data: true, domain: true, knowledge: true, unknown: true,
};
const filters: FilterState = {
  nodeTypes: new Set(ALL_NODE_TYPES),
  complexities: new Set(ALL_COMPLEXITIES),
  layerIds: new Set(["layer-a"]),
  edgeCategories: new Set(ALL_EDGE_CATEGORIES),
  architectureCategories: new Set(),
  testContexts: new Set(),
};
const CATEGORY_BY_TYPE: Record<string, NodeCategory> = {
  file: "code", function: "code", class: "code", module: "code", concept: "code",
  config: "config", document: "docs", service: "infra", resource: "infra", pipeline: "infra",
  table: "data", endpoint: "data", schema: "data", domain: "domain", flow: "domain", step: "domain",
  article: "knowledge", entity: "knowledge", topic: "knowledge", claim: "knowledge", source: "knowledge",
};
const node = (id: string, type: string, complexity = "simple", architectureCategory = CATEGORY_BY_TYPE[type] ?? "unknown") =>
  ({ id, type, complexity, name: id, architectureCategory } as GraphNode);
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

describe("code hierarchy expansion", () => {
  const file = node("file-a", "file");
  const cls = node("class-a", "class");
  const method = node("function-method", "function");
  const nested = node("function-nested", "function");
  const topLevel = node("function-top", "function");
  const nodes = [file, cls, method, nested, topLevel];
  const byId = new Map(nodes.map((item) => [item.id, item]));
  const edges = [
    { source: file.id, target: cls.id, type: "contains" },
    { source: cls.id, target: method.id, type: "contains" },
    { source: method.id, target: nested.id, type: "contains" },
    { source: file.id, target: topLevel.id, type: "contains" },
    { source: method.id, target: topLevel.id, type: "calls" },
  ];

  it("expands files to classes without including functions when disabled", () => {
    expect([...expandCodeHierarchyNodeIds(edges as never, byId, new Set([file.id]), false)].sort())
      .toEqual(["file-a", "class-a"].sort());
  });

  it("includes the explicitly selected function even without a contains edge", () => {
    const orphanFunction = node("function-orphan", "function");
    const orphanMap = new Map([[orphanFunction.id, orphanFunction]]);

    expect([
      ...expandCodeHierarchyNodeIds(
        [],
        orphanMap,
        new Set(["file-root"]),
        true,
        orphanFunction.id,
      ),
    ]).toContain(orphanFunction.id);
  });

  it("recursively expands class methods and nested functions when enabled", () => {
    expect([...expandCodeHierarchyNodeIds(edges as never, byId, new Set([file.id]), true)].sort())
      .toEqual(["file-a", "class-a", "function-method", "function-top", "function-nested"].sort());
  });
});

describe("project-wide symbol neighborhood", () => {
  it.each(["class", "function"] as const)(
    "keeps only the selected %s and directly connected symbols of the same type",
    (symbolType) => {
      const nodes = [
        node("selected", symbolType),
        node("related-a", symbolType),
        node("related-b", symbolType),
        node("unrelated", symbolType),
        node("other-type", symbolType === "class" ? "function" : "class"),
      ];
      const byId = new Map(nodes.map((item) => [item.id, item]));
      const edges = [
        { source: "selected", target: "related-a", type: "calls" },
        { source: "related-b", target: "selected", type: "depends_on" },
        { source: "related-a", target: "unrelated", type: "calls" },
        { source: "selected", target: "other-type", type: "contains" },
      ] as GraphEdge[];

      expect([...getRelatedSymbolNodeIds(edges, byId, "selected", symbolType)].sort())
        .toEqual(["related-a", "related-b", "selected"]);
    },
  );

  it("does not expand a selected symbol to its connected symbol's neighbors", () => {
    const nodes = [node("selected", "class"), node("related", "class"), node("second-degree", "class")];
    const byId = new Map(nodes.map((item) => [item.id, item]));
    const edges = [
      { source: "selected", target: "related", type: "calls" },
      { source: "related", target: "second-degree", type: "calls" },
    ] as GraphEdge[];

    expect([...getRelatedSymbolNodeIds(edges, byId, "selected", "class")].sort())
      .toEqual(["related", "selected"]);
  });
});

describe("edge-filtered neighborhoods", () => {
  it("does not retain neighbors connected only by excluded edge categories", () => {
    const files = [node("file-a", "file"), node("file-b", "file"), node("file-c", "file")];
    const byId = new Map(files.map((item) => [item.id, item]));
    const edges = [
      { source: "file-a", target: "file-b", type: "imports" },
      { source: "file-a", target: "file-c", type: "calls" },
    ] as GraphEdge[];
    const eligible = filterEdgesByCategory(edges, {
      ...filters,
      edgeCategories: new Set(ALL_EDGE_CATEGORIES.filter((category) => category === "structural")),
    });

    expect([...getRelatedFileNodeIds(eligible, byId, "file-a")].sort())
      .toEqual(["file-a", "file-b"]);
  });
});

describe("Overview file neighborhood", () => {
  it("keeps only the selected file and directly related files", () => {
    const files = [node("file-a", "file"), node("file-b", "file"), node("file-c", "file"), node("class-b", "class")];
    const byId = new Map(files.map((item) => [item.id, item]));
    const edges = [
      { source: "file-a", target: "file-b", type: "imports" },
      { source: "file-c", target: "file-a", type: "depends_on" },
      { source: "file-b", target: "class-b", type: "contains" },
    ] as GraphEdge[];
    expect([...getRelatedFileNodeIds(edges, byId, "file-a")].sort()).toEqual(["file-a", "file-b", "file-c"]);
  });
  it("does not expand related files to their own contents", () => {
    const files = [node("file-a", "file"), node("file-b", "file"), node("class-b", "class")];
    const byId = new Map(files.map((item) => [item.id, item]));
    const edges = [{ source: "file-a", target: "file-b", type: "imports" }] as GraphEdge[];
    expect([...getRelatedFileNodeIds(edges, byId, "file-a")].sort()).toEqual(["file-a", "file-b"]);
  });
});

describe("ALL selected-node neighborhood", () => {
  it("keeps only the selected node and its direct neighbors, without expanding their neighbors", () => {
    const nodes = [
      node("selected", "class"),
      node("direct-file", "file"),
      node("direct-function", "function"),
      node("indirect", "file"),
    ];
    const nodesById = new Map(nodes.map((item) => [item.id, item]));
    const edges = [
      { source: "selected", target: "direct-file", type: "imports" },
      { source: "direct-function", target: "selected", type: "calls" },
      { source: "direct-file", target: "indirect", type: "imports" },
    ] as GraphEdge[];

    expect([...getRelatedNodeIds(edges, nodesById, "selected")].sort())
      .toEqual(["direct-file", "direct-function", "selected"]);
  });

  it("returns no nodes when the selected component does not exist", () => {
    expect(getRelatedNodeIds([], new Map(), "missing").size).toBe(0);
  });
});

describe("class detail node selection", () => {
  const detailNodes = [
    node("file-a", "file"),
    node("class-a", "class"),
    node("function-a", "function"),
    node("service-a", "service"),
  ];

  it("shows files and classes when the Classes view is selected", () => {
    expect(filterClassDetailNodes(detailNodes, false).map((item) => item.id))
      .toEqual(["file-a", "class-a"]);
  });

  it("shows files, classes, and functions when the FN view is selected", () => {
    expect(filterClassDetailNodes(detailNodes, true).map((item) => item.id))
      .toEqual(["file-a", "class-a", "function-a"]);
  });
});

describe("graph filtering", () => {
  it("treats an empty layer selection as Any", () => {
    expect(matchesLayerFilter("layer-a", new Set())).toBe(true);
    expect(matchesLayerFilter("layer-a", new Set(["layer-a"]))).toBe(true);
    expect(matchesLayerFilter("layer-a", new Set(["layer-b"]))).toBe(false);
  });

  it("treats empty filter dimensions as Any across the complete graph pipeline", () => {
    const noCategoriesSelected = {
      code: false, config: false, docs: false, infra: false,
      data: false, domain: false, knowledge: false, unknown: false,
    };
    const neutralFilters: FilterState = {
      nodeTypes: new Set(),
      complexities: new Set(),
      layerIds: new Set(),
      edgeCategories: new Set(),
      architectureCategories: new Set(),
      testContexts: new Set(),
    };

    const result = filterKnowledgeGraph(graph, neutralFilters, noCategoriesSelected);

    expect(result.nodes.map((item) => item.id)).toEqual(["a", "b", "c"]);
    expect(result.edges).toHaveLength(2);
    expect(result.layers.map((layer) => layer.id)).toEqual(["layer-a", "layer-b"]);
  });

  it("treats an empty layer selection as Any when building portal connections", () => {
    const noCategoriesSelected = {
      code: false, config: false, docs: false, infra: false,
      data: false, domain: false, knowledge: false, unknown: false,
    };
    const neutralFilters: FilterState = {
      nodeTypes: new Set(),
      complexities: new Set(),
      layerIds: new Set(),
      edgeCategories: new Set(),
      architectureCategories: new Set(),
      testContexts: new Set(),
    };

    const result = filterLayerConnectionsGraph(graph, neutralFilters, noCategoriesSelected);

    expect(result.nodes.map((item) => item.id)).toEqual(["a", "b", "c"]);
    expect(result.edges).toHaveLength(2);
    expect(result.layers.map((layer) => layer.id)).toEqual(["layer-a", "layer-b"]);
  });

  it("shows the full graph when no category is selected", () => {
    const noCategoriesSelected = {
      code: false, config: false, docs: false, infra: false,
      data: false, domain: false, knowledge: false, unknown: false,
    };
    const result = filterKnowledgeGraph(
      graph,
      { ...filters, layerIds: new Set(["layer-a", "layer-b"]) },
      noCategoriesSelected,
    );
    expect(result.nodes.map((item) => item.id)).toEqual(["a", "b", "c"]);
  });

  it("shows only selected categories when one or more are active", () => {
    const dataAndCodeSelected = {
      ...categories,
      code: true,
      data: true,
      config: false,
      docs: false,
      infra: false,
      domain: false,
      knowledge: false,
    };
    const categoryGraph = {
      nodes: [node("code-file", "file"), node("data-table", "table"), node("docs", "document")],
      edges: [],
      layers: [{ id: "layer-a", name: "A", nodeIds: ["code-file", "data-table", "docs"] }],
    } as unknown as KnowledgeGraph;
    const result = filterKnowledgeGraph(
      categoryGraph,
      { ...filters, nodeTypes: new Set(["file", "table"]), layerIds: new Set(["layer-a"]) },
      dataAndCodeSelected,
    );
    expect(result.nodes.map((item) => item.id)).toEqual(["code-file", "data-table"]);
  });


  it("filters by architecture category independently from technical node type", () => {
    const mixedGraph = {
      nodes: [
        node("platform-test", "file", "simple", "infra"),
        node("business-test", "file", "simple", "domain"),
      ],
      edges: [],
      layers: [{ id: "layer-a", name: "A", nodeIds: ["platform-test", "business-test"] }],
    } as unknown as KnowledgeGraph;
    const infraOnly = {
      ...categories,
      code: false, config: false, docs: false, infra: true,
      data: false, domain: false, knowledge: false, unknown: false,
    };
    const result = filterKnowledgeGraph(
      mixedGraph,
      { ...filters, nodeTypes: new Set(["file"]), layerIds: new Set(["layer-a"]) },
      infraOnly,
    );
    expect(result.nodes.map((item) => item.id)).toEqual(["platform-test"]);
  });

  it("filters test context independently from architectural category", () => {
    const testGraph = {
      nodes: [
        { ...node("unit-platform", "file", "simple", "infra"), testContext: "unit" },
        { ...node("e2e-platform", "file", "simple", "infra"), testContext: "e2e" },
      ],
      edges: [],
      layers: [{ id: "layer-a", name: "A", nodeIds: ["unit-platform", "e2e-platform"] }],
    } as unknown as KnowledgeGraph;
    const result = filterKnowledgeGraph(
      testGraph,
      { ...filters, nodeTypes: new Set(["file"]), layerIds: new Set(["layer-a"]), testContexts: new Set(["unit"]) },
      categories,
    );
    expect(result.nodes.map((item) => item.id)).toEqual(["unit-platform"]);
  });

  it("filters the overview graph by selected layers and node categories", () => {
    const result = filterKnowledgeGraph(graph, filters, { ...categories, docs: false });
    expect(result.nodes.map((item) => item.id)).toEqual(["a"]);
    expect(result.layers.map((layer) => layer.id)).toEqual(["layer-a"]);
    expect(result.layers[0].nodeIds).toEqual(["a"]);
  });

  it("excludes unknown edge types even when every known category is selected", () => {
    // Exercise runtime handling of malformed/forward-unknown data without widening EdgeType.
    const unknownEdge = {
      source: "a",
      target: "b",
      type: "unclassified_relation",
      direction: "forward",
      weight: 1,
    } as unknown as GraphEdge;
    const allCategoriesSelected = {
      ...filters,
      edgeCategories: new Set(ALL_EDGE_CATEGORIES),
    };

    expect(matchesEdgeFilters(unknownEdge, allCategoriesSelected)).toBe(false);
    expect(filterEdges([unknownEdge], new Set(["a", "b"]), allCategoriesSelected)).toEqual([]);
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

  it("applies each of the seven category toggles to portal endpoints", () => {
    const categoryCases: Array<[NodeCategory, string]> = [
      ["code", "file"],
      ["config", "config"],
      ["docs", "document"],
      ["infra", "service"],
      ["data", "table"],
      ["domain", "domain"],
      ["knowledge", "article"],
    ];
    const categoryGraph = {
      nodes: categoryCases.map(([category, type]) => node(category, type)),
      edges: categoryCases.slice(1).map(([category]) => ({
        source: "code", target: category, type: "imports",
      })),
      layers: categoryCases.map(([category]) => ({
        id: `layer-${category}`, name: category, nodeIds: [category],
      })),
    } as unknown as KnowledgeGraph;
    const allLayerFilters = {
      ...filters,
      layerIds: new Set(categoryCases.map(([category]) => `layer-${category}`)),
    };

    for (const [category, type] of categoryCases) {
      const visibleCategories = { ...categories, [category]: false };
      const result = filterLayerConnectionsGraph(categoryGraph, allLayerFilters, visibleCategories);
      expect(result.nodes.some((item) => item.type === type)).toBe(false);
      expect(result.edges.every((edge) =>
        result.nodes.some((item) => item.id === edge.source)
        && result.nodes.some((item) => item.id === edge.target),
      )).toBe(true);
    }
  });

  it("does not apply structural layer selection to the domain view", () => {
    const result = filterKnowledgeGraph(graph, {
      ...filters,
      nodeTypes: new Set(["config"]),
    }, categories, false);
    expect(result.nodes.map((item) => item.id)).toEqual(["c"]);
  });
});


describe("layer code symbol availability", () => {
  const createLayerGraph = (
    nodes: Array<{ id: string; type: string }>,
    edges: Array<{ source: string; target: string; type: string }>,
  ) => ({
    nodes,
    edges,
    layers: [{ id: "layer:active", name: "Active", nodeIds: ["file:one"] }],
  }) as unknown as KnowledgeGraph;

  it("reports no available controls when the layer has no classes or functions", () => {
    const graph = createLayerGraph([node("file:one", "file")], []);
    expect(getLayerCodeSymbolAvailability(graph, "layer:active")).toEqual({
      hasFiles: true,
      hasClasses: false,
      hasFunctions: false,
    });
  });

  it("reports classes and functions independently", () => {
    const graph = createLayerGraph(
      [node("file:one", "file"), node("class:one", "class"), node("function:one", "function")],
      [
        { source: "file:one", target: "class:one", type: "contains" },
        { source: "file:one", target: "function:one", type: "contains" },
      ],
    );
    expect(getLayerCodeSymbolAvailability(graph, "layer:active")).toEqual({
      hasFiles: true,
      hasClasses: true,
      hasFunctions: true,
    });
  });

  it("keeps Functions available when functions exist without classes", () => {
    const graph = createLayerGraph(
      [node("file:one", "file"), node("function:one", "function")],
      [{ source: "file:one", target: "function:one", type: "contains" }],
    );
    const nodesById = new Map(graph.nodes.map((item) => [item.id, item]));
    expect(getLayerCodeSymbolAvailability(graph, "layer:active")).toEqual({
      hasFiles: true,
      hasClasses: false,
      hasFunctions: true,
    });
    expect([
      ...expandCodeHierarchyNodeIds(
        graph.edges as never,
        nodesById,
        new Set(["file:one"]),
        true,
      ),
    ]).toEqual(["file:one", "function:one"]);
  });

  it("finds functions through intermediate containment nodes", () => {
    const graph = createLayerGraph(
      [node("file:one", "file"), node("module:one", "module"), node("function:one", "function")],
      [
        { source: "file:one", target: "module:one", type: "contains" },
        { source: "module:one", target: "function:one", type: "contains" },
      ],
    );
    const nodesById = new Map(graph.nodes.map((item) => [item.id, item]));
    expect(getLayerCodeSymbolAvailability(graph, "layer:active").hasFunctions).toBe(true);
    expect([
      ...expandCodeHierarchyNodeIds(
        graph.edges as never,
        nodesById,
        new Set(["file:one"]),
        true,
      ),
    ]).toEqual(["file:one", "function:one"]);
  });

  it("uses only the selected overview layers when no layer is active", () => {
    const graph = {
      nodes: [
        node("file:benchmarks", "file"),
        node("function:benchmark", "function"),
        node("file:other", "file"),
        node("class:other", "class"),
      ],
      edges: [
        { source: "file:benchmarks", target: "function:benchmark", type: "contains" },
        { source: "file:other", target: "class:other", type: "contains" },
      ],
      layers: [
        { id: "layer:benchmarks", name: "Benchmarks", nodeIds: ["file:benchmarks"] },
        { id: "layer:other", name: "Other", nodeIds: ["file:other"] },
      ],
    } as unknown as KnowledgeGraph;

    expect(
      getLayerCodeSymbolAvailability(graph, null, new Set(["layer:benchmarks"])),
    ).toEqual({ hasFiles: true, hasClasses: false, hasFunctions: true });
  });

  it("unions symbol availability across selected overview layers", () => {
    const graph = {
      nodes: [
        node("file:one", "file"),
        node("function:one", "function"),
        node("file:two", "file"),
        node("class:two", "class"),
      ],
      edges: [
        { source: "file:one", target: "function:one", type: "contains" },
        { source: "file:two", target: "class:two", type: "contains" },
      ],
      layers: [
        { id: "layer:one", name: "One", nodeIds: ["file:one"] },
        { id: "layer:two", name: "Two", nodeIds: ["file:two"] },
      ],
    } as unknown as KnowledgeGraph;

    expect(
      getLayerCodeSymbolAvailability(graph, null, new Set(["layer:one", "layer:two"])),
    ).toEqual({ hasFiles: true, hasClasses: true, hasFunctions: true });
  });

  it("computes availability for the whole graph when no layer or layer filter is active", () => {
    const graph = createLayerGraph(
      [node("file:one", "file"), node("class:one", "class")],
      [],
    );
    expect(getLayerCodeSymbolAvailability(graph, null).hasClasses).toBe(true);
  });
});
