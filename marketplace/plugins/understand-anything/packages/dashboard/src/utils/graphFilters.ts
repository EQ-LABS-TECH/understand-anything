import type { GraphEdge, GraphNode, KnowledgeGraph } from "@understand-anything/core/types";
import {
  ALL_EDGE_CATEGORIES,
  EDGE_CATEGORY_MAP,
} from "../store";
import type { Complexity, FilterState, NodeCategory, NodeType } from "../store";
import { matchesOptionalSelection, matchesSelection } from "./filter-contract";

export function matchesNodeFilters(
  node: GraphNode,
  filters: FilterState,
  categoryFilters: Record<NodeCategory, boolean>,
): boolean {
  const type = node.type as NodeType;
  const category = node.architectureCategory ?? "unknown";
  const hasSelectedCategory = Object.values(categoryFilters).some(Boolean);
  const matchesNodeType = matchesSelection(type, filters.nodeTypes);
  const matchesComplexity = matchesOptionalSelection(
    node.complexity as Complexity | undefined,
    filters.complexities,
  );
  const matchesTestContext = matchesOptionalSelection(
    node.testContext,
    filters.testContexts,
  );
  return matchesNodeType
    && (!hasSelectedCategory || categoryFilters[category])
    && matchesOptionalSelection(category, filters.architectureCategories)
    && matchesComplexity
    && matchesTestContext;
}

/** Empty layer selection is the neutral "Any" state. */
export function matchesLayerFilter(
  layerId: string,
  selectedLayerIds: ReadonlySet<string>,
): boolean {
  return matchesSelection(layerId, selectedLayerIds);
}

export function matchesEdgeFilters(edge: GraphEdge, filters: FilterState): boolean {
  const category = ALL_EDGE_CATEGORIES.find((candidate) =>
    EDGE_CATEGORY_MAP[candidate].includes(edge.type),
  );
  return matchesOptionalSelection(category, filters.edgeCategories);
}

export function filterKnowledgeGraph(
  graph: KnowledgeGraph,
  filters: FilterState,
  categoryFilters: Record<NodeCategory, boolean>,
  applyLayerFilter = true,
): KnowledgeGraph {
  const selectedLayers = new Set(
    graph.layers
      .filter((layer) => !applyLayerFilter || matchesLayerFilter(layer.id, filters.layerIds))
      .map((layer) => layer.id),
  );
  const layerMembership = new Map<string, Set<string>>();
  for (const layer of graph.layers) {
    if (!selectedLayers.has(layer.id)) continue;
    for (const id of layer.nodeIds) {
      const memberships = layerMembership.get(id) ?? new Set<string>();
      memberships.add(layer.id);
      layerMembership.set(id, memberships);
    }
  }
  const visibleNodes = graph.nodes.filter((node) => {
    if (!matchesNodeFilters(node, filters, categoryFilters)) return false;
    if (!applyLayerFilter) return true;
    if (selectedLayers.size === graph.layers.length) return true;
    return (layerMembership.get(node.id)?.size ?? 0) > 0;
  });
  const visibleIds = new Set(visibleNodes.map((node) => node.id));
  const visibleEdges = graph.edges.filter((edge) =>
    visibleIds.has(edge.source) && visibleIds.has(edge.target) && matchesEdgeFilters(edge, filters),
  );
  const layers = graph.layers
    .filter((layer) => !applyLayerFilter || selectedLayers.has(layer.id))
    .map((layer) => ({ ...layer, nodeIds: layer.nodeIds.filter((id) => visibleIds.has(id)) }));
  return { ...graph, nodes: visibleNodes, edges: visibleEdges, layers };
}

export interface LayerCodeSymbolAvailability {
  hasClasses: boolean;
  hasFunctions: boolean;
}

/**
 * Detect code symbols reachable from a layer's roots through real containment
 * edges. When no layer is active, availability is computed for the whole graph.
 */
