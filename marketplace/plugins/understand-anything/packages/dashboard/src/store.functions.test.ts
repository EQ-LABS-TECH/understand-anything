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

const makeProjectGraph = (): KnowledgeGraph => ({
  project: { name: "Test", rootPath: "." },
  nodes: [
    { id: "file:alpha", type: "file", name: "alpha.ts" },
    { id: "class:alpha", type: "class", name: "Alpha", filePath: "alpha.ts" },
    { id: "function:alpha", type: "function", name: "run", filePath: "alpha.ts" },
    { id: "file:beta", type: "file", name: "beta.ts" },
    { id: "class:beta", type: "class", name: "Beta", filePath: "beta.ts" },
    { id: "function:beta", type: "function", name: "execute", filePath: "beta.ts" },
  ],
  edges: [
    { source: "file:alpha", target: "class:alpha", type: "contains" },
    { source: "class:alpha", target: "function:alpha", type: "contains" },
    { source: "file:beta", target: "class:beta", type: "contains" },
    { source: "class:beta", target: "function:beta", type: "contains" },
  ],
  layers: [
    { id: "layer:alpha", name: "Alpha", nodeIds: ["file:alpha"] },
    { id: "layer:beta", name: "Beta", nodeIds: ["file:beta"] },
  ],
}) as unknown as KnowledgeGraph;

