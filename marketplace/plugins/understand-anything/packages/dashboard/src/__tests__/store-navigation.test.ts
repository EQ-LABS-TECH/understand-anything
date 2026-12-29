import { beforeEach, describe, expect, it } from "vitest";
import type { GraphNode, KnowledgeGraph } from "@understand-anything/core/types";
import { useDashboardStore } from "../store";

function node(id: string, type: GraphNode["type"] = "file"): GraphNode {
  return {
    id,
    type,
    name: id,
    summary: "",
    tags: [],
    complexity: "simple",
  };
}

function graph(): KnowledgeGraph {
  return {
    version: "1.0.0",
    project: {
      name: "fixture",
      languages: [],
      frameworks: [],
      description: "",
      analyzedAt: "2026-07-03T00:00:00.000Z",
      gitCommitHash: "test",
    },
    nodes: [node("a1"), node("a2"), node("b1"), node("b2")],
    edges: [],
    layers: [
      { id: "layer:a", name: "A", description: "", nodeIds: ["a1", "a2"] },
      { id: "layer:b", name: "B", description: "", nodeIds: ["b1", "b2"] },
    ],
    tour: [],
  };
}

function seedContainerState(): void {
  useDashboardStore.getState().expandContainer("container:cluster-0");
  useDashboardStore.getState().setPendingFocusContainer("container:cluster-0");
  useDashboardStore.getState().setContainerLayout(
    "container:cluster-0",
    new Map([["a1", { x: 10, y: 20 }]]),
    { width: 200, height: 120 },
  );
}

function expectContainerStateCleared(): void {
  const state = useDashboardStore.getState();
  expect(state.containerLayoutCache.size).toBe(0);
  expect(state.containerSizeMemory.size).toBe(0);
  expect(state.expandedContainers.size).toBe(0);
  expect(state.pendingFocusContainer).toBeNull();
}

beforeEach(() => {
  useDashboardStore.setState(useDashboardStore.getInitialState(), true);
});

describe("project overview file-only controls", () => {
  it("allows the code category filter while keeping class and function detail controls disabled in Overview persona", () => {
    const store = useDashboardStore.getState();
    store.setPersona("non-technical");

    store.setDetailLevel("class");
    store.toggleShowFunctionsInClassView();
    store.toggleNodeTypeFilter("code");

    const state = useDashboardStore.getState();
    expect(state.navigationLevel).toBe("overview");
    expect(state.detailLevel).toBe("file");
    expect(state.showFunctionsInClassView).toBe(false);
    expect(state.nodeTypeFilters.code).toBe(true);
    expect(state.filters.architectureCategories.has("code")).toBe(true);
    expect(state.filters.nodeTypes.size).toBe(0);
  });

  it("classifies legacy graphs when they enter the dashboard store", () => {
    const fileNode: GraphNode = {
      ...node("file:deploy", "file"),
      name: "deploy.ts",
      filePath: "src/infrastructure/deploy.ts",
    };
    const functionNode: GraphNode = {
      ...node("function:deploy", "function"),
      name: "deployApplication",
      filePath: "src/infrastructure/deploy.ts",
    };
    const fixture: KnowledgeGraph = {
      ...graph(),
      nodes: [fileNode, functionNode],
      edges: [{
        source: fileNode.id,
        target: functionNode.id,
        type: "contains",
        direction: "forward",
        weight: 1,
      }],
      layers: [{
        id: "layer:infra",
        name: "Infrastructure",
        description: "",
        nodeIds: [fileNode.id],
      }],
    };

    useDashboardStore.getState().setGraph(fixture);

    const storedNodes = useDashboardStore.getState().graph!.nodes;
    expect(storedNodes.find((item) => item.id === fileNode.id)?.architectureCategory).toBe("infra");
    expect(storedNodes.find((item) => item.id === functionNode.id)?.architectureCategory).toBe("infra");
    expect(storedNodes.find((item) => item.id === functionNode.id)?.inheritedFromNodeId).toBe(fileNode.id);
  });

  it("resets class and function detail when returning to project root", () => {
    useDashboardStore.getState().setGraph(graph());
    useDashboardStore.getState().drillIntoLayer("layer:a");
    useDashboardStore.getState().setDetailLevel("class");
    useDashboardStore.getState().toggleShowFunctionsInClassView();

    useDashboardStore.getState().navigateToOverview();

    const state = useDashboardStore.getState();
    expect(state.navigationLevel).toBe("overview");
    expect(state.detailLevel).toBe("file");
    expect(state.showFunctionsInClassView).toBe(false);
  });

  it.each(["junior", "experienced"] as const)(
    "keeps class and function controls available at layer root in %s persona",
    (persona) => {
      useDashboardStore.getState().setPersona(persona);
      useDashboardStore.getState().setGraph(graph());
      useDashboardStore.getState().drillIntoLayer("layer:a");
      useDashboardStore.getState().setDetailLevel("class");
      useDashboardStore.getState().toggleShowFunctionsInClassView();

      const state = useDashboardStore.getState();
      expect(state.navigationLevel).toBe("layer-detail");
      expect(state.activeLayerId).toBe("layer:a");
      expect(state.selectedNodeId).toBeNull();
      expect(state.detailLevel).toBe("class");
      expect(state.showFunctionsInClassView).toBe(true);
    },
  );

  it.each(["junior", "experienced"] as const)(
    "preserves class and function detail when clearing node selection in %s persona",
    (persona) => {
      useDashboardStore.getState().setPersona(persona);
      useDashboardStore.getState().setGraph(graph());
      useDashboardStore.getState().drillIntoLayer("layer:a");
      useDashboardStore.getState().setDetailLevel("class");
      useDashboardStore.getState().toggleShowFunctionsInClassView();

      useDashboardStore.getState().selectNode("a1");
      useDashboardStore.getState().selectNode(null);

      const state = useDashboardStore.getState();
      expect(state.selectedNodeId).toBeNull();
      expect(state.detailLevel).toBe("class");
      expect(state.showFunctionsInClassView).toBe(true);
    },
  );
});

