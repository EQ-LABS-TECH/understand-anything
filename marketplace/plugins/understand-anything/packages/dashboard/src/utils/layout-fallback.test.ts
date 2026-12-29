import { describe, expect, it } from "vitest";
import type { Edge, Node } from "@xyflow/react";
import { applyGridLayout } from "./layout";

describe("applyGridLayout", () => {
  it("uses the largest node dimensions to keep variable-size nodes separated", () => {
    const nodes = [
      { id: "a", position: { x: 0, y: 0 } },
      { id: "b", position: { x: 0, y: 0 } },
      { id: "c", position: { x: 0, y: 0 } },
    ] as unknown as Node[];
    const edges: Edge[] = [];
    const dims = new Map([
      ["a", { width: 320, height: 180 }],
      ["b", { width: 260, height: 120 }],
      ["c", { width: 200, height: 90 }],
    ]);

    const result = applyGridLayout(nodes, edges, dims, 2);
    expect(result.nodes.map((node) => node.position)).toEqual([
      { x: 0, y: 0 },
      { x: 400, y: 0 },
      { x: 0, y: 260 },
    ]);
    expect(result.edges).toBe(edges);
  });
});
