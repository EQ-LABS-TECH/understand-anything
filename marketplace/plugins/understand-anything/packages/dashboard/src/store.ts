import { create } from "zustand";
import { SearchEngine } from "@understand-anything/core/search";
import type { SearchResult } from "@understand-anything/core/search";
import { normalizeGraph } from "@understand-anything/core/schema";
import type { GraphIssue } from "@understand-anything/core/schema";
import type {
  GraphNode,
  KnowledgeGraph,
  TourStep,
  ArchitectureCategory,
  TestContext,
} from "@understand-anything/core/types";
import type { ReactFlowInstance } from "@xyflow/react";

export type Persona = "non-technical" | "junior" | "experienced";
export type NavigationLevel = "overview" | "layer-detail";

const NODE_TYPE_VALUES = [
  "file", "function", "class", "module", "concept", "config", "document",
  "service", "table", "endpoint", "pipeline", "schema", "resource", "domain",
  "flow", "step", "article", "entity", "topic", "claim", "source", "page",
  "screen", "component", "componentSet", "instance", "token",
] as const;
export type NodeType = (typeof NODE_TYPE_VALUES)[number];
export const ALL_NODE_TYPES: NodeType[] = [...NODE_TYPE_VALUES];

const COMPLEXITY_VALUES = ["simple", "moderate", "complex"] as const;
export type Complexity = (typeof COMPLEXITY_VALUES)[number];
export const ALL_COMPLEXITIES: Complexity[] = [...COMPLEXITY_VALUES];

const EDGE_CATEGORY_VALUES = [
  "structural", "behavioral", "data-flow", "dependencies", "semantic",
  "infrastructure", "domain", "knowledge", "design",
] as const;
export type EdgeCategory = (typeof EDGE_CATEGORY_VALUES)[number];
export const ALL_EDGE_CATEGORIES: EdgeCategory[] = [...EDGE_CATEGORY_VALUES];

export type ViewMode = "structural" | "domain" | "knowledge";
export type DetailLevel = "file" | "class";

interface ProjectionSnapshot {
  detailLevel: DetailLevel;
  showFunctionsInClassView: boolean;
  selectedNodeId: string | null;
  focusNodeId: string | null;
}

interface NodeNavigationSnapshot {
  viewMode: ViewMode;
  activeDomainId: string | null;
  navigationLevel: NavigationLevel;
  activeLayerId: string | null;
  detailLevel: DetailLevel;
  showFunctionsInClassView: boolean;
  projectSymbolViewActive: boolean;
  projectAllViewActive: boolean;
  focusNodeId: string | null;
  filters: FilterState;
  nodeTypeFilters: Record<NodeCategory, boolean>;
}

function captureProjection(state: DashboardStore): ProjectionSnapshot {
  return {
    detailLevel: state.detailLevel,
    showFunctionsInClassView: state.showFunctionsInClassView,
    selectedNodeId: state.selectedNodeId,
    focusNodeId: state.focusNodeId,
  };
}

function captureNodeNavigationSnapshot(state: DashboardStore): NodeNavigationSnapshot {
  return {
    viewMode: state.viewMode,
    activeDomainId: state.activeDomainId,
    navigationLevel: state.navigationLevel,
    activeLayerId: state.activeLayerId,
    detailLevel: state.detailLevel,
    showFunctionsInClassView: state.showFunctionsInClassView,
    projectSymbolViewActive: state.projectSymbolViewActive,
    projectAllViewActive: state.projectAllViewActive,
    focusNodeId: state.focusNodeId,
    filters: {
      nodeTypes: new Set(state.filters.nodeTypes),
      complexities: new Set(state.filters.complexities),
      layerIds: new Set(state.filters.layerIds),
      edgeCategories: new Set(state.filters.edgeCategories),
      architectureCategories: new Set(state.filters.architectureCategories),
      testContexts: new Set(state.filters.testContexts),
    },
    nodeTypeFilters: { ...state.nodeTypeFilters },
  };
}

export interface FilterState {
  nodeTypes: Set<NodeType>;
  complexities: Set<Complexity>;
  layerIds: Set<string>;
  edgeCategories: Set<EdgeCategory>;
  architectureCategories: Set<ArchitectureCategory>;
  testContexts: Set<TestContext>;
}

export const EDGE_CATEGORY_MAP: Record<EdgeCategory, string[]> = {
  structural: ["imports", "exports", "contains", "inherits", "implements"],
  behavioral: ["calls", "subscribes", "publishes", "middleware"],
  "data-flow": ["reads_from", "writes_to", "transforms", "validates"],
  dependencies: ["depends_on", "tested_by", "configures"],
  semantic: ["related", "similar_to"],
  infrastructure: ["deploys", "serves", "provisions", "triggers", "migrates", "documents", "routes", "defines_schema"],
  domain: ["contains_flow", "flow_step", "cross_domain"],
  knowledge: ["cites", "contradicts", "builds_on", "exemplifies", "categorized_under", "authored_by"],
  design: ["instance_of", "variant_of", "uses_token"],
};

export const DOMAIN_EDGE_TYPES = EDGE_CATEGORY_MAP.domain;

// Empty selections represent the neutral "Any" state for each dimension.
const DEFAULT_FILTERS: FilterState = {
  nodeTypes: new Set<NodeType>(),
  complexities: new Set<Complexity>(),
  layerIds: new Set<string>(),
  edgeCategories: new Set<EdgeCategory>(),
  architectureCategories: new Set<ArchitectureCategory>(),
  testContexts: new Set<TestContext>(),
};

/** Stable architectural taxonomy shared by all analyzed repositories. */
export type NodeCategory = ArchitectureCategory;
export const ALL_ARCHITECTURE_CATEGORIES: NodeCategory[] = [
  "code", "config", "docs", "infra", "data", "domain", "knowledge",
];
/** Includes the unclassified state for filters; it is not a taxonomy category. */
export const ALL_CLASSIFICATION_FILTER_VALUES: NodeCategory[] = [
  ...ALL_ARCHITECTURE_CATEGORIES, "unknown",
];
export const ALL_TEST_CONTEXTS: TestContext[] = ["unit", "integration", "e2e", "other", "unknown"];

/**
 * Build the (id → node) and (id → layerId) lookup maps that the rest of
 * the dashboard reads via store selectors. Centralised so `setGraph` and
 * any future graph-replacement path stay in sync.
 *
 * Two layer indexes, intentionally distinct:
 *
 * - `nodeIdToLayerId` preserves the prior `findNodeLayer` "first matching
 *   layer wins" semantics — if a node id appears in multiple layers
 *   (rare but legal in the schema), the first occurrence in `graph.layers`
 *   order is the one we map to. Drives navigation (drillIntoLayer, tour
 *   step → layer, sidebar history) where a single canonical layer is the
 *   right answer.
 *
 * - `nodeIdToLayerIds` records *every* layer a node belongs to. Drives
 *   membership queries (filterNodes) where the prior `Layer[] +
 *   layer.nodeIds.includes` shape was any-layer-wins — a node in L1 and
 *   L2 with only L2 selected must still pass. Collapsing to first-wins
 *   for filtering would be a silent regression.
 */
function buildGraphIndexes(graph: KnowledgeGraph): {
  nodesById: Map<string, GraphNode>;
  nodeIdToLayerId: Map<string, string>;
  nodeIdToLayerIds: Map<string, Set<string>>;
} {
  const nodesById = new Map<string, GraphNode>();
  for (const node of graph.nodes) nodesById.set(node.id, node);
  const nodeIdToLayerId = new Map<string, string>();
  const nodeIdToLayerIds = new Map<string, Set<string>>();
  for (const layer of graph.layers) {
    for (const nid of layer.nodeIds) {
      if (!nodeIdToLayerId.has(nid)) nodeIdToLayerId.set(nid, layer.id);
      let set = nodeIdToLayerIds.get(nid);
      if (!set) {
        set = new Set<string>();
        nodeIdToLayerIds.set(nid, set);
      }
      set.add(layer.id);
    }
  }

  // Searchable code symbols are descendants of layer file roots, not
  // necessarily direct layer members. Inherit their navigation layer through
  // real containment edges without changing direct layer-membership indexes.
  const childrenByParent = new Map<string, string[]>();
  for (const edge of graph.edges) {
    if (edge.type !== "contains") continue;
    const children = childrenByParent.get(edge.source) ?? [];
    children.push(edge.target);
    childrenByParent.set(edge.source, children);
  }
  for (const layer of graph.layers) {
    const queue = [...layer.nodeIds];
    const visited = new Set(queue);
    for (let index = 0; index < queue.length; index++) {
      const parentId = queue[index];
      for (const childId of childrenByParent.get(parentId) ?? []) {
        const existingLayerId = nodeIdToLayerId.get(childId);
        if (!existingLayerId) nodeIdToLayerId.set(childId, layer.id);
        if ((existingLayerId ?? layer.id) !== layer.id || visited.has(childId)) continue;
        visited.add(childId);
        queue.push(childId);
      }
    }
  }

  return { nodesById, nodeIdToLayerId, nodeIdToLayerIds };
}

