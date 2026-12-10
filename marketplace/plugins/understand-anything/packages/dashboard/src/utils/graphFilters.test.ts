import { describe, expect, it } from "vitest";
import type { KnowledgeGraph } from "@understand-anything/core/types";
import {
  expandCodeHierarchyNodeIds,
  getLayerCodeSymbolAvailability,
} from "./graphFilters";

function createGraph(
  nodes: Array<{ id: string; type: string }>,
  edges: Array<{ source: string; target: string; type: string }>,
): KnowledgeGraph {
  return {
    nodes,
    edges,
    layers: [{ id: "layer:active", name: "Active", nodeIds: ["file:one"] }],
  } as unknown as KnowledgeGraph;
}

describe("layer code symbol availability", () => {
  it("disables both controls when the active layer has no classes or functions", () => {
    const graph = createGraph(
      [{ id: "file:one", type: "file" }],
      [],
    );

    expect(getLayerCodeSymbolAvailability(graph, "layer:active")).toEqual({
      hasClasses: false,
      hasFunctions: false,
    });
  });

  it("reports classes and functions independently", () => {
    const graph = createGraph(
      [
        { id: "file:one", type: "file" },
        { id: "class:one", type: "class" },
        { id: "function:one", type: "function" },
      ],
      [
        { source: "file:one", target: "class:one", type: "contains" },
        { source: "file:one", target: "function:one", type: "contains" },
      ],
    );

    expect(getLayerCodeSymbolAvailability(graph, "layer:active")).toEqual({
      hasClasses: true,
      hasFunctions: true,
    });
  });

  it("keeps Functions available when the layer has functions but no classes", () => {
    const graph = createGraph(
      [
        { id: "file:one", type: "file" },
        { id: "function:one", type: "function" },
      ],
      [{ source: "file:one", target: "function:one", type: "contains" }],
    );

    expect(getLayerCodeSymbolAvailability(graph, "layer:active")).toEqual({
      hasClasses: false,
      hasFunctions: true,
    });
    expect(
      [...expandCodeHierarchyNodeIds(
        graph.edges,
        new Map(graph.nodes.map((node) => [node.id, node])),
        new Set(["file:one"]),
        true,
      )],
    ).toEqual(["file:one", "function:one"]);
  });

  it("finds symbols through intermediate containment nodes", () => {
    const graph = createGraph(
      [
        { id: "file:one", type: "file" },
        { id: "module:one", type: "module" },
        { id: "function:one", type: "function" },
      ],
      [
        { source: "file:one", target: "module:one", type: "contains" },
        { source: "module:one", target: "function:one", type: "contains" },
      ],
    );

    expect(getLayerCodeSymbolAvailability(graph, "layer:active").hasFunctions).toBe(true);
    expect(
      [...expandCodeHierarchyNodeIds(
        graph.edges,
        new Map(graph.nodes.map((node) => [node.id, node])),
        new Set(["file:one"]),
        true,
      )],
    ).toEqual(["file:one", "function:one"]);
  });

  it("computes availability across the graph when no layer is active", () => {
    const graph = createGraph(
      [
        { id: "file:one", type: "file" },
        { id: "class:one", type: "class" },
      ],
      [{ source: "file:one", target: "class:one", type: "contains" }],
    );

    expect(getLayerCodeSymbolAvailability(graph, null).hasClasses).toBe(true);
  });
});
