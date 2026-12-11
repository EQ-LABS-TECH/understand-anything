import { describe, expect, it } from "vitest";
import { shouldRefitAfterSelectionCleared } from "./selection-viewport";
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