describe("project and layer symbol view transitions", () => {
  beforeEach(() => {
    useDashboardStore.setState({
      graph: makeProjectGraph(),
      nodeIdToLayerId: new Map([["class:beta", "layer:beta"]]),
      persona: "experienced",
      navigationLevel: "overview",
      activeLayerId: null,
      detailLevel: "file",
      projectSymbolViewActive: false,
      showFunctionsInClassView: false,
      functionsReturnLayerOverviewId: null,
      selectedNodeId: null,
      focusNodeId: null,
      filters: { ...useDashboardStore.getState().filters, layerIds: new Set() },
      containerLayoutCache: new Map(),
      containerSizeMemory: new Map(),
      expandedContainers: new Set(),
      pendingFocusContainer: null,
    });
  });

  it("narrows ALL to global Files and keeps the Files toggle back to overview", () => {
    useDashboardStore.getState().setProjectAllViewActive(true, true);

    expect(useDashboardStore.getState()).toMatchObject({
      projectSymbolViewActive: true,
      projectAllViewActive: true,
      detailLevel: "file",
    });

    useDashboardStore.getState().setDetailLevel("file");

    expect(useDashboardStore.getState()).toMatchObject({
      navigationLevel: "overview",
      projectSymbolViewActive: true,
      projectAllViewActive: false,
      detailLevel: "file",
    });

    useDashboardStore.getState().setDetailLevel("file");

    expect(useDashboardStore.getState()).toMatchObject({
      navigationLevel: "overview",
      projectSymbolViewActive: false,
      projectAllViewActive: false,
      detailLevel: "file",
    });
  });

  it("toggles ALL back to the initial overview on the second click", () => {
    useDashboardStore.setState({
      selectedNodeId: "class:alpha",
      focusNodeId: "class:alpha",
      containerLayoutCache: new Map([["stale", { childPositions: new Map(), actualSize: { width: 10, height: 10 }, status: "success" }]]),
      containerSizeMemory: new Map([["stale", { width: 10, height: 10 }]]),
      expandedContainers: new Set(["stale"]),
      pendingFocusContainer: "stale",
    });

    useDashboardStore.getState().setProjectAllViewActive(true, true);
    expect(useDashboardStore.getState()).toMatchObject({
      projectSymbolViewActive: true,
      projectAllViewActive: true,
      detailLevel: "file",
    });

    useDashboardStore.getState().setProjectAllViewActive(false, true);
    const state = useDashboardStore.getState();
    expect(state).toMatchObject({
      navigationLevel: "overview",
      activeLayerId: null,
      projectSymbolViewActive: false,
      projectAllViewActive: false,
      detailLevel: "file",
      showFunctionsInClassView: false,
      functionsReturnLayerOverviewId: null,
      selectedNodeId: null,
      focusNodeId: null,
      pendingFocusContainer: null,
    });
    expect(state.containerLayoutCache.size).toBe(0);
    expect(state.containerSizeMemory.size).toBe(0);
    expect(state.expandedContainers.size).toBe(0);
  });

  it("preserves the initial layer overview until Files is explicitly selected", () => {
    expect(useDashboardStore.getState()).toMatchObject({ navigationLevel: "overview", projectSymbolViewActive: false });
    useDashboardStore.getState().setDetailLevel("file");
    expect(useDashboardStore.getState()).toMatchObject({ navigationLevel: "overview", projectSymbolViewActive: true, detailLevel: "file" });
    useDashboardStore.getState().setDetailLevel("file");
    expect(useDashboardStore.getState()).toMatchObject({ navigationLevel: "overview", projectSymbolViewActive: false, detailLevel: "file" });
  });

  it("toggles global Classes back to the initial overview on the second click", () => {
    useDashboardStore.setState({
      selectedNodeId: "class:alpha",
      focusNodeId: "class:alpha",
      containerLayoutCache: new Map([["stale", { childPositions: new Map(), actualSize: { width: 10, height: 10 }, status: "success" }]]),
      containerSizeMemory: new Map([["stale", { width: 10, height: 10 }]]),
      expandedContainers: new Set(["stale"]),
      pendingFocusContainer: "stale",
    });

    useDashboardStore.getState().setClassDetailView(true);
    expect(useDashboardStore.getState()).toMatchObject({ navigationLevel: "overview", activeLayerId: null, projectSymbolViewActive: true, detailLevel: "class", showFunctionsInClassView: false });

    useDashboardStore.getState().setClassDetailView(true);
    const state = useDashboardStore.getState();
    expect(state).toMatchObject({
      navigationLevel: "overview",
      activeLayerId: null,
      projectSymbolViewActive: false,
      detailLevel: "file",
      showFunctionsInClassView: false,
      functionsReturnLayerOverviewId: null,
      selectedNodeId: null,
      focusNodeId: null,
      pendingFocusContainer: null,
    });
    expect(state.containerLayoutCache.size).toBe(0);
    expect(state.containerSizeMemory.size).toBe(0);
    expect(state.expandedContainers.size).toBe(0);
  });

  it("toggles global Functions back to the initial overview on the second click", () => {
    useDashboardStore.setState({
      selectedNodeId: "function:alpha",
      focusNodeId: "function:alpha",
      containerLayoutCache: new Map([["stale", { childPositions: new Map(), actualSize: { width: 10, height: 10 }, status: "success" }]]),
      containerSizeMemory: new Map([["stale", { width: 10, height: 10 }]]),
      expandedContainers: new Set(["stale"]),
      pendingFocusContainer: "stale",
    });

    useDashboardStore.getState().toggleFunctionsView(true);
    expect(useDashboardStore.getState()).toMatchObject({ navigationLevel: "overview", activeLayerId: null, projectSymbolViewActive: true, detailLevel: "class", showFunctionsInClassView: true });

    useDashboardStore.getState().toggleFunctionsView(true);
    const state = useDashboardStore.getState();
    expect(state).toMatchObject({
      navigationLevel: "overview",
      activeLayerId: null,
      projectSymbolViewActive: false,
      detailLevel: "file",
      showFunctionsInClassView: false,
      functionsReturnLayerOverviewId: null,
      selectedNodeId: null,
      focusNodeId: null,
      pendingFocusContainer: null,
    });
    expect(state.containerLayoutCache.size).toBe(0);
    expect(state.containerSizeMemory.size).toBe(0);
    expect(state.expandedContainers.size).toBe(0);
  });

  it("returns from Functions to Classes without leaving the active layer", () => {
    useDashboardStore.getState().drillIntoLayer("layer:alpha");
    useDashboardStore.getState().setClassDetailView(true);
    useDashboardStore.getState().toggleFunctionsView(true);

    useDashboardStore.getState().setClassDetailView(true);

    const state = useDashboardStore.getState();
    expect(state).toMatchObject({
      navigationLevel: "layer-detail",
      activeLayerId: "layer:alpha",
      projectSymbolViewActive: false,
      detailLevel: "class",
      showFunctionsInClassView: false,
      functionsReturnLayerOverviewId: null,
      selectedNodeId: null,
      focusNodeId: null,
      pendingFocusContainer: null,
    });
    expect(state.containerLayoutCache.size).toBe(0);
    expect(state.containerSizeMemory.size).toBe(0);
    expect(state.expandedContainers.size).toBe(0);
  });

  it("returns from Functions to Classes in project-wide exploration", () => {
    useDashboardStore.getState().setDetailLevel("file");
    useDashboardStore.getState().setClassDetailView(true);
    useDashboardStore.getState().toggleFunctionsView(true);

    useDashboardStore.getState().setClassDetailView(true);

    expect(useDashboardStore.getState()).toMatchObject({
      navigationLevel: "overview",
      activeLayerId: null,
      projectSymbolViewActive: true,
      detailLevel: "class",
      showFunctionsInClassView: false,
    });
  });

  it("returns from a file layer detail to the initial overview when Files is clicked again", () => {
    useDashboardStore.setState({
      navigationLevel: "layer-detail",
      activeLayerId: "layer:alpha",
      detailLevel: "file",
      projectSymbolViewActive: false,
      selectedNodeId: "file:alpha",
      focusNodeId: "file:alpha",
      codeViewerOpen: true,
      codeViewerNodeId: "file:alpha",
      codeViewerExpanded: true,
      containerLayoutCache: new Map(),
      containerSizeMemory: new Map(),
      expandedContainers: new Set(["stale"]),
      pendingFocusContainer: "stale",
    });

    useDashboardStore.getState().setDetailLevel("file");

    const state = useDashboardStore.getState();
    expect(state).toMatchObject({
      navigationLevel: "overview",
      activeLayerId: null,
      detailLevel: "file",
      projectSymbolViewActive: false,
      showFunctionsInClassView: false,
      functionsReturnLayerOverviewId: null,
      selectedNodeId: null,
      focusNodeId: null,
      codeViewerOpen: false,
      codeViewerNodeId: null,
      codeViewerExpanded: false,
      pendingFocusContainer: null,
    });
    expect(state.filters.layerIds.size).toBe(0);
    expect(state.expandedContainers.size).toBe(0);
  });

  it("returns from project-wide Files to the initial overview through the Project breadcrumb", () => {
    useDashboardStore.getState().setDetailLevel("file");

    expect(useDashboardStore.getState().projectSymbolViewActive).toBe(true);

    useDashboardStore.getState().navigateToOverview();

    const state = useDashboardStore.getState();
    expect(state).toMatchObject({
      navigationLevel: "overview",
      activeLayerId: null,
      projectSymbolViewActive: false,
      detailLevel: "file",
    });
    expect(state.filters.layerIds.size).toBe(0);
  });

  it("keeps symbol exploration scoped to an active layer", () => {
    useDashboardStore.getState().drillIntoLayer("layer:alpha");
    useDashboardStore.getState().setClassDetailView(true);
    expect(useDashboardStore.getState()).toMatchObject({ navigationLevel: "layer-detail", activeLayerId: "layer:alpha", projectSymbolViewActive: false, detailLevel: "class" });
    useDashboardStore.getState().toggleFunctionsView(true);
    expect(useDashboardStore.getState()).toMatchObject({ navigationLevel: "layer-detail", activeLayerId: "layer:alpha", projectSymbolViewActive: false, showFunctionsInClassView: true });
  });

  it("keeps Classes and Functions unavailable in the non-technical persona", () => {
    useDashboardStore.setState({ persona: "non-technical" });
    useDashboardStore.getState().setClassDetailView(true);
    useDashboardStore.getState().toggleFunctionsView(true);
    expect(useDashboardStore.getState()).toMatchObject({ navigationLevel: "overview", projectSymbolViewActive: false, detailLevel: "file", showFunctionsInClassView: false });
  });

  it("leaves project-wide mode when drilling into a layer or navigating to a symbol", () => {
    useDashboardStore.getState().setDetailLevel("file");
    useDashboardStore.getState().drillIntoLayer("layer:alpha");
    expect(useDashboardStore.getState().projectSymbolViewActive).toBe(false);
    useDashboardStore.setState({ navigationLevel: "overview", activeLayerId: null, projectSymbolViewActive: true });
    useDashboardStore.getState().navigateToNodeInLayer("class:beta");
    expect(useDashboardStore.getState()).toMatchObject({ projectSymbolViewActive: false, navigationLevel: "layer-detail" });
  });
});


