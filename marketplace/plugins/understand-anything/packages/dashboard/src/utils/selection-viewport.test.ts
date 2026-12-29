import { describe, expect, it } from "vitest";
import { getSelectionFitNodeIds, shouldRefitAfterSelectionCleared } from "./selection-viewport";
import type { SelectionViewportState } from "./selection-viewport";

const state = (overrides: Partial<SelectionViewportState> = {}): SelectionViewportState => ({
  selectedNodeId: "file:src/index.ts",
  navigationLevel: "layer-detail",
  activeLayerId: "scripts",
  detailLevel: "file",
  showFunctionsInClassView: false,
  projectSymbolViewActive: false,
  layerFilterKey: "",
  nodeTypeFilterKey: "all",
  graphFilterKey: "",
  ...overrides,
});

describe("shouldRefitAfterSelectionCleared", () => {
  it("requests a global fit when selection is cleared in the same graph view", () => {
    expect(
      shouldRefitAfterSelectionCleared(
        state(),
        state({ selectedNodeId: null }),
      ),
    ).toBe(true);
  });

  it("does not request a fit when selection changes to another node", () => {
    expect(
      shouldRefitAfterSelectionCleared(
        state(),
        state({ selectedNodeId: "file:src/other.ts" }),
      ),
    ).toBe(false);
  });

  it("does not request a fit when the layer or navigation changes", () => {
    expect(
      shouldRefitAfterSelectionCleared(
        state(),
        state({ selectedNodeId: null, activeLayerId: "tests" }),
      ),
    ).toBe(false);
    expect(
      shouldRefitAfterSelectionCleared(
        state(),
        state({ selectedNodeId: null, navigationLevel: "overview" }),
      ),
    ).toBe(false);
  });

  it("does not request a fit when graph detail or filters change", () => {
    expect(
      shouldRefitAfterSelectionCleared(
        state(),
        state({ selectedNodeId: null, detailLevel: "class" }),
      ),
    ).toBe(false);
    expect(
      shouldRefitAfterSelectionCleared(
        state(),
        state({ selectedNodeId: null, layerFilterKey: "scripts" }),
      ),
    ).toBe(false);
    expect(
      shouldRefitAfterSelectionCleared(
        state(),
        state({ selectedNodeId: null, nodeTypeFilterKey: "code" }),
      ),
    ).toBe(false);
    for (const graphFilterKey of ["nodeTypes:function", "complexities:complex", "architectureCategories:code", "testContexts:unit"]) {
      expect(
        shouldRefitAfterSelectionCleared(
          state(),
          state({ selectedNodeId: null, graphFilterKey }),
        ),
      ).toBe(false);
    }
  });

  it("does not request a fit when there was no previous selection", () => {
    expect(
      shouldRefitAfterSelectionCleared(
        state({ selectedNodeId: null }),
        state({ selectedNodeId: null }),
      ),
    ).toBe(false);
  });
});

describe("getSelectionFitNodeIds", () => {
  const edges = [
    { source: "file:src/index.ts", target: "function:main" },
    { source: "class:App", target: "file:src/index.ts" },
    { source: "file:src/other.ts", target: "file:src/index.ts" },
    { source: "file:unrelated.ts", target: "function:other" },
  ];

  it("includes a selected file and all directly connected nodes", () => {
    expect(getSelectionFitNodeIds("file:src/index.ts", "file", edges)).toEqual([
      "file:src/index.ts",
      "function:main",
      "class:App",
      "file:src/other.ts",
    ]);
  });

  it("excludes connected nodes that are not currently visible", () => {
    expect(
      getSelectionFitNodeIds(
        "file:src/index.ts",
        "file",
        edges,
        new Set(["file:src/index.ts", "function:main"]),
      ),
    ).toEqual(["file:src/index.ts", "function:main"]);
  });

  it("keeps a file selection focused when it has no connections", () => {
    expect(getSelectionFitNodeIds("file:isolated.ts", "file", edges)).toEqual([
      "file:isolated.ts",
    ]);
  });

  it("keeps class and function selections focused on the selected node", () => {
    expect(getSelectionFitNodeIds("class:App", "class", edges)).toEqual(["class:App"]);
    expect(getSelectionFitNodeIds("function:main", "function", edges)).toEqual(["function:main"]);
  });

  it("returns no targets when there is no selection", () => {
    expect(getSelectionFitNodeIds(null, "file", edges)).toEqual([]);
  });
});