describe("global All projection state", () => {
  it("activates All only at the project root and clears it when entering a layer", () => {
    useDashboardStore.getState().setPersona("junior");
    useDashboardStore.getState().setGraph(graph());
    useDashboardStore.getState().setProjectAllViewActive(true, true);

    expect(useDashboardStore.getState().projectAllViewActive).toBe(true);
    expect(useDashboardStore.getState().projectSymbolViewActive).toBe(true);

    useDashboardStore.getState().drillIntoLayer("layer:a");
    expect(useDashboardStore.getState().projectAllViewActive).toBe(false);
  });

  it("does not activate All in Overview persona or when no compatible nodes exist", () => {
    useDashboardStore.getState().setGraph(graph());
    useDashboardStore.getState().setProjectAllViewActive(true, true);
    expect(useDashboardStore.getState().projectAllViewActive).toBe(false);

    useDashboardStore.getState().setPersona("junior");
    useDashboardStore.getState().setProjectAllViewActive(true, false);
    expect(useDashboardStore.getState().projectAllViewActive).toBe(false);
  });

  it("clears All when selecting the individual Files projection", () => {
    useDashboardStore.getState().setPersona("junior");
    useDashboardStore.getState().setGraph(graph());
    useDashboardStore.getState().setProjectAllViewActive(true, true);
    useDashboardStore.getState().setDetailLevel("file");

    expect(useDashboardStore.getState().projectAllViewActive).toBe(false);
    expect(useDashboardStore.getState().projectSymbolViewActive).toBe(true);
  });

  it.each(["all", "classes", "functions"] as const)(
    "resets the %s project-wide projection when returning to the initial overview",
    (projection) => {
      const store = useDashboardStore.getState();
      store.setPersona("junior");
      store.setGraph(graph());

      if (projection === "all") {
        store.setProjectAllViewActive(true, true);
      } else if (projection === "classes") {
        store.setClassDetailView(true);
      } else {
        store.toggleFunctionsView(true);
      }

      const activeProjection = useDashboardStore.getState();
      expect(activeProjection.projectSymbolViewActive).toBe(true);
      expect(activeProjection.projectAllViewActive).toBe(projection === "all");
      expect(activeProjection.showFunctionsInClassView).toBe(projection === "functions");

      useDashboardStore.getState().selectNode("a1");
      useDashboardStore.getState().setProjectAllViewActive(false, false);

      const state = useDashboardStore.getState();
      expect(state.navigationLevel).toBe("overview");
      expect(state.activeLayerId).toBeNull();
      expect(state.detailLevel).toBe("file");
      expect(state.projectAllViewActive).toBe(false);
      expect(state.projectSymbolViewActive).toBe(false);
      expect(state.showFunctionsInClassView).toBe(false);
      expect(state.selectedNodeId).toBeNull();
      expect(state.focusNodeId).toBeNull();
    },
  );
});