describe("persona transitions reset temporary projection state", () => {
  it.each([
    ["experienced", "non-technical"],
    ["non-technical", "experienced"],
  ] as const)("clears project and function projection flags when switching %s to %s", (from, to) => {
    useDashboardStore.setState({
      persona: from,
      navigationLevel: "overview",
      activeLayerId: null,
      detailLevel: "class",
      projectSymbolViewActive: true,
      projectAllViewActive: true,
      showFunctionsInClassView: true,
      functionsReturnLayerOverviewId: "layer:alpha",
      selectedNodeId: "function:alpha",
      focusNodeId: "function:alpha",
    });

    useDashboardStore.getState().setPersona(to);

    const state = useDashboardStore.getState();
    expect(state).toMatchObject({
      persona: to,
      projectSymbolViewActive: false,
      projectAllViewActive: false,
      showFunctionsInClassView: false,
      functionsReturnLayerOverviewId: null,
      selectedNodeId: null,
      focusNodeId: null,
    });
    expect(state.detailLevel).toBe(to === "non-technical" ? "file" : "function");
  });

  it.each([
    ["Files", "file", true, false, false],
    ["Classes", "class", true, false, false],
    ["FN", "class", true, false, true],
    ["All", "file", false, true, false],
  ] as const)(
    "returns to Overview and clears projection state from %s",
    (view, detailLevel, projectSymbolViewActive, projectAllViewActive, showFunctionsInClassView) => {
      useDashboardStore.setState({
        persona: "experienced",
        navigationLevel: "overview",
        activeLayerId: null,
        detailLevel,
        projectSymbolViewActive,
        projectAllViewActive,
        showFunctionsInClassView,
        functionsReturnLayerOverviewId: showFunctionsInClassView ? "layer:alpha" : null,
        selectedNodeId: "node:alpha",
        focusNodeId: "node:alpha",
      });

      useDashboardStore.getState().setPersona("non-technical");

      expect(useDashboardStore.getState()).toMatchObject({
        persona: "non-technical",
        navigationLevel: "overview",
        activeLayerId: null,
        detailLevel: "file",
        projectSymbolViewActive: false,
        projectAllViewActive: false,
        showFunctionsInClassView: false,
        functionsReturnLayerOverviewId: null,
        selectedNodeId: null,
        focusNodeId: null,
      });
      expect(view).not.toBe("");
    },
  );

  it("does not reset projection state when the selected persona is unchanged", () => {
    useDashboardStore.setState({
      persona: "experienced",
      projectSymbolViewActive: true,
      projectAllViewActive: false,
      functionsReturnLayerOverviewId: "layer:alpha",
    });

    useDashboardStore.getState().setPersona("experienced");

    expect(useDashboardStore.getState()).toMatchObject({
      projectSymbolViewActive: true,
      projectAllViewActive: false,
      functionsReturnLayerOverviewId: "layer:alpha",
    });
  });
});