function normalizeGraphFilePath(filePath: string): string {
  return filePath.replace(/\\/g, "/").replace(/^\.\//, "");
}

function resolveNodeLayerId(
  graph: KnowledgeGraph,
  nodeId: string,
  nodesById: ReadonlyMap<string, GraphNode>,
  nodeIdToLayerId: ReadonlyMap<string, string>,
): string | null {
  const directLayerId = nodeIdToLayerId.get(nodeId);
  if (directLayerId) return directLayerId;

  const targetNode = nodesById.get(nodeId);
  const targetFilePath = targetNode?.filePath
    ? normalizeGraphFilePath(targetNode.filePath)
    : null;
  const fileNode = targetFilePath
    ? graph.nodes.find((node) =>
        node.type === "file"
        && node.filePath
        && normalizeGraphFilePath(node.filePath) === targetFilePath)
    : undefined;

  const parentsByChild = new Map<string, string[]>();
  for (const edge of graph.edges) {
    if (edge.type !== "contains") continue;
    const parents = parentsByChild.get(edge.target) ?? [];
    parents.push(edge.source);
    parentsByChild.set(edge.target, parents);
  }
  const queue = [nodeId];
  const visited = new Set(queue);
  for (let index = 0; index < queue.length; index++) {
    for (const parentId of parentsByChild.get(queue[index]) ?? []) {
      const parentLayerId = nodeIdToLayerId.get(parentId);
      if (parentLayerId) return parentLayerId;
      if (!visited.has(parentId)) {
        visited.add(parentId);
        queue.push(parentId);
      }
    }
  }

  return (fileNode ? nodeIdToLayerId.get(fileNode.id) : undefined) ?? null;
}

function getNodeProjection(node: GraphNode | undefined): {
  detailLevel: DetailLevel;
  showFunctionsInClassView: boolean;
} {
  return {
    detailLevel: node?.type === "function" || node?.type === "class" ? "class" : "file",
    showFunctionsInClassView: node?.type === "function",
  };
}

function getNavigableSearchNodes(
  graph: KnowledgeGraph,
  nodeIdToLayerId: ReadonlyMap<string, string>,
): GraphNode[] {
  const layeredFilePaths = new Set(
    graph.nodes
      .filter((node) => node.type === "file" && node.filePath && nodeIdToLayerId.has(node.id))
      .map((node) => normalizeGraphFilePath(node.filePath!)),
  );
  return graph.nodes.filter((node) =>
    nodeIdToLayerId.has(node.id)
    || Boolean(node.filePath && layeredFilePaths.has(normalizeGraphFilePath(node.filePath))),
  );
}

function createNodeNavigationFilters(filters: FilterState, layerId: string | null): FilterState {
  return {
    ...filters,
    nodeTypes: new Set<NodeType>(),
    complexities: new Set<Complexity>(),
    architectureCategories: new Set<ArchitectureCategory>(),
    testContexts: new Set<TestContext>(),
    layerIds: new Set(layerId ? [layerId] : []),
  };
}

/** Maximum number of entries in the sidebar navigation history. */
const MAX_HISTORY = 50;

interface DashboardStore {
  graph: KnowledgeGraph | null;
  /** id → node lookup, rebuilt by setGraph. Empty before any graph loads. */
  nodesById: Map<string, GraphNode>;
  /** id → layer id (first-matching-layer wins), rebuilt by setGraph. Empty before any graph loads. */
  nodeIdToLayerId: Map<string, string>;
  /** id → set of every layer the node belongs to, rebuilt by setGraph. Empty before any graph loads. */
  nodeIdToLayerIds: Map<string, Set<string>>;
  selectedNodeId: string | null;
  searchQuery: string;
  searchResults: SearchResult[];
  searchEngine: SearchEngine | null;
  searchMode: "exact" | "fuzzy" | "semantic";
  setSearchMode: (mode: "exact" | "fuzzy" | "semantic") => void;

  // Lens navigation
  navigationLevel: NavigationLevel;
  activeLayerId: string | null;

  codeViewerOpen: boolean;
  codeViewerNodeId: string | null;
  codeViewerExpanded: boolean;

  tourActive: boolean;
  currentTourStep: number;
  tourHighlightedNodeIds: string[];

  persona: Persona;

  diffMode: boolean;
  changedNodeIds: Set<string>;
  affectedNodeIds: Set<string>;

  // Focus mode: isolate a node's 1-hop neighborhood
  focusNodeId: string | null;

  // Sidebar navigation history and the view context that produced each entry.
  nodeHistory: string[];
  nodeHistorySnapshots: NodeNavigationSnapshot[];

  // Filter & Export features
  filters: FilterState;
  filterPanelOpen: boolean;
  exportMenuOpen: boolean;
  pathFinderOpen: boolean;
  reactFlowInstance: ReactFlowInstance | null;
  domainReactFlowInstance: ReactFlowInstance | null;

  // Architectural category filters
  nodeTypeFilters: Record<NodeCategory, boolean>;
  toggleNodeTypeFilter: (category: NodeCategory) => void;

  // Detail level: "file" shows files; "class" shows files + classes,
  // with optional functions and their real containment/call relationships.
  detailLevel: DetailLevel;
  projectionHistory: ProjectionSnapshot[];
  goBackProjection: () => void;
  /** Explicitly distinguishes global symbol exploration from the initial layer overview. */
  projectSymbolViewActive: boolean;
  projectAllViewActive: boolean;
  setProjectAllViewActive: (active: boolean, hasElements: boolean) => void;
  setDetailLevel: (level: DetailLevel) => void;
  setClassDetailView: (hasClasses: boolean) => void;
  showFunctionsInClassView: boolean;
  /** Backward-compatible toggle used by existing store consumers. */
  toggleShowFunctionsInClassView: () => void;
  /** Layer overview to restore when FN is toggled off after expanding its single cluster. */
  functionsReturnLayerOverviewId: string | null;
  toggleFunctionsView: (hasClasses: boolean) => void;

  setGraph: (graph: KnowledgeGraph) => void;
  selectNode: (nodeId: string | null) => void;
  navigateToNode: (nodeId: string) => void;
  navigateToNodeInLayer: (nodeId: string) => void;
  navigateToHistoryIndex: (index: number) => void;
  goBackNode: () => void;
  drillIntoLayer: (layerId: string) => void;
  navigateToOverview: () => void;
  navigateToLayerOverview: (layerId: string) => void;
  setFocusNode: (nodeId: string | null) => void;
  setSearchQuery: (query: string) => void;
  setPersona: (persona: Persona) => void;
  openCodeViewer: (nodeId: string) => void;
  closeCodeViewer: () => void;
  expandCodeViewer: () => void;
  collapseCodeViewer: () => void;

  setDiffOverlay: (changed: string[], affected: string[]) => void;
  toggleDiffMode: () => void;
  clearDiffOverlay: () => void;

  toggleFilterPanel: () => void;
  toggleExportMenu: () => void;
  togglePathFinder: () => void;
  setReactFlowInstance: (instance: ReactFlowInstance | null) => void;
  setDomainReactFlowInstance: (instance: ReactFlowInstance | null) => void;
  setFilters: (filters: Partial<FilterState>) => void;
  resetFilters: () => void;
  hasActiveFilters: () => boolean;

  startTour: () => void;
  stopTour: () => void;
  setTourStep: (step: number) => void;
  nextTourStep: () => void;
  prevTourStep: () => void;

  // View mode
  viewMode: ViewMode;
  isKnowledgeGraph: boolean;
  domainGraph: KnowledgeGraph | null;
  activeDomainId: string | null;

  setDomainGraph: (graph: KnowledgeGraph) => void;
  setViewMode: (mode: ViewMode) => void;
  setIsKnowledgeGraph: (value: boolean) => void;
  navigateToDomain: (domainId: string) => void;
  clearActiveDomain: () => void;

  // Container expand/collapse + lazy layout caches
  expandedContainers: Set<string>;
  toggleContainer: (containerId: string) => void;
  expandContainer: (containerId: string) => void;
  collapseContainer: (containerId: string) => void;
  collapseAllContainers: () => void;
  /** Container the user just manually expanded; viewport should lock onto it. Cleared by GraphView once the lock is applied. */
  pendingFocusContainer: string | null;
  setPendingFocusContainer: (containerId: string | null) => void;
  /** True while TourFitView is waiting for highlighted nodes to materialise (Stage 2 layout in progress). Drives the "Computing layout…" overlay. */
  tourFitPending: boolean;
  setTourFitPending: (pending: boolean) => void;

  containerLayoutCache: Map<
    string,
    {
      childPositions: Map<string, { x: number; y: number }>;
      actualSize: { width: number; height: number };
      status: "success" | "error";
      error?: string;
    }
  >;
  setContainerLayout: (
    containerId: string,
    childPositions: Map<string, { x: number; y: number }>,
    actualSize: { width: number; height: number },
  ) => void;
  setContainerLayoutFailure: (
    containerId: string,
    actualSize: { width: number; height: number },
    error: string,
  ) => void;
  clearContainerLayouts: () => void;
  containerSizeMemory: Map<string, { width: number; height: number }>;

  stage1Tick: number;
  bumpStage1Tick: () => void;

  // Layout-time issues (e.g. ELK input repair). Funneled into the
  // WarningBanner alongside graph-validation issues.
  layoutIssues: GraphIssue[];
  appendLayoutIssues: (issues: GraphIssue[]) => void;
  clearLayoutIssues: () => void;
}

function getSortedTour(graph: KnowledgeGraph): TourStep[] {
  const tour = graph.tour ?? [];
  return [...tour].sort((a, b) => a.order - b.order);
}

/** Navigate tour step to the correct layer for the first highlighted node. */
function navigateTourToLayer(
  nodeIdToLayerId: Map<string, string>,
  nodeIds: string[],
): Partial<DashboardStore> {
  if (nodeIds.length === 0) return {};
  const layerId = nodeIdToLayerId.get(nodeIds[0]);
  if (layerId) {
    return {
      navigationLevel: "layer-detail" as const,
      activeLayerId: layerId,
    };
  }
  return {};
}

/**
 * Container ids derive from per-layer state — folder names in folder-strategy
 * layers, community indices (`container:cluster-N`) in community-strategy
 * layers — and collide across layers (e.g. API Contracts and Load Testing
 * both produce `container:cluster-0`). When a tour step crosses layers we
 * must drop the previous layer's container caches so Stage 2 actually re-
 * runs for the new layer's children. Mirrors the reset block in
 * `drillIntoLayer`.
 */
function layerResetIfChanged(
  layerNav: Partial<DashboardStore>,
  prevLayerId: string | null,
): Partial<DashboardStore> {
  const next = layerNav.activeLayerId;
  if (!next || next === prevLayerId) return {};
  return {
    containerLayoutCache: new Map(),
    containerSizeMemory: new Map(),
    expandedContainers: new Set(),
    // Drop any pending focus too — its id was scoped to the previous
    // layer and would otherwise re-collide with a same-id container in
    // the new layer for the duration of the 1.2s timer.
    pendingFocusContainer: null,
  };
}

export const useDashboardStore = create<DashboardStore>()((set, get) => ({
  graph: null,
  nodesById: new Map<string, GraphNode>(),
  nodeIdToLayerId: new Map<string, string>(),
  nodeIdToLayerIds: new Map<string, Set<string>>(),
  selectedNodeId: null,
  searchQuery: "",
  searchResults: [],
  searchEngine: null,
  searchMode: "fuzzy",

  navigationLevel: "overview",
  activeLayerId: null,
  codeViewerOpen: false,
  codeViewerNodeId: null,
  codeViewerExpanded: false,

  tourActive: false,
  currentTourStep: 0,
  tourHighlightedNodeIds: [],

  persona: "non-technical",

  diffMode: false,
  changedNodeIds: new Set<string>(),
  affectedNodeIds: new Set<string>(),

  focusNodeId: null,
  nodeHistory: [],
  nodeHistorySnapshots: [],

  filters: {
    ...DEFAULT_FILTERS,
    nodeTypes: new Set(DEFAULT_FILTERS.nodeTypes),
    complexities: new Set(DEFAULT_FILTERS.complexities),
    layerIds: new Set(DEFAULT_FILTERS.layerIds),
    edgeCategories: new Set(DEFAULT_FILTERS.edgeCategories),
    architectureCategories: new Set(DEFAULT_FILTERS.architectureCategories),
    testContexts: new Set(DEFAULT_FILTERS.testContexts),
  },
  filterPanelOpen: false,
  exportMenuOpen: false,
  pathFinderOpen: false,
  reactFlowInstance: null,
  domainReactFlowInstance: null,

  nodeTypeFilters: { code: false, config: false, docs: false, infra: false, data: false, domain: false, knowledge: false, unknown: false },

  toggleNodeTypeFilter: (category) =>
    set((state) => {
      const nodeTypeFilters = {
        ...state.nodeTypeFilters,
        [category]: !state.nodeTypeFilters[category],
      };
      const architectureCategories = new Set(
        (Object.keys(nodeTypeFilters) as NodeCategory[]).filter((item) => nodeTypeFilters[item]),
      );

      return {
        nodeTypeFilters,
        filters: { ...state.filters, architectureCategories },
        // Filter changes shift container.nodeIds; cached child positions
        // may reference filtered-out children. Drop the cache so Stage 2
        // recomputes against the current set.
        containerLayoutCache: new Map(),
        containerSizeMemory: new Map(),
        expandedContainers: new Set(),
        pendingFocusContainer: null,
      };
    }),

  detailLevel: "file",
  projectionHistory: [],
  goBackProjection: () =>
    set((state) => {
      if (state.navigationLevel !== "layer-detail" || state.projectionHistory.length === 0) return state;
      const previous = state.projectionHistory[state.projectionHistory.length - 1];
      return {
        detailLevel: previous.detailLevel,
        showFunctionsInClassView: previous.showFunctionsInClassView,
        selectedNodeId: previous.selectedNodeId,
        focusNodeId: previous.focusNodeId,
        projectionHistory: state.projectionHistory.slice(0, -1),
        containerLayoutCache: new Map(),
        containerSizeMemory: new Map(),
        expandedContainers: new Set(),
        pendingFocusContainer: null,
      };
    }),
  projectSymbolViewActive: false,
  projectAllViewActive: false,
  setProjectAllViewActive: (active, hasElements) =>
    set((state) => {
      if (!active) {
        return {
          detailLevel: "file",
          projectSymbolViewActive: false,
          projectAllViewActive: false,
          showFunctionsInClassView: false,
          functionsReturnLayerOverviewId: null,
          projectionHistory: [],
          selectedNodeId: null,
          focusNodeId: null,
          containerLayoutCache: new Map(),
          containerSizeMemory: new Map(),
          expandedContainers: new Set(),
          pendingFocusContainer: null,
        };
      }
      if (
        state.persona === "non-technical"
        || state.navigationLevel !== "overview"
        || state.activeLayerId !== null
        || !hasElements
      ) return state;
      if (state.projectAllViewActive) return state;
      return {
        detailLevel: "file",
        projectSymbolViewActive: true,
        projectAllViewActive: true,
        showFunctionsInClassView: false,
        functionsReturnLayerOverviewId: null,
        selectedNodeId: null,
        focusNodeId: null,
        containerLayoutCache: new Map(),
        containerSizeMemory: new Map(),
        expandedContainers: new Set(),
        pendingFocusContainer: null,
      };
    }),
  setDetailLevel: (level) =>
    set((state) => {
      if (state.persona === "non-technical" && level === "class") return state;
      const activateProjectView = state.navigationLevel === "overview" && state.activeLayerId === null;
      if (
        level === "file" &&
        state.detailLevel === "file" &&
        state.navigationLevel === "layer-detail"
      ) {
        return {
          navigationLevel: "overview",
          activeLayerId: null,
          projectSymbolViewActive: false,
          projectAllViewActive: false,
          showFunctionsInClassView: false,
          functionsReturnLayerOverviewId: null,
          selectedNodeId: null,
          focusNodeId: null,
          codeViewerOpen: false,
          codeViewerNodeId: null,
          codeViewerExpanded: false,
          filters: { ...state.filters, layerIds: new Set() },
          containerLayoutCache: new Map(),
          containerSizeMemory: new Map(),
          expandedContainers: new Set(),
          pendingFocusContainer: null,
        };
      }
      // ALL → FILES narrows the global projection without leaving project-wide exploration.
      if (state.projectAllViewActive && level === "file") {
        return {
          projectSymbolViewActive: true,
          projectAllViewActive: false,
          selectedNodeId: null,
          focusNodeId: null,
          functionsReturnLayerOverviewId: null,
          containerLayoutCache: new Map(),
          containerSizeMemory: new Map(),
          expandedContainers: new Set(),
          pendingFocusContainer: null,
        };
      }
      if (state.detailLevel === level && !activateProjectView) return state;
      if (state.detailLevel === level && activateProjectView && state.projectSymbolViewActive) {
        return {
          projectSymbolViewActive: false,
          projectAllViewActive: false,
          selectedNodeId: null,
          focusNodeId: null,
          functionsReturnLayerOverviewId: null,
          containerLayoutCache: new Map(),
          containerSizeMemory: new Map(),
          expandedContainers: new Set(),
          pendingFocusContainer: null,
        };
      }
      return {
        detailLevel: level,
        ...(state.navigationLevel === "layer-detail" && level !== state.detailLevel
          ? { projectionHistory: [...state.projectionHistory, captureProjection(state)] }
          : {}),
        projectSymbolViewActive: activateProjectView,
        projectAllViewActive: false,
        // A manual detail-level change leaves the temporary layer overview context.
        functionsReturnLayerOverviewId: null,
        // Detail level changes which nodes are visible; cached positions stale.
        // Reset fn toggle so it doesn't resurrect when re-entering class view.
        showFunctionsInClassView: false,
        containerLayoutCache: new Map(),
        containerSizeMemory: new Map(),
        expandedContainers: new Set(),
        pendingFocusContainer: null,
      };
    }),

  setClassDetailView: (hasClasses) =>
    set((state) => {
      if (state.persona === "non-technical" || !hasClasses) return state;

      if (state.navigationLevel === "overview" && state.activeLayerId === null) {
        // Preserve the original single-layer overview drill-in behavior unless
        // the user has explicitly entered project-wide symbol exploration.
        if (!state.projectSymbolViewActive) {
          if (state.filters.layerIds.size > 1) return state;
          if (state.filters.layerIds.size === 1) {
            const [layerId] = state.filters.layerIds;
            if (!state.graph?.layers.some((layer) => layer.id === layerId)) return state;
            return {
              navigationLevel: "layer-detail",
              activeLayerId: layerId,
              detailLevel: "class",
              projectSymbolViewActive: false,
              projectAllViewActive: false,
              showFunctionsInClassView: false,
              functionsReturnLayerOverviewId: layerId,
              selectedNodeId: null,
              focusNodeId: null,
              containerLayoutCache: new Map(),
              containerSizeMemory: new Map(),
              expandedContainers: new Set(),
              pendingFocusContainer: null,
            };
          }
        }
        if (state.detailLevel === "class" && state.projectSymbolViewActive && !state.showFunctionsInClassView) {
          return {
            detailLevel: "file",
            projectSymbolViewActive: false,
            projectAllViewActive: false,
            showFunctionsInClassView: false,
            functionsReturnLayerOverviewId: null,
            selectedNodeId: null,
            focusNodeId: null,
            containerLayoutCache: new Map(),
            containerSizeMemory: new Map(),
            expandedContainers: new Set(),
            pendingFocusContainer: null,
          };
        }
        return {
          detailLevel: "class",
          projectSymbolViewActive: true,
          projectAllViewActive: false,
          showFunctionsInClassView: false,
          functionsReturnLayerOverviewId: null,
          selectedNodeId: null,
          focusNodeId: null,
          containerLayoutCache: new Map(),
          containerSizeMemory: new Map(),
          expandedContainers: new Set(),
          pendingFocusContainer: null,
        };
      }

      if (state.detailLevel === "class" && state.showFunctionsInClassView) {
        return {
          detailLevel: "class",
          projectionHistory: state.navigationLevel === "layer-detail" ? [...state.projectionHistory, captureProjection(state)] : state.projectionHistory,
          showFunctionsInClassView: false,
          selectedNodeId: null,
          focusNodeId: null,
          containerLayoutCache: new Map(),
          containerSizeMemory: new Map(),
          expandedContainers: new Set(),
          pendingFocusContainer: null,
        };
      }

      if (state.detailLevel === "class") {
        const returnLayerId = state.functionsReturnLayerOverviewId;
        if (returnLayerId && state.activeLayerId === returnLayerId) {
          return {
            navigationLevel: "overview",
            activeLayerId: null,
            detailLevel: "file",
            showFunctionsInClassView: false,
            functionsReturnLayerOverviewId: null,
            selectedNodeId: null,
            focusNodeId: null,
            containerLayoutCache: new Map(),
            containerSizeMemory: new Map(),
            expandedContainers: new Set(),
            pendingFocusContainer: null,
          };
        }

        return {
          detailLevel: "file",
          projectionHistory: state.navigationLevel === "layer-detail" ? [...state.projectionHistory, captureProjection(state)] : state.projectionHistory,
          projectSymbolViewActive: false,
          projectAllViewActive: false,
          showFunctionsInClassView: false,
          functionsReturnLayerOverviewId: null,
          containerLayoutCache: new Map(),
          containerSizeMemory: new Map(),
          expandedContainers: new Set(),
          pendingFocusContainer: null,
        };
      }

      return {
        detailLevel: "class",
        projectionHistory: state.navigationLevel === "layer-detail" ? [...state.projectionHistory, captureProjection(state)] : state.projectionHistory,
        showFunctionsInClassView: false,
        functionsReturnLayerOverviewId: null,
        containerLayoutCache: new Map(),
        containerSizeMemory: new Map(),
        expandedContainers: new Set(),
        pendingFocusContainer: null,
      };
    }),
  showFunctionsInClassView: false,
  toggleShowFunctionsInClassView: () =>
    set((state) => {
      if (state.persona === "non-technical" || state.detailLevel !== "class") return state;
      return {
        projectAllViewActive: false,
        projectionHistory: state.navigationLevel === "layer-detail" ? [...state.projectionHistory, captureProjection(state)] : state.projectionHistory,
        showFunctionsInClassView: !state.showFunctionsInClassView,
        containerLayoutCache: new Map(),
        containerSizeMemory: new Map(),
        expandedContainers: new Set(),
        pendingFocusContainer: null,
      };
    }),
  functionsReturnLayerOverviewId: null,
  toggleFunctionsView: (hasClasses) =>
    set((state) => {
      if (state.persona === "non-technical") return state;

      if (state.navigationLevel === "overview" && state.activeLayerId === null) {
        // Multiple selected layers have no unique legacy drill-in target.
        if (!state.projectSymbolViewActive && state.filters.layerIds.size > 1) return state;

        // Keep the original collapsed single-layer FN expansion and restore path.
        if (
          !state.projectSymbolViewActive
          && state.filters.layerIds.size === 1
          && !state.showFunctionsInClassView
        ) {
          const [layerId] = state.filters.layerIds;
          if (!state.graph?.layers.some((layer) => layer.id === layerId)) return state;
          return {
            navigationLevel: "layer-detail",
            activeLayerId: layerId,
            detailLevel: "class",
            projectSymbolViewActive: false,
            projectAllViewActive: false,
            showFunctionsInClassView: true,
            functionsReturnLayerOverviewId: layerId,
            selectedNodeId: null,
            focusNodeId: null,
            containerLayoutCache: new Map(),
            containerSizeMemory: new Map(),
            expandedContainers: new Set(),
            pendingFocusContainer: null,
          };
        }

        // The second FN click in project-wide exploration restores the initial overview.
        if (state.projectSymbolViewActive && state.showFunctionsInClassView) {
          return {
            detailLevel: "file",
            projectSymbolViewActive: false,
            projectAllViewActive: false,
            showFunctionsInClassView: false,
            functionsReturnLayerOverviewId: null,
            selectedNodeId: null,
            focusNodeId: null,
            containerLayoutCache: new Map(),
            containerSizeMemory: new Map(),
            expandedContainers: new Set(),
            pendingFocusContainer: null,
          };
        }

        // With no layer selected (or after explicitly selecting Files/Classes),
        // FN is a project-wide projection.
        return {
          detailLevel: "class",
          projectSymbolViewActive: true,
          projectAllViewActive: false,
          showFunctionsInClassView: true,
          functionsReturnLayerOverviewId: null,
          selectedNodeId: null,
          focusNodeId: null,
          containerLayoutCache: new Map(),
          containerSizeMemory: new Map(),
          expandedContainers: new Set(),
          pendingFocusContainer: null,
        };
      }

      if (
        state.functionsReturnLayerOverviewId
        && state.activeLayerId === state.functionsReturnLayerOverviewId
        && state.showFunctionsInClassView
      ) {
        return {
          navigationLevel: "overview",
          activeLayerId: null,
          detailLevel: "file",
          projectSymbolViewActive: false,
          projectAllViewActive: false,
          showFunctionsInClassView: false,
          functionsReturnLayerOverviewId: null,
          selectedNodeId: null,
          focusNodeId: null,
          containerLayoutCache: new Map(),
          containerSizeMemory: new Map(),
          expandedContainers: new Set(),
          pendingFocusContainer: null,
        };
      }

      if (
        state.navigationLevel === "overview"
        && state.activeLayerId === null
        && state.filters.layerIds.size === 1
        && !state.showFunctionsInClassView
      ) {
        const [layerId] = state.filters.layerIds;
        if (!state.graph?.layers.some((layer) => layer.id === layerId)) return state;
        return {
          navigationLevel: "layer-detail",
          activeLayerId: layerId,
          detailLevel: "class",
          showFunctionsInClassView: true,
          functionsReturnLayerOverviewId: layerId,
          selectedNodeId: null,
          focusNodeId: null,
          containerLayoutCache: new Map(),
          containerSizeMemory: new Map(),
          expandedContainers: new Set(),
          pendingFocusContainer: null,
        };
      }

      if (state.detailLevel !== "class") {
        return {
          detailLevel: "class",
          projectionHistory: state.navigationLevel === "layer-detail" ? [...state.projectionHistory, captureProjection(state)] : state.projectionHistory,
          showFunctionsInClassView: true,
          containerLayoutCache: new Map(),
          containerSizeMemory: new Map(),
          expandedContainers: new Set(),
          pendingFocusContainer: null,
        };
      }

      if (!hasClasses && state.showFunctionsInClassView) {
        return {
          detailLevel: "file",
          projectionHistory: state.navigationLevel === "layer-detail" ? [...state.projectionHistory, captureProjection(state)] : state.projectionHistory,
          showFunctionsInClassView: false,
          containerLayoutCache: new Map(),
          containerSizeMemory: new Map(),
          expandedContainers: new Set(),
          pendingFocusContainer: null,
        };
      }

      return {
        projectionHistory: state.navigationLevel === "layer-detail" ? [...state.projectionHistory, captureProjection(state)] : state.projectionHistory,
        showFunctionsInClassView: !state.showFunctionsInClassView,
        containerLayoutCache: new Map(),
        containerSizeMemory: new Map(),
        expandedContainers: new Set(),
        pendingFocusContainer: null,
      };
    }),

  setGraph: (incomingGraph) => {
    // Normalize every graph source at the dashboard boundary, including legacy and published graphs.
    const graph = normalizeGraph(incomingGraph) as KnowledgeGraph;
    const { nodesById, nodeIdToLayerId, nodeIdToLayerIds } = buildGraphIndexes(graph);
    const searchableNodes = getNavigableSearchNodes(graph, nodeIdToLayerId);
    const searchEngine = new SearchEngine(searchableNodes);
    const { searchQuery: query, searchMode, viewMode, domainGraph, activeDomainId } = get();
    const searchResults = !query.trim() || searchMode === "semantic"
      ? []
      : searchMode === "exact"
        ? searchEngine.searchExact(query, { limit: searchableNodes.length })
        : searchEngine.search(query, { limit: searchableNodes.length });

    // Preserve domain view if a domain graph is already loaded
    const keepDomainView = viewMode === "domain" && domainGraph !== null;
    set({
      graph,
      nodesById,
      nodeIdToLayerId,
      projectionHistory: [],
      nodeIdToLayerIds,
      searchEngine,
      searchResults,
      filters: { ...get().filters, layerIds: new Set() },
      navigationLevel: "overview",
      detailLevel: "file",
      projectSymbolViewActive: false,
      projectAllViewActive: false,
      showFunctionsInClassView: false,
      functionsReturnLayerOverviewId: null,
      activeLayerId: null,
      selectedNodeId: null,
      focusNodeId: null,
      nodeHistory: [],
      nodeHistorySnapshots: [],
      viewMode: keepDomainView ? "domain" as const : "structural" as const,
      activeDomainId: keepDomainView ? activeDomainId : null,
      containerLayoutCache: new Map(),
      expandedContainers: new Set(),
      pendingFocusContainer: null,
      containerSizeMemory: new Map(),
      stage1Tick: 0,
      layoutIssues: [],
    });
  },

  selectNode: (nodeId) => {
    const currentState = get();
    const { selectedNodeId, nodeHistory, nodeHistorySnapshots, nodesById } = currentState;
    const previousNode = selectedNodeId ? nodesById.get(selectedNodeId) : undefined;
    const nextNode = nodeId ? nodesById.get(nodeId) : undefined;
    const changesFileScope = previousNode?.type === "file" || nextNode?.type === "file";
    const fileScopeReset = changesFileScope
      ? {
          // A selected file changes the structural graph rendered inside its
          // layer. Never reuse Stage 2 child positions or container dimensions
          // across that projection boundary (including when ESC clears it).
          containerLayoutCache: new Map(),
          containerSizeMemory: new Map(),
          expandedContainers: new Set<string>(),
          pendingFocusContainer: null,
        }
      : {};

    if (nodeId && selectedNodeId && nodeId !== selectedNodeId) {
      // Push current node to history before navigating away
      set({
        selectedNodeId: nodeId,
        nodeHistory: [...nodeHistory, selectedNodeId].slice(-MAX_HISTORY),
        nodeHistorySnapshots: [
          ...nodeHistorySnapshots,
          captureNodeNavigationSnapshot(currentState),
        ].slice(-MAX_HISTORY),
        ...fileScopeReset,
      });
    } else {
      set({ selectedNodeId: nodeId, ...fileScopeReset });
    }
  },

  navigateToNode: (nodeId) => {
    get().navigateToNodeInLayer(nodeId);
  },

  navigateToNodeInLayer: (nodeId) => {
    const {
      graph,
      nodesById,
      selectedNodeId,
      nodeHistory,
      nodeIdToLayerId,
      activeLayerId,
      detailLevel,
      showFunctionsInClassView,
      filters,
      nodeHistorySnapshots,
    } = get();
    if (!graph) return;
    const targetNode = nodesById.get(nodeId);
    
    // Some extracted symbols have a filePath but no complete "contains"
    // ancestry. Resolve their layer through the matching file node so search
    // navigation still reaches the canvas that can render the symbol.
    const layerId = resolveNodeLayerId(graph, nodeId, nodesById, nodeIdToLayerId);
    
    // Search navigation is resolved centrally from the semantic node type.
    // Functions require class-level detail with functions visible; classes use
    // class-level detail without expanding every function; files and other
    // structural nodes return to the architecture/file level while navigating
    // to their containing layer.
    const { detailLevel: nextDetailLevel, showFunctionsInClassView: nextShowFunctions } =
      getNodeProjection(targetNode);
    const detailChanged =
      nextDetailLevel !== detailLevel || nextShowFunctions !== showFunctionsInClassView;
    const nextFilters = createNodeNavigationFilters(filters, layerId);
    const currentState = get();
    const shouldPushHistory = Boolean(selectedNodeId && nodeId !== selectedNodeId);
    const newHistory = shouldPushHistory
      ? [...nodeHistory, selectedNodeId!].slice(-MAX_HISTORY)
      : nodeHistory;
    const newHistorySnapshots = shouldPushHistory
      ? [...nodeHistorySnapshots, captureNodeNavigationSnapshot(currentState)].slice(-MAX_HISTORY)
      : nodeHistorySnapshots;
    if (layerId) {
      const layerNav = {
        navigationLevel: "layer-detail" as const,
        activeLayerId: layerId,
      };
      set({
        ...layerNav,
        projectSymbolViewActive: false,
        projectAllViewActive: false,
        selectedNodeId: nodeId,
        focusNodeId: null,
        detailLevel: nextDetailLevel,
        showFunctionsInClassView: nextShowFunctions,
        filters: nextFilters,
        nodeTypeFilters: { code: false, config: false, docs: false, infra: false, data: false, domain: false, knowledge: false, unknown: false },
        codeViewerOpen: false,
        codeViewerNodeId: null,
        codeViewerExpanded: false,
        nodeHistory: newHistory,
        nodeHistorySnapshots: newHistorySnapshots,
        projectionHistory: [],
        ...layerResetIfChanged(layerNav, activeLayerId),
        ...(detailChanged && layerId === activeLayerId
          ? {
              containerLayoutCache: new Map(),
              containerSizeMemory: new Map(),
              expandedContainers: new Set(),
              pendingFocusContainer: null,
            }
          : {}),
        // Selecting another code symbol in the same layer can change the
        // visible child set without changing detailLevel. Invalidate cached
        // positions so Stage 2 lays out newly revealed functions/classes.
        ...(!detailChanged
          && selectedNodeId !== nodeId
          && layerId === activeLayerId
          && (targetNode?.type === "function" || targetNode?.type === "class")
          ? {
              containerLayoutCache: new Map(),
              containerSizeMemory: new Map(),
            }
          : {}),
      });
    } else {
      const unlayeredCodeNode =
        targetNode?.type === "file" || targetNode?.type === "class" || targetNode?.type === "function";
      set({
        navigationLevel: "overview",
        activeLayerId: null,
        selectedNodeId: nodeId,
        focusNodeId: null,
        detailLevel: nextDetailLevel,
        showFunctionsInClassView: nextShowFunctions,
        projectSymbolViewActive: unlayeredCodeNode,
        projectAllViewActive: unlayeredCodeNode,
        nodeHistory: newHistory,
        nodeHistorySnapshots: newHistorySnapshots,
        projectionHistory: [],
        filters: nextFilters,
        nodeTypeFilters: { code: false, config: false, docs: false, infra: false, data: false, domain: false, knowledge: false, unknown: false },
        ...(activeLayerId ? {
          containerLayoutCache: new Map(),
          containerSizeMemory: new Map(),
          expandedContainers: new Set(),
          pendingFocusContainer: null,
        } : {}),
      });
    }
  },

  navigateToHistoryIndex: (index) => {
    const {
      nodeHistory,
      nodeHistorySnapshots,
      graph,
      nodeIdToLayerId,
      nodesById,
    } = get();
    if (!graph || index < 0 || index >= nodeHistory.length) return;

    const targetId = nodeHistory[index];
    const snapshot = nodeHistorySnapshots[index];
    const targetNode = nodesById.get(targetId);
    const layerId = snapshot
      ? snapshot.activeLayerId
      : resolveNodeLayerId(graph, targetId, nodesById, nodeIdToLayerId);
    const projection = snapshot ?? getNodeProjection(targetNode);
    const unlayeredCodeNode = !layerId
      && (targetNode?.type === "file" || targetNode?.type === "class" || targetNode?.type === "function");

    set({
      viewMode: snapshot?.viewMode ?? "structural",
      activeDomainId: snapshot?.activeDomainId ?? null,
      navigationLevel: snapshot?.navigationLevel ?? (layerId ? "layer-detail" : "overview"),
      activeLayerId: layerId,
      selectedNodeId: targetId,
      focusNodeId: snapshot?.focusNodeId ?? null,
      detailLevel: projection.detailLevel,
      showFunctionsInClassView: projection.showFunctionsInClassView,
      nodeHistory: nodeHistory.slice(0, index),
      nodeHistorySnapshots: nodeHistorySnapshots.slice(0, index),
      projectionHistory: [],
      projectSymbolViewActive: snapshot?.projectSymbolViewActive ?? unlayeredCodeNode,
      projectAllViewActive: snapshot?.projectAllViewActive ?? unlayeredCodeNode,
      filters: snapshot?.filters ?? createNodeNavigationFilters(get().filters, layerId),
      nodeTypeFilters: snapshot?.nodeTypeFilters ?? {
        code: false, config: false, docs: false, infra: false,
        data: false, domain: false, knowledge: false, unknown: false,
      },
      containerLayoutCache: new Map(),
      containerSizeMemory: new Map(),
      expandedContainers: new Set(),
      pendingFocusContainer: null,
    });
  },

  goBackNode: () => {
    const {
      nodeHistory,
      nodeHistorySnapshots,
      graph,
      nodeIdToLayerId,
      nodesById,
      filters,
    } = get();
    if (nodeHistory.length === 0 || !graph) return;

    const historyIndex = nodeHistory.length - 1;
    const prevNodeId = nodeHistory[historyIndex];
    const snapshot = nodeHistorySnapshots[historyIndex];
    const previousNode = nodesById.get(prevNodeId);
    const layerId = snapshot
      ? snapshot.activeLayerId
      : resolveNodeLayerId(graph, prevNodeId, nodesById, nodeIdToLayerId);
    const projection = snapshot ?? getNodeProjection(previousNode);
    const unlayeredCodeNode = !layerId
      && (previousNode?.type === "file" || previousNode?.type === "class" || previousNode?.type === "function");

    set({
      viewMode: snapshot?.viewMode ?? "structural",
      activeDomainId: snapshot?.activeDomainId ?? null,
      navigationLevel: snapshot?.navigationLevel ?? (layerId ? "layer-detail" : "overview"),
      activeLayerId: layerId,
      selectedNodeId: prevNodeId,
      focusNodeId: snapshot?.focusNodeId ?? null,
      detailLevel: projection.detailLevel,
      showFunctionsInClassView: projection.showFunctionsInClassView,
      nodeHistory: nodeHistory.slice(0, historyIndex),
      nodeHistorySnapshots: nodeHistorySnapshots.slice(0, historyIndex),
      projectSymbolViewActive: snapshot?.projectSymbolViewActive ?? unlayeredCodeNode,
      projectAllViewActive: snapshot?.projectAllViewActive ?? unlayeredCodeNode,
      filters: snapshot?.filters ?? createNodeNavigationFilters(filters, layerId),
      nodeTypeFilters: snapshot?.nodeTypeFilters ?? {
        code: false, config: false, docs: false, infra: false,
        data: false, domain: false, knowledge: false, unknown: false,
      },
      containerLayoutCache: new Map(),
      containerSizeMemory: new Map(),
      expandedContainers: new Set(),
      pendingFocusContainer: null,
    });
  },

  drillIntoLayer: (layerId) =>
    set({
      navigationLevel: "layer-detail",
      activeLayerId: layerId,
      projectionHistory: [],
      projectSymbolViewActive: false,
      projectAllViewActive: false,
      selectedNodeId: null,
      detailLevel: "file",
      showFunctionsInClassView: false,
      functionsReturnLayerOverviewId: null,
      focusNodeId: null,
      codeViewerOpen: false,
      codeViewerNodeId: null,
      codeViewerExpanded: false,
      // Container ids derive from folder names and collide across layers
      // (e.g. `container:auth` exists in many layers). Drop the cache so
      // we don't render stale positions for the new layer's children.
      containerLayoutCache: new Map(),
      containerSizeMemory: new Map(),
      expandedContainers: new Set(),
      pendingFocusContainer: null,
    }),

  navigateToOverview: () =>
    set((state) => ({
      navigationLevel: "overview",
      detailLevel: "file",
      projectionHistory: [],
      projectSymbolViewActive: false,
      projectAllViewActive: false,
      showFunctionsInClassView: false,
      functionsReturnLayerOverviewId: null,
      activeLayerId: null,
      selectedNodeId: null,
      focusNodeId: null,
      codeViewerOpen: false,
      codeViewerNodeId: null,
      codeViewerExpanded: false,
      // Search navigation adds its target layer to the active layer filter.
      // Clear that drill-in constraint when returning to the global overview.
      filters: { ...state.filters, layerIds: new Set() },
      containerLayoutCache: new Map(),
      containerSizeMemory: new Map(),
      expandedContainers: new Set(),
      pendingFocusContainer: null,
    })),

  // Return to the overview with only the selected layer visible as one cluster.
  // Unlike drillIntoLayer, this keeps the layer collapsed at the overview level.
  navigateToLayerOverview: (layerId) =>
    set((state) => ({
      navigationLevel: "overview",
      detailLevel: "file",
      projectionHistory: [],
      projectSymbolViewActive: false,
      projectAllViewActive: false,
      showFunctionsInClassView: false,
      activeLayerId: null,
      selectedNodeId: null,
      focusNodeId: null,
      codeViewerOpen: false,
      codeViewerNodeId: null,
      codeViewerExpanded: false,
      filters: { ...state.filters, layerIds: new Set([layerId]) },
      containerLayoutCache: new Map(),
      containerSizeMemory: new Map(),
      expandedContainers: new Set(),
      pendingFocusContainer: null,
    })),

  setFocusNode: (nodeId) =>
    set((state) => ({
      focusNodeId: nodeId,
      ...(nodeId === null ? {} : { selectedNodeId: nodeId }),
      // Focus mode narrows filteredGraphNodes to focus + 1-hop; the
      // surviving containers have a subset of their original children,
      // and the cache must not return positions for filtered-out ids.
      containerLayoutCache: new Map(),
      containerSizeMemory: new Map(),
      expandedContainers: new Set(),
      pendingFocusContainer: null,
    })),
  setSearchMode: (mode) => {
    const { searchEngine, searchQuery, graph } = get();
    
    if (!searchEngine || !searchQuery.trim()) {
      set({ searchMode: mode, searchResults: [] });
      
      return;
    }
    const searchResults = mode === "semantic"
      ? []
      : mode === "exact"
        ? searchEngine.searchExact(searchQuery, { limit: graph?.nodes.length ?? 50 })
        : searchEngine.search(searchQuery, { limit: graph?.nodes.length ?? 50 });
    set({ searchMode: mode, searchResults });
    
  },
  setSearchQuery: (query) => {
    const { searchEngine: engine, searchMode: mode, graph } = get();
    
    if (!engine || !query.trim()) {
      set({ searchQuery: query, searchResults: [] });
      
      return;
    }
    // Semantic mode must not silently fall back to fuzzy matching.
    if (mode === "semantic") {
      set({ searchQuery: query, searchResults: [] });
      
      return;
    }
    const searchResults = mode === "exact"
      ? engine.searchExact(query, { limit: graph?.nodes.length ?? 50 })
      : engine.search(query, { limit: graph?.nodes.length ?? 50 });
    set({ searchQuery: query, searchResults });
    
  },

  setPersona: (persona) =>
    set((state) => {
      if (state.persona === persona) return state;
      return {
        persona,
        // A persona transition changes the visible node projection. Clear all
        // temporary project/function view state so it cannot leak to the next persona.
        projectSymbolViewActive: false,
        projectAllViewActive: false,
        showFunctionsInClassView: false,
        functionsReturnLayerOverviewId: null,
        ...(persona === "non-technical" ? { detailLevel: "file" as const } : {}),
        selectedNodeId: null,
        focusNodeId: null,
        containerLayoutCache: new Map(),
        containerSizeMemory: new Map(),
        expandedContainers: new Set(),
        pendingFocusContainer: null,
      };
    }),

  openCodeViewer: (nodeId) =>
    set({ codeViewerOpen: true, codeViewerNodeId: nodeId, codeViewerExpanded: false }),
  closeCodeViewer: () =>
    set({ codeViewerOpen: false, codeViewerNodeId: null, codeViewerExpanded: false }),
  expandCodeViewer: () => set({ codeViewerExpanded: true }),
  collapseCodeViewer: () => set({ codeViewerExpanded: false }),

  setDiffOverlay: (changed, affected) =>
    set({
      diffMode: true,
      changedNodeIds: new Set(changed),
      affectedNodeIds: new Set(affected),
    }),

  toggleDiffMode: () => set((state) => ({ diffMode: !state.diffMode })),

  clearDiffOverlay: () =>
    set({
      diffMode: false,
      changedNodeIds: new Set<string>(),
      affectedNodeIds: new Set<string>(),
    }),

  toggleFilterPanel: () => set((state) => ({
    filterPanelOpen: !state.filterPanelOpen,
    exportMenuOpen: false,
  })),

  toggleExportMenu: () => set((state) => ({
    exportMenuOpen: !state.exportMenuOpen,
    filterPanelOpen: false,
  })),

  togglePathFinder: () => set((state) => ({
    pathFinderOpen: !state.pathFinderOpen,
  })),

  setReactFlowInstance: (instance) => set({ reactFlowInstance: instance }),
  setDomainReactFlowInstance: (instance) => set({ domainReactFlowInstance: instance }),

  setFilters: (newFilters) => set((state) => {
    const filters = { ...state.filters, ...newFilters };
    const nodeTypeFilters = newFilters.architectureCategories
      ? Object.fromEntries(ALL_CLASSIFICATION_FILTER_VALUES.map((category) => [
          category, filters.architectureCategories.has(category),
        ])) as Record<NodeCategory, boolean>
      : state.nodeTypeFilters;
    return {
      filters,
      nodeTypeFilters,
      containerLayoutCache: new Map(),
      containerSizeMemory: new Map(),
      expandedContainers: new Set(),
      pendingFocusContainer: null,
    };
  }),

  resetFilters: () => {
    set({
      filters: {
        nodeTypes: new Set<NodeType>(),
        complexities: new Set<Complexity>(),
        layerIds: new Set<string>(),
        edgeCategories: new Set<EdgeCategory>(),
        architectureCategories: new Set<ArchitectureCategory>(),
        testContexts: new Set<TestContext>(),
      },
      nodeTypeFilters: { code: false, config: false, docs: false, infra: false, data: false, domain: false, knowledge: false, unknown: false },
      containerLayoutCache: new Map(),
      containerSizeMemory: new Map(),
      expandedContainers: new Set(),
      pendingFocusContainer: null,
    });
  },

  hasActiveFilters: () => {
    const { filters } = get();
    return filters.nodeTypes.size > 0
      || filters.complexities.size > 0
      || filters.layerIds.size > 0
      || filters.edgeCategories.size > 0
      || filters.architectureCategories.size > 0
      || filters.testContexts.size > 0;
  },

  startTour: () => {
    const { graph, nodeIdToLayerId, activeLayerId } = get();
    if (!graph || !graph.tour || graph.tour.length === 0) return;
    const sorted = getSortedTour(graph);
    const layerNav = navigateTourToLayer(nodeIdToLayerId, sorted[0].nodeIds);
    set({
      tourActive: true,
      currentTourStep: 0,
      tourHighlightedNodeIds: sorted[0].nodeIds,
      selectedNodeId: null,
      ...layerNav,
      ...layerResetIfChanged(layerNav, activeLayerId),
    });
  },

  stopTour: () =>
    set({
      tourActive: false,
      currentTourStep: 0,
      tourHighlightedNodeIds: [],
    }),

  setTourStep: (step) => {
    const { graph, nodeIdToLayerId, activeLayerId } = get();
    if (!graph || !graph.tour || graph.tour.length === 0) return;
    const sorted = getSortedTour(graph);
    if (step < 0 || step >= sorted.length) return;
    const layerNav = navigateTourToLayer(nodeIdToLayerId, sorted[step].nodeIds);
    set({
      currentTourStep: step,
      tourHighlightedNodeIds: sorted[step].nodeIds,
      ...layerNav,
      ...layerResetIfChanged(layerNav, activeLayerId),
    });
  },

  nextTourStep: () => {
    const { graph, currentTourStep, nodeIdToLayerId, activeLayerId } = get();
    if (!graph || !graph.tour || graph.tour.length === 0) return;
    const sorted = getSortedTour(graph);
    if (currentTourStep < sorted.length - 1) {
      const next = currentTourStep + 1;
      const layerNav = navigateTourToLayer(nodeIdToLayerId, sorted[next].nodeIds);
      set({
        currentTourStep: next,
        tourHighlightedNodeIds: sorted[next].nodeIds,
        ...layerNav,
        ...layerResetIfChanged(layerNav, activeLayerId),
      });
    }
  },

  prevTourStep: () => {
    const { graph, currentTourStep, nodeIdToLayerId, activeLayerId } = get();
    if (!graph || !graph.tour || graph.tour.length === 0) return;
    if (currentTourStep > 0) {
      const sorted = getSortedTour(graph);
      const prev = currentTourStep - 1;
      const layerNav = navigateTourToLayer(nodeIdToLayerId, sorted[prev].nodeIds);
      set({
        currentTourStep: prev,
        tourHighlightedNodeIds: sorted[prev].nodeIds,
        ...layerNav,
        ...layerResetIfChanged(layerNav, activeLayerId),
      });
    }
  },

  viewMode: "structural",
  isKnowledgeGraph: false,
  domainGraph: null,
  activeDomainId: null,

  setDomainGraph: (graph) => {
    set({ domainGraph: graph });
  },
  setIsKnowledgeGraph: (value) => {
    set({ isKnowledgeGraph: value });
  },

  setViewMode: (mode) => {
    set({
      viewMode: mode,
      selectedNodeId: null,
      focusNodeId: null,
      codeViewerOpen: false,
      codeViewerNodeId: null,
      codeViewerExpanded: false,
    });
  },

  navigateToDomain: (domainId) => {
    const currentState = get();
    const {
      viewMode,
      activeDomainId,
      selectedNodeId,
      nodeHistory,
      nodeHistorySnapshots,
    } = currentState;
    if (viewMode === "domain" && activeDomainId === domainId) return;

    // DomainClusterNode selects the domain before its double-click navigation.
    // That selection has already recorded the previous node in history.
    const previousNodeId = selectedNodeId ?? (viewMode === "domain" ? activeDomainId : null);
    const shouldPushHistory = Boolean(previousNodeId && previousNodeId !== domainId);
    const newHistory = shouldPushHistory
      ? [...nodeHistory, previousNodeId!].slice(-MAX_HISTORY)
      : nodeHistory;
    const newHistorySnapshots = shouldPushHistory
      ? [...nodeHistorySnapshots, captureNodeNavigationSnapshot(currentState)].slice(-MAX_HISTORY)
      : nodeHistorySnapshots;
    set({
      viewMode: "domain" as const,
      activeDomainId: domainId,
      selectedNodeId: null,
      focusNodeId: null,
      nodeHistory: newHistory,
      nodeHistorySnapshots: newHistorySnapshots,
    });
  },

  clearActiveDomain: () => {
    set({
      activeDomainId: null,
      selectedNodeId: null,
      focusNodeId: null,
    });
  },

  expandedContainers: new Set<string>(),
  pendingFocusContainer: null,
  setPendingFocusContainer: (containerId) =>
    set({ pendingFocusContainer: containerId }),
  tourFitPending: false,
  setTourFitPending: (pending) => set({ tourFitPending: pending }),
  toggleContainer: (containerId) =>
    set((state) => {
      const next = new Set(state.expandedContainers);
      const willExpand = !next.has(containerId);
      if (willExpand) next.add(containerId);
      else next.delete(containerId);
      const cached = state.containerLayoutCache.get(containerId);
      const cache = cached?.status === "error"
        ? new Map(state.containerLayoutCache)
        : state.containerLayoutCache;
      if (cache !== state.containerLayoutCache) cache.delete(containerId);
      return {
        expandedContainers: next,
        containerLayoutCache: cache,
        pendingFocusContainer: willExpand
          ? containerId
          : state.pendingFocusContainer,
      };
    }),
  expandContainer: (containerId) =>
    set((state) => {
      if (state.expandedContainers.has(containerId)) return {};
      const next = new Set(state.expandedContainers);
      next.add(containerId);
      const cached = state.containerLayoutCache.get(containerId);
      const cache = cached?.status === "error"
        ? new Map(state.containerLayoutCache)
        : state.containerLayoutCache;
      if (cache !== state.containerLayoutCache) cache.delete(containerId);
      return { expandedContainers: next, containerLayoutCache: cache };
    }),
  collapseContainer: (containerId) =>
    set((state) => {
      if (!state.expandedContainers.has(containerId)) return {};
      const next = new Set(state.expandedContainers);
      next.delete(containerId);
      const cached = state.containerLayoutCache.get(containerId);
      const cache = cached?.status === "error"
        ? new Map(state.containerLayoutCache)
        : state.containerLayoutCache;
      if (cache !== state.containerLayoutCache) cache.delete(containerId);
      return { expandedContainers: next, containerLayoutCache: cache };
    }),
  collapseAllContainers: () =>
    set((state) => {
      const cache = new Map(state.containerLayoutCache);
      for (const [id, entry] of cache) {
        if (entry.status === "error") cache.delete(id);
      }
      return { expandedContainers: new Set(), containerLayoutCache: cache };
    }),

  containerLayoutCache: new Map(),
  setContainerLayout: (containerId, childPositions, actualSize) =>
    set((state) => {
      const next = new Map(state.containerLayoutCache);
      next.set(containerId, { childPositions, actualSize, status: "success" });
      const sizeNext = new Map(state.containerSizeMemory);
      sizeNext.set(containerId, actualSize);
      return { containerLayoutCache: next, containerSizeMemory: sizeNext };
    }),
  setContainerLayoutFailure: (containerId, actualSize, error) =>
    set((state) => {
      const next = new Map(state.containerLayoutCache);
      next.set(containerId, {
        childPositions: new Map(),
        actualSize,
        status: "error",
        error,
      });
      const sizeNext = new Map(state.containerSizeMemory);
      sizeNext.set(containerId, actualSize);
      return { containerLayoutCache: next, containerSizeMemory: sizeNext };
    }),
  clearContainerLayouts: () =>
    set({ containerLayoutCache: new Map(), expandedContainers: new Set(), pendingFocusContainer: null }),

  containerSizeMemory: new Map(),

  stage1Tick: 0,
  bumpStage1Tick: () => set((s) => ({ stage1Tick: s.stage1Tick + 1 })),

  layoutIssues: [],
  appendLayoutIssues: (issues) =>
    set((state) => {
      if (issues.length === 0) return {};
      // Dedupe by level+message so a re-running effect doesn't repeatedly
      // pile up identical issues.
      const seen = new Set(
        state.layoutIssues.map((i) => `${i.level}|${i.message}`),
      );
      const fresh = issues.filter((i) => !seen.has(`${i.level}|${i.message}`));
      if (fresh.length === 0) return {};
      return { layoutIssues: [...state.layoutIssues, ...fresh] };
    }),
  clearLayoutIssues: () => set({ layoutIssues: [] }),
}));
