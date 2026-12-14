import { describe, expect, it } from "vitest";
import { NODE_HEIGHT, NODE_WIDTH } from "./layout";
import { createFileHierarchyLayout } from "./file-hierarchy-layout";

describe("createFileHierarchyLayout", () => {
  it("places the file above a balanced grid of all defined symbols", () => {
    const nodes = [
      { id: "file:benchmark", type: "file" },
      ...Array.from({ length: 61 }, (_, index) => ({
        id: `function:${index}`,
        type: "function",
      })),
      ...Array.from({ length: 4 }, (_, index) => ({
        id: `class:${index}`,
        type: "class",
      })),
    ];
    const layout = createFileHierarchyLayout(nodes.map((node) => node.id), nodes);

    expect(layout).not.toBeNull();
    expect(layout!.positions.size).toBe(66);

    const filePosition = layout!.positions.get("file:benchmark")!;
    const symbolPositions = nodes.slice(1).map((node) => layout!.positions.get(node.id)!);
    expect(filePosition.y).toBe(0);
    expect(symbolPositions.every((position) => position.y > filePosition.y)).toBe(true);

    const uniqueRows = new Set(symbolPositions.map((position) => position.y));
    expect(uniqueRows.size).toBeGreaterThan(1);
    expect(layout!.width).toBeGreaterThan(NODE_WIDTH);
    expect(layout!.height).toBeGreaterThan(NODE_HEIGHT);
  });

  it("returns null for containers that do not represent exactly one file", () => {
    expect(createFileHierarchyLayout(
      ["function:a", "function:b"],
      [{ id: "function:a", type: "function" }, { id: "function:b", type: "function" }],
    )).toBeNull();

    expect(createFileHierarchyLayout(
      ["file:a", "file:b"],
      [{ id: "file:a", type: "file" }, { id: "file:b", type: "file" }],
    )).toBeNull();
  });

  it("returns null when the file has no defined symbols", () => {
    expect(createFileHierarchyLayout(
      ["file:a"],
      [{ id: "file:a", type: "file" }],
    )).toBeNull();
  });

  it("ignores child ids that are not present in the graph", () => {
    const layout = createFileHierarchyLayout(
      ["file:a", "function:a", "missing"],
      [
        { id: "file:a", type: "file" },
        { id: "function:a", type: "function" },
      ],
    );
    expect(layout?.positions.size).toBe(2);
  });
});
