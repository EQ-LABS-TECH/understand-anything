import { describe, it, expect } from "vitest";
import {
  aggregateContainerEdges,
  aggregateLayerEdges,
  computePortals,
} from "../edgeAggregation";
import type { GraphEdge, EdgeType, KnowledgeGraph } from "@understand-anything/core/types";

const ce = (source: string, target: string, type: EdgeType = "calls"): GraphEdge => ({
  source,
  target,
  type,
  direction: "forward",
  weight: 1,
});

describe("aggregateContainerEdges", () => {
  it("returns empty arrays for empty input", () => {
    const r = aggregateContainerEdges([], new Map());
    expect(r.intraContainer).toEqual([]);
    expect(r.interContainerAggregated).toEqual([]);
  });

  it("preserves intra-container edges as-is", () => {
    const m = new Map([
      ["a", "auth"],
      ["b", "auth"],
    ]);
    const r = aggregateContainerEdges([ce("a", "b")], m);
    expect(r.intraContainer).toHaveLength(1);
    expect(r.interContainerAggregated).toEqual([]);
  });

  it("merges multiple same-direction inter edges into one", () => {
    const m = new Map([
      ["a", "auth"],
      ["b", "auth"],
      ["c", "cart"],
      ["d", "cart"],
    ]);
    const edges = [ce("a", "c"), ce("a", "d"), ce("b", "c", "imports")];
    const r = aggregateContainerEdges(edges, m);
    expect(r.interContainerAggregated).toHaveLength(1);
    const agg = r.interContainerAggregated[0];
    expect(agg.sourceContainerId).toBe("auth");
    expect(agg.targetContainerId).toBe("cart");
    expect(agg.count).toBe(3);
    expect(agg.edgeTypes.sort()).toEqual(["calls", "imports"]);
  });

  it("treats opposite directions as separate aggregated edges", () => {
    const m = new Map([
      ["a", "auth"],
      ["c", "cart"],
    ]);
    const r = aggregateContainerEdges([ce("a", "c"), ce("c", "a")], m);
    expect(r.interContainerAggregated).toHaveLength(2);
    const dirs = r.interContainerAggregated.map(
      (e) => `${e.sourceContainerId}→${e.targetContainerId}`,
    );
    expect(dirs.sort()).toEqual(["auth→cart", "cart→auth"]);
  });

  it("ignores edges whose endpoints have no container mapping", () => {
    const m = new Map([["a", "auth"]]);
    const r = aggregateContainerEdges([ce("a", "z")], m);
    expect(r.intraContainer).toEqual([]);
    expect(r.interContainerAggregated).toEqual([]);
  });

  it("does not collide when container ids contain the separator character", () => {
    // Pre-fix: key was `${sc} ${tc}` so `("x y", "z")` and `("x", "y z")`
    // would both map to `"x y z"`. Length-prefix on source prevents this.
    const m = new Map([
      ["a", "x y"],
      ["b", "z"],
      ["c", "x"],
      ["d", "y z"],
    ]);
    const r = aggregateContainerEdges([ce("a", "b"), ce("c", "d")], m);
    expect(r.interContainerAggregated).toHaveLength(2);
  });
});

describe("aggregateLayerEdges", () => {
  const graphWith = (
    memberships: Array<[string, string[]]>,
    edges: GraphEdge[],
  ): KnowledgeGraph =>
    ({
      nodes: [],
      edges,
      layers: memberships.map(([id, nodeIds]) => ({
        id,
        name: id,
        nodeIds,
      })),
    }) as unknown as KnowledgeGraph;

  it("attributes a shared endpoint to every distinct connected layer", () => {
    const graph = graphWith(
      [
        ["L1", ["shared"]],
        ["L2", ["shared"]],
        ["L3", ["external"]],
      ],
      [ce("shared", "external")],
    );

    const result = aggregateLayerEdges(graph);
    expect(result.map((item) => [item.sourceLayerId, item.targetLayerId, item.count])).toEqual([
      ["L1", "L3", 1],
      ["L2", "L3", 1],
    ]);
  });

  it("deduplicates a layer pair once per original edge when both endpoints are shared", () => {
    const graph = graphWith(
      [
        ["L1", ["source", "target"]],
        ["L2", ["source", "target"]],
      ],
      [ce("source", "target")],
    );

    expect(aggregateLayerEdges(graph)).toEqual([
      {
        sourceLayerId: "L1",
        targetLayerId: "L2",
        count: 1,
        edgeTypes: ["calls"],
      },
    ]);
  });

  it("counts repeated graph edges independently for each resulting pair", () => {
    const graph = graphWith(
      [
        ["L1", ["shared"]],
        ["L2", ["shared"]],
        ["L3", ["external"]],
      ],
      [ce("shared", "external"), ce("shared", "external", "imports")],
    );

    const result = aggregateLayerEdges(graph);
    expect(result).toHaveLength(2);
    expect(result.every((item) => item.count === 2)).toBe(true);
    expect(result.every((item) => item.edgeTypes.sort().join(",") === "calls,imports")).toBe(true);
  });

  it("keeps distinct layer pairs when IDs contain the pair separator", () => {
    const graph = graphWith(
      [
        ["a|b", ["source-ab"]],
        ["c", ["target-c"]],
        ["a", ["source-a"]],
        ["b|c", ["target-bc"]],
      ],
      [ce("source-ab", "target-c"), ce("source-a", "target-bc")],
    );

    expect(aggregateLayerEdges(graph)).toEqual([
      {
        sourceLayerId: "a|b",
        targetLayerId: "c",
        count: 1,
        edgeTypes: ["calls"],
      },
      {
        sourceLayerId: "a",
        targetLayerId: "b|c",
        count: 1,
        edgeTypes: ["calls"],
      },
    ]);
    expect(computePortals(graph, "a|b")).toEqual([
      { layerId: "c", layerName: "c", connectionCount: 1 },
    ]);
    expect(computePortals(graph, "a")).toEqual([
      { layerId: "b|c", layerName: "b|c", connectionCount: 1 },
    ]);
  });

  it("uses the full aggregation for portals from every membership layer", () => {
    const graph = graphWith(
      [
        ["L1", ["shared"]],
        ["L2", ["shared"]],
        ["L3", ["external"]],
      ],
      [ce("shared", "external")],
    );

    expect(computePortals(graph, "L1")).toEqual([
      { layerId: "L3", layerName: "L3", connectionCount: 1 },
    ]);
    expect(computePortals(graph, "L2")).toEqual([
      { layerId: "L3", layerName: "L3", connectionCount: 1 },
    ]);
  });
});