describe("store layer navigation container cache resets", () => {
  it("re-runs the current query when switching to exact search mode", () => {
    const fileNode: GraphNode = {
      ...node("file:generate-ignore.mjs", "file"),
      name: "generate-ignore.mjs",
      filePath: "skills/generate-ignore.mjs",
    };
    const fixture: KnowledgeGraph = {
      ...graph(),
      nodes: [fileNode],
      edges: [],
      layers: [{ id: "layer:skills", name: "Skills", description: "", nodeIds: [fileNode.id] }],
    };

    useDashboardStore.getState().setGraph(fixture);
    useDashboardStore.getState().setSearchQuery("generate-ignore");
    useDashboardStore.getState().setSearchMode("exact");

    const state = useDashboardStore.getState();
    expect(state.searchMode).toBe("exact");
    expect(state.searchResults.map((result) => result.nodeId)).toEqual([fileNode.id]);
  });


  it("resolves nested function search results to their containing layer and reveals function detail", () => {
    const fileNode = node("file:settings", "file");
    const classNode = node("class:Settings", "class");
    const functionNode = node("function:autoUpdateEnabled", "function");
    const fixture: KnowledgeGraph = {
      ...graph(),
      nodes: [fileNode, classNode, functionNode],
      edges: [
        { source: fileNode.id, target: classNode.id, type: "contains", direction: "forward", weight: 1 },
        { source: classNode.id, target: functionNode.id, type: "contains", direction: "forward", weight: 1 },
      ],
      layers: [
        { id: "layer:a", name: "A", description: "", nodeIds: [fileNode.id] },
      ],
    };

    useDashboardStore.getState().setGraph(fixture);
    useDashboardStore.getState().navigateToNodeInLayer(functionNode.id);

    const state = useDashboardStore.getState();
    expect(state.nodeIdToLayerId.get(functionNode.id)).toBe("layer:a");
    expect(state.activeLayerId).toBe("layer:a");
    expect(state.selectedNodeId).toBe(functionNode.id);
    expect(state.detailLevel).toBe("class");
    expect(state.showFunctionsInClassView).toBe(true);
  });

  it("invalidates child layouts when selecting another function in the same layer", () => {
    const fileNode: GraphNode = {
      ...node("file:entry", "file"),
      filePath: "src/entry.ts",
    };
    const firstFunction: GraphNode = {
      ...node("function:first", "function"),
      filePath: "src/entry.ts",
    };
    const secondFunction: GraphNode = {
      ...node("function:second", "function"),
      filePath: "src/entry.ts",
    };
    const fixture: KnowledgeGraph = {
      ...graph(),
      nodes: [fileNode, firstFunction, secondFunction],
      edges: [
        { source: fileNode.id, target: firstFunction.id, type: "contains", direction: "forward", weight: 1 },
        { source: fileNode.id, target: secondFunction.id, type: "contains", direction: "forward", weight: 1 },
      ],
      layers: [
        { id: "layer:entry", name: "Entry", description: "", nodeIds: [fileNode.id] },
      ],
    };

    useDashboardStore.getState().setGraph(fixture);
    useDashboardStore.getState().navigateToNodeInLayer(firstFunction.id);
    seedContainerState();

    useDashboardStore.getState().navigateToNodeInLayer(secondFunction.id);

    const state = useDashboardStore.getState();
    expect(state.selectedNodeId).toBe(secondFunction.id);
    expect(state.detailLevel).toBe("class");
    expect(state.showFunctionsInClassView).toBe(true);
    expect(state.containerLayoutCache.size).toBe(0);
    expect(state.containerSizeMemory.size).toBe(0);
    expect(state.expandedContainers.has("container:cluster-0")).toBe(true);
  });

  it("matches symbol and file paths across slash conventions when contains ancestry is missing", () => {
    const fileNode: GraphNode = {
      ...node("file:entry", "file"),
      filePath: "marketplace\\plugins\\understand-anything\\skills\\understand\\prepare-symbol-retry.mjs",
    };
    const functionNode: GraphNode = {
      ...node("function:main", "function"),
      filePath: "marketplace/plugins/understand-anything/skills/understand/prepare-symbol-retry.mjs",
      lineRange: [17, 24],
    };
    const fixture: KnowledgeGraph = {
      ...graph(),
      nodes: [fileNode, functionNode],
      edges: [],
      layers: [
        { id: "layer:understand", name: "Understand", description: "", nodeIds: [fileNode.id] },
      ],
    };

    useDashboardStore.getState().setGraph(fixture);
    useDashboardStore.getState().setSearchMode("exact");
    useDashboardStore.getState().setSearchQuery(functionNode.name);
    expect(useDashboardStore.getState().searchResults.map((result) => result.nodeId))
      .toContain(functionNode.id);
    useDashboardStore.getState().navigateToNodeInLayer(functionNode.id);

    const state = useDashboardStore.getState();
    expect(state.navigationLevel).toBe("layer-detail");
    expect(state.activeLayerId).toBe("layer:understand");
    expect(state.selectedNodeId).toBe(functionNode.id);
    expect(state.detailLevel).toBe("class");
    expect(state.showFunctionsInClassView).toBe(true);
  });

  it("resolves a symbol to its file layer when its contains ancestry is missing", () => {
    const fileNode: GraphNode = {
      ...node("file:entry", "file"),
      filePath: "src/entry.ts",
    };
    const functionNode: GraphNode = {
      ...node("function:main", "function"),
      filePath: "src/entry.ts",
      lineRange: [51, 58],
    };
    const fixture: KnowledgeGraph = {
      ...graph(),
      nodes: [fileNode, functionNode],
      // Deliberately no "contains" edge: filePath is the fallback.
      edges: [],
      layers: [
        { id: "layer:entry", name: "Entry", description: "", nodeIds: [fileNode.id] },
      ],
    };

    useDashboardStore.getState().setGraph(fixture);
    useDashboardStore.getState().navigateToNodeInLayer(functionNode.id);

    const state = useDashboardStore.getState();
    expect(state.activeLayerId).toBe("layer:entry");
    expect(state.selectedNodeId).toBe(functionNode.id);
    expect(state.detailLevel).toBe("class");
    expect(state.showFunctionsInClassView).toBe(true);
  });

  it("opens class results in class detail without enabling all functions", () => {
    const fileNode = node("file:settings", "file");
    const classNode = node("class:Settings", "class");
    const functionNode = node("function:autoUpdateEnabled", "function");
    const fixture: KnowledgeGraph = {
      ...graph(),
      nodes: [fileNode, classNode, functionNode],
      edges: [
        { source: fileNode.id, target: classNode.id, type: "contains", direction: "forward", weight: 1 },
        { source: classNode.id, target: functionNode.id, type: "contains", direction: "forward", weight: 1 },
      ],
      layers: [{ id: "layer:a", name: "A", description: "", nodeIds: [fileNode.id] }],
    };

    useDashboardStore.getState().setGraph(fixture);
    useDashboardStore.getState().navigateToNodeInLayer(functionNode.id);
    useDashboardStore.getState().navigateToNodeInLayer(classNode.id);

    const state = useDashboardStore.getState();
    expect(state.navigationLevel).toBe("layer-detail");
    expect(state.activeLayerId).toBe("layer:a");
    expect(state.selectedNodeId).toBe(classNode.id);
    expect(state.detailLevel).toBe("class");
    expect(state.showFunctionsInClassView).toBe(false);
  });

  it("returns file results to file-level detail after navigating from a function", () => {
    const fileNode = node("file:settings", "file");
    const classNode = node("class:Settings", "class");
    const functionNode = node("function:autoUpdateEnabled", "function");
    const fixture: KnowledgeGraph = {
      ...graph(),
      nodes: [fileNode, classNode, functionNode],
      edges: [
        { source: fileNode.id, target: classNode.id, type: "contains", direction: "forward", weight: 1 },
        { source: classNode.id, target: functionNode.id, type: "contains", direction: "forward", weight: 1 },
      ],
      layers: [{ id: "layer:a", name: "A", description: "", nodeIds: [fileNode.id] }],
    };

    useDashboardStore.getState().setGraph(fixture);
    useDashboardStore.getState().navigateToNodeInLayer(functionNode.id);
    useDashboardStore.getState().navigateToNodeInLayer(fileNode.id);

    const state = useDashboardStore.getState();
    expect(state.navigationLevel).toBe("layer-detail");
    expect(state.selectedNodeId).toBe(fileNode.id);
    expect(state.detailLevel).toBe("file");
    expect(state.showFunctionsInClassView).toBe(false);
  });

  it("routes component results to their containing layer without forcing code detail", () => {
    const fileNode = node("file:design", "file");
    const componentNode = node("component:Button", "component");
    const fixture: KnowledgeGraph = {
      ...graph(),
      nodes: [fileNode, componentNode],
      edges: [
        { source: fileNode.id, target: componentNode.id, type: "contains", direction: "forward", weight: 1 },
      ],
      layers: [{ id: "layer:design", name: "Design", description: "", nodeIds: [fileNode.id] }],
    };

    useDashboardStore.getState().setGraph(fixture);
    useDashboardStore.getState().navigateToNodeInLayer(componentNode.id);

    const state = useDashboardStore.getState();
    expect(state.navigationLevel).toBe("layer-detail");
    expect(state.activeLayerId).toBe("layer:design");
    expect(state.selectedNodeId).toBe(componentNode.id);
    expect(state.detailLevel).toBe("file");
    expect(state.showFunctionsInClassView).toBe(false);
  });

  it("clears active node filters when search navigation selects a filtered result", () => {
    const store = useDashboardStore.getState();
    store.setGraph(graph());
    store.setFilters({
      nodeTypes: new Set(["class"]),
      complexities: new Set(["complex"]),
      layerIds: new Set(["layer:b"]),
      architectureCategories: new Set(["code"]),
      testContexts: new Set(["unit"]),
    });
    useDashboardStore.setState({
      nodeTypeFilters: {
        code: true, config: true, docs: true, infra: true,
        data: true, domain: true, knowledge: true, unknown: true,
      },
    });

    useDashboardStore.getState().navigateToNodeInLayer("a1");

    const state = useDashboardStore.getState();
    expect(state.filters.nodeTypes.size).toBe(0);
    expect(state.filters.complexities.size).toBe(0);
    expect(state.filters.architectureCategories.size).toBe(0);
    expect(state.filters.testContexts.size).toBe(0);
    expect(state.filters.layerIds).toEqual(new Set(["layer:a"]));
    expect(Object.values(state.nodeTypeFilters).every((enabled) => !enabled)).toBe(true);
  });

  it("excludes unlayered nodes without a containing file from search destinations", () => {
    const visible = { ...node("file:visible"), name: "Visible File" };
    const orphan = { ...node("file:orphan"), name: "Unlayered Orphan" };
    const fixture: KnowledgeGraph = {
      ...graph(),
      nodes: [visible, orphan],
      layers: [{ id: "layer:visible", name: "Visible", description: "", nodeIds: [visible.id] }],
    };
    const store = useDashboardStore.getState();
    store.setGraph(fixture);
    store.setSearchMode("exact");
    store.setSearchQuery("Unlayered Orphan");
    expect(useDashboardStore.getState().searchResults).toEqual([]);
    store.setSearchQuery("Visible File");
    expect(useDashboardStore.getState().searchResults.map((result) => result.nodeId)).toEqual([visible.id]);
  });

  it.each(["class", "function"] as const)(
    "restores %s projection when navigating back from a file",
    (symbolType) => {
      const fileNode = node("file:source", "file");
      const symbolNode = node(symbolType + ":source", symbolType);
      const fixture: KnowledgeGraph = {
        ...graph(),
        nodes: [fileNode, symbolNode],
        edges: [{ source: fileNode.id, target: symbolNode.id, type: "contains", direction: "forward", weight: 1 }],
        layers: [{ id: "layer:source", name: "Source", description: "", nodeIds: [fileNode.id] }],
      };
      const store = useDashboardStore.getState();
      store.setGraph(fixture);
      store.navigateToNodeInLayer(symbolNode.id);
      store.navigateToNodeInLayer(fileNode.id);
      store.goBackNode();

      const state = useDashboardStore.getState();
      expect(state.selectedNodeId).toBe(symbolNode.id);
      expect(state.activeLayerId).toBe("layer:source");
      expect(state.detailLevel).toBe("class");
      expect(state.showFunctionsInClassView).toBe(symbolType === "function");
    },
  );

  it("restores the captured projection and filters instead of inferring them from node type", () => {
    const store = useDashboardStore.getState();
    store.setPersona("junior");
    store.setGraph(graph());
    store.navigateToNodeInLayer("a1");
    store.setDetailLevel("class");
    store.toggleShowFunctionsInClassView();
    store.setFilters({ edgeCategories: new Set(["behavioral"]) });
    store.navigateToNodeInLayer("a2");

    const navigated = useDashboardStore.getState();
    expect(navigated.detailLevel).toBe("file");
    expect(navigated.showFunctionsInClassView).toBe(false);

    useDashboardStore.getState().goBackNode();

    const restored = useDashboardStore.getState();
    expect(restored.selectedNodeId).toBe("a1");
    expect(restored.detailLevel).toBe("class");
    expect(restored.showFunctionsInClassView).toBe(true);
    expect(restored.filters.edgeCategories).toEqual(new Set(["behavioral"]));
  });

  it("restores function projection when navigating to a history index", () => {
    const fileNode = node("file:history", "file");
    const functionNode = node("function:history", "function");
    const fixture: KnowledgeGraph = {
      ...graph(),
      nodes: [fileNode, functionNode],
      edges: [{ source: fileNode.id, target: functionNode.id, type: "contains", direction: "forward", weight: 1 }],
      layers: [{ id: "layer:history", name: "History", description: "", nodeIds: [fileNode.id] }],
    };
    const store = useDashboardStore.getState();
    store.setGraph(fixture);
    store.navigateToNodeInLayer(functionNode.id);
    store.navigateToNodeInLayer(fileNode.id);
    store.navigateToHistoryIndex(0);

    expect(useDashboardStore.getState()).toMatchObject({
      selectedNodeId: functionNode.id,
      activeLayerId: "layer:history",
      detailLevel: "class",
      showFunctionsInClassView: true,
    });
  });

  it("records a domain once when opening its flow from the domain panel", () => {
    const store = useDashboardStore.getState();
    store.setGraph(graph());
    store.selectNode("a1");
    store.selectNode("domain:auth");
    store.navigateToDomain("domain:auth");
    store.navigateToDomain("domain:auth");
    store.selectNode("flow:login");

    const state = useDashboardStore.getState();
    expect(state.selectedNodeId).toBe("flow:login");
    expect(state.nodeHistory).toEqual(["a1"]);
    expect(state.nodeHistorySnapshots).toHaveLength(1);
  });

  it("restores the structural view context after returning from a domain", () => {
    const store = useDashboardStore.getState();
    store.setPersona("experienced");
    store.setGraph(graph());
    store.navigateToNodeInLayer("a1");
    store.setDetailLevel("class");
    store.toggleShowFunctionsInClassView();
    store.navigateToDomain("domain:auth");

    expect(useDashboardStore.getState().viewMode).toBe("domain");

    useDashboardStore.getState().goBackNode();

    const restored = useDashboardStore.getState();
    expect(restored.viewMode).toBe("structural");
    expect(restored.selectedNodeId).toBe("a1");
    expect(restored.activeLayerId).toBe("layer:a");
    expect(restored.detailLevel).toBe("class");
    expect(restored.showFunctionsInClassView).toBe(true);
  });

  it("preserves the selected node when focus mode is disabled", () => {
    const store = useDashboardStore.getState();
    store.setGraph(graph());
    store.selectNode("a1");
    store.setFocusNode("a1");
    store.setFocusNode(null);

    expect(useDashboardStore.getState().focusNodeId).toBeNull();
    expect(useDashboardStore.getState().selectedNodeId).toBe("a1");
  });

  it("includes the target layer when search navigation selects a filtered-out layer", () => {
    const fixture = graph();
    useDashboardStore.getState().setGraph(fixture);
    useDashboardStore.getState().setFilters({ layerIds: new Set(["layer:b"]) });

    useDashboardStore.getState().navigateToNodeInLayer("a1");

    const state = useDashboardStore.getState();
    expect(state.activeLayerId).toBe("layer:a");
    expect(state.filters.layerIds.has("layer:a")).toBe(true);
  });

  it("uses ESC history to restore the previous symbol before clearing the selection", () => {
    const fileNode = node("file:script", "file");
    const scriptNode = node("function:script", "function");
    const fixture: KnowledgeGraph = {
      ...graph(),
      nodes: [fileNode, scriptNode],
      edges: [{
        source: fileNode.id,
        target: scriptNode.id,
        type: "contains",
        direction: "forward",
        weight: 1,
      }],
      layers: [{
        id: "layer:scripts",
        name: "Scripts",
        description: "",
        nodeIds: [fileNode.id],
      }],
    };
    useDashboardStore.getState().setGraph(fixture);
    useDashboardStore.getState().drillIntoLayer("layer:scripts");

    // First click: script. Second click: its file.
    useDashboardStore.getState().selectNode(scriptNode.id);
    seedContainerState();
    useDashboardStore.getState().selectNode(fileNode.id);
    expectContainerStateCleared();
    expect(useDashboardStore.getState().nodeHistory).toEqual([scriptNode.id]);

    // First ESC restores the previous symbol and invalidates file-scope layout.
    seedContainerState();
    useDashboardStore.getState().goBackNode();

    const restoredSymbol = useDashboardStore.getState();
    expect(restoredSymbol.selectedNodeId).toBe(scriptNode.id);
    expect(restoredSymbol.nodeHistory).toEqual([]);
    expect(restoredSymbol.navigationLevel).toBe("layer-detail");
    expect(restoredSymbol.activeLayerId).toBe("layer:scripts");
    expectContainerStateCleared();

    // Second ESC clears the selection but stays in the current layer.
    useDashboardStore.getState().selectNode(null);
    const restoredLayer = useDashboardStore.getState();
    expect(restoredLayer.selectedNodeId).toBeNull();
    expect(restoredLayer.navigationLevel).toBe("layer-detail");
    expect(restoredLayer.activeLayerId).toBe("layer:scripts");
  });

  it("clears container state when navigateToNodeInLayer crosses layers", () => {
    useDashboardStore.getState().setGraph(graph());
    useDashboardStore.getState().navigateToNodeInLayer("a1");
    seedContainerState();

    useDashboardStore.getState().navigateToNodeInLayer("b1");

    expect(useDashboardStore.getState().activeLayerId).toBe("layer:b");
    expectContainerStateCleared();
  });

  it("preserves container state when navigateToNodeInLayer stays in the same layer", () => {
    useDashboardStore.getState().setGraph(graph());
    useDashboardStore.getState().navigateToNodeInLayer("a1");
    seedContainerState();

    useDashboardStore.getState().navigateToNodeInLayer("a2");

    const state = useDashboardStore.getState();
    expect(state.activeLayerId).toBe("layer:a");
    expect(state.containerLayoutCache.size).toBe(1);
    expect(state.containerSizeMemory.size).toBe(1);
    expect(state.expandedContainers.has("container:cluster-0")).toBe(true);
    expect(state.pendingFocusContainer).toBe("container:cluster-0");
  });

  it("clears container state when navigateToHistoryIndex crosses layers", () => {
    useDashboardStore.getState().setGraph(graph());
    useDashboardStore.getState().navigateToNodeInLayer("b1");
    useDashboardStore.getState().navigateToNodeInLayer("a1");
    seedContainerState();

    useDashboardStore.getState().navigateToHistoryIndex(0);

    expect(useDashboardStore.getState().activeLayerId).toBe("layer:b");
    expectContainerStateCleared();
  });

  it("clears container state when goBackNode crosses layers", () => {
    useDashboardStore.getState().setGraph(graph());
    useDashboardStore.getState().navigateToNodeInLayer("b1");
    useDashboardStore.getState().navigateToNodeInLayer("a1");
    seedContainerState();

    useDashboardStore.getState().goBackNode();

    expect(useDashboardStore.getState().activeLayerId).toBe("layer:b");
    expectContainerStateCleared();
  });
});

