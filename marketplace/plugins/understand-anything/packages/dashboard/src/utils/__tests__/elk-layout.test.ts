import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { applyElkLayout, getMissingElkPositionIds, repairElkInput, type ElkInput } from "../elk-layout";

describe("getMissingElkPositionIds", () => {
  it("requires finite coordinates for every requested child", () => {
    const positioned: ElkInput = {
      id: "root",
      children: [
        { id: "a", x: 0, y: 0 },
        { id: "b", x: 10 },
        { id: "c", x: Number.NaN, y: 20 },
      ],
      edges: [],
    };
    expect(getMissingElkPositionIds(["a", "b", "c", "d"], positioned)).toEqual(["b", "c", "d"]);
  });
});

describe("repairElkInput", () => {
  it("ensures node dimensions when missing", () => {
    const input: ElkInput = {
      id: "root",
      children: [{ id: "a" }, { id: "b", width: 100, height: 50 }] as ElkInput["children"],
      edges: [],
    };
    const { input: out, issues } = repairElkInput(input);
    expect(out.children![0].width).toBeGreaterThan(0);
    expect(out.children![0].height).toBeGreaterThan(0);
    expect(out.children![1]).toEqual({ id: "b", width: 100, height: 50 });
    expect(issues.some((i) => i.level === "auto-corrected" && /dimensions/.test(i.message))).toBe(true);
  });

  it("dedupes duplicate child ids and reports auto-corrected", () => {
    const input: ElkInput = {
      id: "root",
      children: [
        { id: "a", width: 1, height: 1 },
        { id: "a", width: 1, height: 1 },
      ],
      edges: [],
    };
    const { input: out, issues } = repairElkInput(input);
    expect(out.children).toHaveLength(1);
    expect(issues.some((i) => i.level === "auto-corrected" && /duplicate/.test(i.message))).toBe(true);
  });

  it("drops orphan edges referencing nonexistent nodes", () => {
    const input: ElkInput = {
      id: "root",
      children: [{ id: "a", width: 1, height: 1 }],
      edges: [
        { id: "e1", sources: ["a"], targets: ["ghost"] },
      ],
    };
    const { input: out, issues } = repairElkInput(input);
    expect(out.edges).toHaveLength(0);
    expect(issues.some((i) => i.level === "dropped" && /edge/.test(i.message))).toBe(true);
  });

  it("drops children referencing nonexistent parents", () => {
    const input: ElkInput = {
      id: "root",
      children: [
        {
          id: "p",
          width: 100,
          height: 100,
          children: [{ id: "c1", width: 1, height: 1 }],
        },
        { id: "orphan", width: 1, height: 1, parentId: "ghost" } as ElkInput["children"][0] & { parentId: string },
      ],
      edges: [],
    };
    const { input: out, issues } = repairElkInput(input);
    expect(out.children!.find((c) => c.id === "orphan")).toBeUndefined();
    expect(issues.some((i) => i.level === "dropped" && /parent/.test(i.message))).toBe(true);
  });

  it("drops nested orphan children and descendants that reference removed parents", () => {
    const input: ElkInput = {
      id: "root",
      children: [
        {
          id: "parent",
          width: 100,
          height: 100,
          children: [
            {
              id: "orphan",
              width: 20,
              height: 20,
              parentId: "ghost",
              children: [
                { id: "dependent", width: 10, height: 10, parentId: "orphan" },
                { id: "implicit-descendant", width: 10, height: 10 },
              ],
            },
            { id: "valid", width: 20, height: 20, parentId: "parent" },
          ],
        },
      ],
      edges: [
        { id: "to-orphan", sources: ["parent"], targets: ["orphan"] },
        { id: "valid-edge", sources: ["parent"], targets: ["valid"] },
      ],
    };

    const { input: out, issues } = repairElkInput(input);
    const repairedParent = out.children.find((child) => child.id === "parent");

    expect(repairedParent?.children?.map((child) => child.id)).toEqual(["valid"]);
    expect(out.edges.map((edge) => edge.id)).toEqual(["valid-edge"]);
    expect(
      issues.some(
        (issue) =>
          issue.level === "dropped" &&
          issue.category === "elk-orphan-parent" &&
          /3 child/.test(issue.message),
      ),
    ).toBe(true);
  });

  it("drops children with an explicitly empty parent reference and their dependents", () => {
    const input: ElkInput = {
      id: "root",
      children: [
        {
          id: "parent",
          width: 100,
          height: 100,
          children: [
            {
              id: "empty-parent",
              width: 20,
              height: 20,
              parentId: "",
              children: [
                { id: "dependent", width: 10, height: 10, parentId: "empty-parent" },
              ],
            },
            { id: "valid", width: 20, height: 20, parentId: "parent" },
          ],
        },
      ],
      edges: [],
    };

    const { input: out, issues } = repairElkInput(input);
    const repairedParent = out.children.find((child) => child.id === "parent");

    expect(repairedParent?.children?.map((child) => child.id)).toEqual(["valid"]);
    expect(
      issues.some(
        (issue) =>
          issue.level === "dropped" &&
          issue.category === "elk-orphan-parent" &&
          /2 child/.test(issue.message),
      ),
    ).toBe(true);
  });

  it("keeps nested children whose parent reference exists", () => {
    const input: ElkInput = {
      id: "root",
      children: [
        {
          id: "parent",
          width: 100,
          height: 100,
          children: [{ id: "child", width: 20, height: 20, parentId: "parent" }],
        },
      ],
      edges: [],
    };

    const { input: out, issues } = repairElkInput(input);
    expect(out.children[0].children?.map((child) => child.id)).toEqual(["child"]);
    expect(issues.some((issue) => issue.category === "elk-orphan-parent")).toBe(false);
  });

  it("strict mode throws on any issue", () => {
    const input: ElkInput = {
      id: "root",
      children: [{ id: "a" }] as ElkInput["children"],
      edges: [],
    };
    expect(() => repairElkInput(input, { strict: true })).toThrow(/dimensions/);
  });
});

describe("applyElkLayout", () => {
  const originalDebug = console.debug;

  beforeEach(() => {
    vi.spyOn(console, "debug").mockImplementation((...args) => {
      if (args[0] !== "[layout-metric]") {
        originalDebug(...args);
      }
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });
  it("lays out a small graph and returns positions", async () => {
    const result = await applyElkLayout({
      id: "root",
      children: [
        { id: "a", width: 100, height: 50 },
        { id: "b", width: 100, height: 50 },
      ],
      edges: [{ id: "e1", sources: ["a"], targets: ["b"] }],
      layoutOptions: { algorithm: "layered", "elk.direction": "DOWN" },
    });
    expect(result.issues).toEqual([]);
    expect(result.positioned.children).toHaveLength(2);
    for (const c of result.positioned.children) {
      expect(typeof c.x).toBe("number");
      expect(typeof c.y).toBe("number");
    }
  });

  it("returns fatal issue when ELK rejects (without throwing in non-strict)", async () => {
    // Force ELK rejection by giving an invalid algorithm
    const result = await applyElkLayout(
      {
        id: "root",
        children: [{ id: "a", width: 1, height: 1 }],
        edges: [],
        layoutOptions: { algorithm: "this-algorithm-does-not-exist" },
      },
      { strict: false },
    );
    expect(result.issues.some((i) => i.level === "fatal")).toBe(true);
  });
});
