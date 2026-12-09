import { describe, expect, it } from "vitest";
import { SearchEngine } from "./search.js";
import type { GraphNode } from "./types.js";

function node(overrides: Partial<GraphNode> & Pick<GraphNode, "id" | "name">): GraphNode {
  const { id, name, ...rest } = overrides;
  return {
    id,
    name,
    type: "function",
    summary: "",
    tags: [],
    complexity: "simple",
    ...rest,
  };
}

describe("SearchEngine", () => {
  it("returns every exact duplicate name and preserves unique node ids", () => {
    const engine = new SearchEngine([
      node({ id: "b", name: "main", filePath: "src/z.ts" }),
      node({ id: "a", name: "main", filePath: "src/a.ts" }),
      node({ id: "c", name: "maintain", filePath: "src/c.ts" }),
    ]);

    expect(engine.searchExact("MAIN").map((result) => result.nodeId)).toEqual(["a", "b"]);
  });

  it("matches exact qualified names and ids but excludes partial names", () => {
    const engine = new SearchEngine([
      node({ id: "function:main", name: "main", qualifiedName: "App.main" }),
      node({ id: "function:mainly", name: "mainly" }),
    ]);

    expect(engine.searchExact("App.main").map((result) => result.nodeId)).toEqual(["function:main"]);
    expect(engine.searchExact("function:main").map((result) => result.nodeId)).toEqual(["function:main"]);
    expect(engine.searchExact("mai").map((result) => result.nodeId)).toEqual([]);
  });

  it("matches source file basenames with or without extensions", () => {
    const engine = new SearchEngine([
      node({
        id: "module:marketplace/plugins/understand-anything/skills/generate-ignore.mjs",
        name: "generateIgnore",
        type: "module",
        filePath: "marketplace/plugins/understand-anything/skills/generate-ignore.mjs",
      }),
      node({
        id: "function:marketplace/plugins/understand-anything/skills/generate-ignore.mjs:main",
        name: "main",
        type: "function",
        filePath: "marketplace/plugins/understand-anything/skills/generate-ignore.mjs",
      }),
    ]);

    const expected = [
      "function:marketplace/plugins/understand-anything/skills/generate-ignore.mjs:main",
      "module:marketplace/plugins/understand-anything/skills/generate-ignore.mjs",
    ];
    expect(engine.searchExact("generate-ignore").map((result) => result.nodeId)).toEqual(expected);
    expect(engine.searchExact("generate-ignore.mjs").map((result) => result.nodeId)).toEqual(expected);
    expect(engine.searchExact("generate-ignor").map((result) => result.nodeId)).toEqual([]);
  });
});