describe("Escape from layer detail projections", () => {
  it.each(["junior", "experienced"] as const)(
    "returns from Classes to the overview and clears projection state in %s persona",
    (persona) => {
      const store = useDashboardStore.getState();
      store.setPersona(persona);
      store.setGraph(graph());
      store.drillIntoLayer("layer:a");
      store.setClassDetailView(true);

      const classes = useDashboardStore.getState();
      expect(classes.navigationLevel).toBe("layer-detail");
      expect(classes.detailLevel).toBe("class");

      useDashboardStore.getState().navigateToOverview();

      const state = useDashboardStore.getState();
      expect(state.navigationLevel).toBe("overview");
      expect(state.activeLayerId).toBeNull();
      expect(state.detailLevel).toBe("file");
      expect(state.showFunctionsInClassView).toBe(false);
    },
  );

  it.each(["junior", "experienced"] as const)(
    "returns from Files to the overview after Classes in %s persona",
    (persona) => {
      const store = useDashboardStore.getState();
      store.setPersona(persona);
      store.setGraph(graph());
      store.drillIntoLayer("layer:a");
      store.setClassDetailView(true);
      store.setDetailLevel("file");

      useDashboardStore.getState().navigateToOverview();

      const state = useDashboardStore.getState();
      expect(state.navigationLevel).toBe("overview");
      expect(state.activeLayerId).toBeNull();
      expect(state.detailLevel).toBe("file");
      expect(state.showFunctionsInClassView).toBe(false);
    },
  );

  it.each(["junior", "experienced"] as const)(
    "returns from Files to the overview after FN in %s persona",
    (persona) => {
      const store = useDashboardStore.getState();
      store.setPersona(persona);
      store.setGraph(graph());
      store.drillIntoLayer("layer:a");
      store.setClassDetailView(true);
      store.toggleShowFunctionsInClassView();
      store.setDetailLevel("file");

      useDashboardStore.getState().navigateToOverview();

      const state = useDashboardStore.getState();
      expect(state.navigationLevel).toBe("overview");
      expect(state.activeLayerId).toBeNull();
      expect(state.detailLevel).toBe("file");
      expect(state.showFunctionsInClassView).toBe(false);
    },
  );

  it.each(["junior", "experienced"] as const)(
    "returns from FN to Classes without leaving the layer in %s persona",
    (persona) => {
      const store = useDashboardStore.getState();
      store.setPersona(persona);
      store.setGraph(graph());
      store.drillIntoLayer("layer:a");
      store.setClassDetailView(true);
      store.toggleShowFunctionsInClassView();

      const functionDetail = useDashboardStore.getState();
      expect(functionDetail.navigationLevel).toBe("layer-detail");
      expect(functionDetail.activeLayerId).toBe("layer:a");
      expect(functionDetail.detailLevel).toBe("class");
      expect(functionDetail.showFunctionsInClassView).toBe(true);

      useDashboardStore.getState().toggleShowFunctionsInClassView();

      const state = useDashboardStore.getState();
      expect(state.navigationLevel).toBe("layer-detail");
      expect(state.activeLayerId).toBe("layer:a");
      expect(state.detailLevel).toBe("class");
      expect(state.showFunctionsInClassView).toBe(false);
    },
  );
  it.each(["junior", "experienced"] as const)(
    "reverses FILES → FN → CLASSES one projection at a time in %s persona",
    (persona) => {
      const store = useDashboardStore.getState();
      store.setPersona(persona);
      store.setGraph(graph());
      store.drillIntoLayer("layer:a");
      store.toggleFunctionsView(true);
      expect(useDashboardStore.getState().showFunctionsInClassView).toBe(true);
      store.setClassDetailView(true);
      expect(useDashboardStore.getState().showFunctionsInClassView).toBe(false);
      expect(useDashboardStore.getState().projectionHistory).toHaveLength(2);
      useDashboardStore.getState().goBackProjection();
      expect(useDashboardStore.getState().showFunctionsInClassView).toBe(true);
      useDashboardStore.getState().goBackProjection();
      const state = useDashboardStore.getState();
      expect(state.navigationLevel).toBe("layer-detail");
      expect(state.activeLayerId).toBe("layer:a");
      expect(state.detailLevel).toBe("file");
      expect(state.showFunctionsInClassView).toBe(false);
      expect(state.projectionHistory).toHaveLength(0);
    },
  );

  it.each(["junior", "experienced"] as const)(
    "restores CLASSES after FILES in %s persona",
    (persona) => {
      const store = useDashboardStore.getState();
      store.setPersona(persona);
      store.setGraph(graph());
      store.drillIntoLayer("layer:a");
      store.setClassDetailView(true);
      store.setDetailLevel("file");
      useDashboardStore.getState().goBackProjection();
      const state = useDashboardStore.getState();
      expect(state.navigationLevel).toBe("layer-detail");
      expect(state.activeLayerId).toBe("layer:a");
      expect(state.detailLevel).toBe("class");
      expect(state.showFunctionsInClassView).toBe(false);
      expect(state.projectionHistory).toHaveLength(1);

      // A second ESC restores the original FILES projection.
      useDashboardStore.getState().goBackProjection();
      const files = useDashboardStore.getState();
      expect(files.detailLevel).toBe("file");
      expect(files.showFunctionsInClassView).toBe(false);
      expect(files.projectionHistory).toHaveLength(0);
    },
  );
});

describe("Stage 2 layout failure recovery", () => {
  it("stores a terminal error and clears it when collapsing the container for retry", () => {
    const store = useDashboardStore.getState();
    store.expandContainer("container:failed");
    store.setContainerLayoutFailure(
      "container:failed",
      { width: 240, height: 160 },
      "ELK rejected the layout",
    );

    const failed = useDashboardStore.getState().containerLayoutCache.get("container:failed");
    expect(failed?.status).toBe("error");
    expect(failed?.error).toBe("ELK rejected the layout");
    expect(failed?.childPositions.size).toBe(0);

    useDashboardStore.getState().collapseContainer("container:failed");
    expect(useDashboardStore.getState().containerLayoutCache.has("container:failed")).toBe(false);

    useDashboardStore.getState().expandContainer("container:failed");
    expect(useDashboardStore.getState().expandedContainers.has("container:failed")).toBe(true);
  });
});