export function getLayerCodeSymbolAvailability(
  graph: KnowledgeGraph | null,
  layerId: string | null,
  selectedLayerIds?: ReadonlySet<string>,
): LayerCodeSymbolAvailability {
  if (!graph) return { hasClasses: false, hasFunctions: false };

  const selectedLayers = layerId
    ? graph.layers.filter((layer) => layer.id === layerId)
    : selectedLayerIds && selectedLayerIds.size > 0
      ? graph.layers.filter((layer) => selectedLayerIds.has(layer.id))
      : null;

  if (!selectedLayers) {
    return {
      hasClasses: graph.nodes.some((node) => node.type === "class"),
      hasFunctions: graph.nodes.some((node) => node.type === "function"),
    };
  }

  const roots = selectedLayers.flatMap((layer) => layer.nodeIds);
  if (roots.length === 0) return { hasClasses: false, hasFunctions: false };

  const nodesById = new Map(graph.nodes.map((node) => [node.id, node]));
  const childrenByParent = new Map<string, string[]>();
  for (const edge of graph.edges) {
    if (edge.type !== "contains") continue;
    const children = childrenByParent.get(edge.source) ?? [];
    children.push(edge.target);
    childrenByParent.set(edge.source, children);
  }

  const visited = new Set(roots);
  const queue = [...roots];
  let hasClasses = roots.some((id) => nodesById.get(id)?.type === "class");
  let hasFunctions = roots.some((id) => nodesById.get(id)?.type === "function");
  for (let index = 0; index < queue.length; index++) {
    for (const childId of childrenByParent.get(queue[index]) ?? []) {
      if (visited.has(childId)) continue;
      visited.add(childId);
      const child = nodesById.get(childId);
      if (!child) continue;
      if (child.type === "class") hasClasses = true;
      if (child.type === "function") hasFunctions = true;
      queue.push(childId);
    }
  }

  return { hasClasses, hasFunctions };
}

/**
 * Expand the code hierarchy from layer roots using real "contains" edges.
 * Files remain roots; classes are included at class detail, and functions
 * (including class methods and nested functions) only when explicitly enabled.
 */
export function expandCodeHierarchyNodeIds(
  edges: GraphEdge[],
  nodesById: ReadonlyMap<string, GraphNode>,
  rootNodeIds: ReadonlySet<string>,
  showFunctions: boolean,
  selectedNodeId?: string | null,
): Set<string> {
  const expanded = new Set(rootNodeIds);
  const queue = [...rootNodeIds];
  // A search selection is an explicit request to reveal this symbol.
  // Keep it visible even when the graph lacks a "contains" edge from its file.
  if (selectedNodeId) {
    const selected = nodesById.get(selectedNodeId);
    if (
      selected
      && (selected.type === "class" || (showFunctions && selected.type === "function"))
    ) {
      expanded.add(selectedNodeId);
    }
  }
  const childrenByParent = new Map<string, string[]>();

  // Index containment once so traversal is O(V + E), rather than scanning
  // every edge again for each visited node.
  for (const edge of edges) {
    if (edge.type !== "contains") continue;
    const children = childrenByParent.get(edge.source) ?? [];
    children.push(edge.target);
    childrenByParent.set(edge.source, children);
  }

  const visited = new Set(queue);
  for (let index = 0; index < queue.length; index++) {
    const parentId = queue[index];
    for (const childId of childrenByParent.get(parentId) ?? []) {
      if (visited.has(childId)) continue;
      visited.add(childId);
      const child = nodesById.get(childId);
      if (!child) continue;
      if (child.type === "class" || (showFunctions && child.type === "function")) {
        expanded.add(child.id);
      }
      // Traverse intermediary containment nodes too, so top-level and nested
      // functions remain discoverable even when no class exists between them.
      queue.push(child.id);
    }
  }

  return expanded;
}

/**
 * Class detail preserves files and classes, with optional function expansion.
 */
export function filterClassDetailNodes(
  nodes: GraphNode[],
  showFunctions: boolean,
): GraphNode[] {
  return nodes.filter((node) =>
    node.type === "file"
    || node.type === "class"
    || (showFunctions && node.type === "function"),
  );
}

/**
 * Build the graph used for cross-layer portal aggregation.
 * Node categories/types/complexity and edge categories are applied to both
 * endpoints before any cross-layer connection is counted.
 */
export function filterLayerConnectionsGraph(
  graph: KnowledgeGraph,
  filters: FilterState,
  categoryFilters: Record<NodeCategory, boolean>,
): KnowledgeGraph {
  const filtered = filterKnowledgeGraph(graph, filters, categoryFilters, false);
  return {
    ...filtered,
    layers: filtered.layers.filter((layer) =>
      matchesLayerFilter(layer.id, filters.layerIds),
    ),
  };
}
