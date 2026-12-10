import { beforeEach, describe, expect, it } from "vitest";
import type { KnowledgeGraph } from "@understand-anything/core/types";
import { useDashboardStore } from "./store";

const makeGraph = (layerId: string) => ({
  project: { name: "Test", rootPath: "." },
  nodes: [
    { id: `file:${layerId}`, type: "file", name: "index.ts" },
    { id: `class:${layerId}`, type: "class", name: "Runner" },
    { id: `function:${layerId}`, type: "function", name: "run" },
  ],
  edges: [
    { source: `file:${layerId}`, target: `class:${layerId}`, type: "contains" },
    { source: `class:${layerId}`, target: `function:${layerId}`, type: "contains" },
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

  it("activates and deactivates Class from a collapsed single-layer graph", () => {
    useDashboardStore.getState().setClassDetailView(true);

    expect(useDashboardStore.getState()).toMatchObject({
      navigationLevel: "layer-detail",
      activeLayerId: "layer:alpha",
      detailLevel: "class",
      showFunctionsInClassView: false,
      functionsReturnLayerOverviewId: "layer:alpha",
    });

    useDashboardStore.getState().setClassDetailView(true);
    const state = useDashboardStore.getState();
    expect(state).toMatchObject({
      navigationLevel: "overview",
      activeLayerId: null,
      detailLevel: "file",
      showFunctionsInClassView: false,
      functionsReturnLayerOverviewId: null,
    });
    expect([...state.filters.layerIds]).toEqual(["layer:alpha"]);
  });

  it("deactivates Class inside an opened layer without leaving that layer", () => {
    useDashboardStore.setState({
      navigationLevel: "layer-detail",
      activeLayerId: "layer:alpha",
      filters: { ...useDashboardStore.getState().filters, layerIds: new Set() },
    });

    useDashboardStore.getState().setClassDetailView(true);
    expect(useDashboardStore.getState()).toMatchObject({
      navigationLevel: "layer-detail",
      activeLayerId: "layer:alpha",
      detailLevel: "class",
      functionsReturnLayerOverviewId: null,
    });

    useDashboardStore.getState().setClassDetailView(true);
    expect(useDashboardStore.getState()).toMatchObject({
      navigationLevel: "layer-detail",
      activeLayerId: "layer:alpha",
      detailLevel: "file",
      showFunctionsInClassView: false,
      functionsReturnLayerOverviewId: null,
    });
  });

  it("does not expand class detail when multiple layers are selected", () => {
    useDashboardStore.setState({
      filters: {
        ...useDashboardStore.getState().filters,
        layerIds: new Set(["layer:alpha", "layer:beta"]),
      },
    });
    useDashboardStore.getState().setClassDetailView(true);
    expect(useDashboardStore.getState()).toMatchObject({
      navigationLevel: "overview",
      activeLayerId: null,
      detailLevel: "file",
      showFunctionsInClassView: false,
      functionsReturnLayerOverviewId: null,
    });
  });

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
