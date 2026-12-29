import { describe, expect, it } from "vitest";
import {
  buildExportNodeLayouts,
  calculateExportBounds,
  resolveAbsoluteNodePositions,
  selectExportInstance,
} from "./export-layout";

describe("selectExportInstance", () => {
  it("uses only the instance belonging to the active view", () => {
    const structural = { id: "structural" };
    const domain = { id: "domain" };
    expect(selectExportInstance("structural", structural, domain)).toBe(structural);
    expect(selectExportInstance("domain", structural, domain)).toBe(domain);
    expect(selectExportInstance("domain", structural, null)).toBeNull();
  });
});

describe("resolveAbsoluteNodePositions", () => {
  const nodes = [
    { id: "container", position: { x: 200, y: 150 } },
    { id: "child", parentId: "container", position: { x: 30, y: 40 } },
    { id: "nested", parentId: "child", position: { x: 10, y: 15 } },
  ];

  it("accumulates parent offsets when internal absolute coordinates are unavailable", () => {
    const positions = resolveAbsoluteNodePositions(
      nodes,
      new Map([["container", { x: 200, y: 150 }]]),
    );
    expect(positions.get("child")).toEqual({ x: 230, y: 190 });
    expect(positions.get("nested")).toEqual({ x: 240, y: 205 });
  });

  it("prefers React Flow absolute coordinates when available", () => {
    const positions = resolveAbsoluteNodePositions(
      nodes,
      new Map([
        ["container", { x: 200, y: 150 }],
        ["child", { x: 260, y: 270 }],
      ]),
    );
    expect(positions.get("nested")).toEqual({ x: 270, y: 285 });
  });
});

describe("buildExportNodeLayouts and calculateExportBounds", () => {
  it("uses absolute child positions consistently for node geometry and export bounds", () => {
    const nodes = [
      { id: "container", position: { x: 200, y: 150 }, width: 100, height: 80 },
      { id: "child", parentId: "container", position: { x: 30, y: 40 }, width: 120, height: 60 },
      { id: "nested", parentId: "child", position: { x: 10, y: 15 }, width: 80, height: 40 },
    ];
    const layouts = buildExportNodeLayouts(
      nodes,
      new Map([["container", { x: 200, y: 150 }]]),
      new Map(),
    );
    const bounds = calculateExportBounds(layouts, 40);

    expect(layouts.map((layout) => layout.position)).toEqual([
      { x: 200, y: 150 },
      { x: 230, y: 190 },
      { x: 240, y: 205 },
    ]);
    expect(bounds).toMatchObject({
      minX: 200,
      minY: 150,
      maxX: 350,
      maxY: 250,
      width: 230,
      height: 180,
      offsetX: -160,
      offsetY: -110,
    });
  });
});
