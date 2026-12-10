import { beforeEach, describe, expect, it } from "vitest";
import type { KnowledgeGraph } from "@understand-anything/core/types";
import { useDashboardStore } from "./store";

const makeGraph = (layerId: string) => ({
  project: { name: "Test", rootPath: "." },
  nodes: [
    { id: `file:${layerId}`, type: "file", name: "index.ts" },
    { id: `function:${layerId}`, type: "function", name: "run" },
  ],
  edges: [
    { source: `file:${layerId}`, target: `function:${layerId}`, type: "contains" },
  ],
  layers: [{ id: layerId, name: layerId, nodeIds: [`file:${layerId}`] }],
}) as unknown as KnowledgeGraph;

describe("FN toggle from a collapsed layer overview", () => {
  beforeEach(() => {
    useDashboardStore.setState({
      graph: makeGraph("layer:alpha"),
      persona: "experienced",
      navigationLevel: "overview",
      activeLayerId: null,
      detailLevel: "file",
      showFunctionsInClassView: false,
      functionsReturnLayerOverviewId: null,
      selectedNodeId: null,
      focusNodeId: null,
      filters: { ...useDashboardStore.getState().filters, layerIds: new Set(["layer:alpha"]) },
      containerLayoutCache: new Map(),
      containerSizeMemory: new Map(),
      expandedContainers: new Set(),
      pendingFocusContainer: null,
    });
  });

  it.each(["layer:alpha", "layer:any-other-layer"])(
    "expands %s for FN and restores the same single-layer overview when disabled",
    (layerId) => {
      useDashboardStore.setState({
        graph: makeGraph(layerId),
        filters: { ...useDashboardStore.getState().filters, layerIds: new Set([layerId]) },
      });

      useDashboardStore.getState().toggleFunctionsView(false);
      expect(useDashboardStore.getState()).toMatchObject({
        navigationLevel: "layer-detail",
        activeLayerId: layerId,
        detailLevel: "class",
        showFunctionsInClassView: true,
        functionsReturnLayerOverviewId: layerId,
      });

      useDashboardStore.getState().toggleFunctionsView(false);
      const state = useDashboardStore.getState();
      expect(state).toMatchObject({
        navigationLevel: "overview",
        activeLayerId: null,
        detailLevel: "file",
        showFunctionsInClassView: false,
        functionsReturnLayerOverviewId: null,
      });
      expect([...state.filters.layerIds]).toEqual([layerId]);
    },
  );

  it("does not expand an overview with multiple selected layers", () => {
    useDashboardStore.setState({
      filters: { ...useDashboardStore.getState().filters, layerIds: new Set(["layer:alpha", "layer:beta"]) },
    });
    const before = useDashboardStore.getState();
    useDashboardStore.getState().toggleFunctionsView(true);
    expect(useDashboardStore.getState()).toMatchObject({
      navigationLevel: "overview",
      activeLayerId: null,
      detailLevel: "file",
      showFunctionsInClassView: false,
      functionsReturnLayerOverviewId: null,
    });
    expect(useDashboardStore.getState().filters.layerIds).toEqual(before.filters.layerIds);
  });
});
