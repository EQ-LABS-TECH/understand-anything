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

export function filterEdgesByCategory(
  edges: GraphEdge[],
  filters: FilterState,
): GraphEdge[] {
  return edges.filter((edge) => matchesEdgeFilters(edge, filters));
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
  hasFiles: boolean;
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
  activeFilters?: FilterState,
  categoryFilters?: Record<NodeCategory, boolean>,
): LayerCodeSymbolAvailability {
  if (!graph) return { hasFiles: false, hasClasses: false, hasFunctions: false };

  const hasLayerScope = layerId !== null || (selectedLayerIds !== undefined && selectedLayerIds.size > 0);
  const eligibleByFilter = (node: GraphNode) =>
    !activeFilters || !categoryFilters || matchesNodeFilters(node, activeFilters, categoryFilters);

  // In an unscoped project overview, availability is project-wide. Do not
  // require containment edges: legacy/partial graphs may still expose symbols.
  if (!hasLayerScope) {
    const eligible = graph.nodes.filter(eligibleByFilter);
    return {
      hasFiles: eligible.some((node) => node.type === "file"),
      hasClasses: eligible.some((node) => node.type === "class"),
      hasFunctions: eligible.some((node) => node.type === "function"),
    };
  }

  const selectedLayers = layerId
    ? graph.layers.filter((layer) => layer.id === layerId)
    : graph.layers.filter((layer) => selectedLayerIds?.has(layer.id));
  const roots = new Set(selectedLayers.flatMap((layer) => layer.nodeIds));
  if (roots.size === 0) return { hasFiles: false, hasClasses: false, hasFunctions: false };

  const nodesById = new Map(graph.nodes.map((node) => [node.id, node]));
  const expanded = expandCodeHierarchyNodeIds(graph.edges, nodesById, roots, true);
  const eligible = graph.nodes.filter((node) => expanded.has(node.id) && eligibleByFilter(node));
  return {
    hasFiles: eligible.some((node) => node.type === "file"),
    hasClasses: eligible.some((node) => node.type === "class"),
    hasFunctions: eligible.some((node) => node.type === "function"),
  };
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


/** Return the selected symbol and same-type symbols connected by a direct graph edge. */
export function getRelatedSymbolNodeIds(
  edges: GraphEdge[],
  nodesById: ReadonlyMap<string, GraphNode>,
  selectedNodeId: string,
  symbolType: "class" | "function",
): Set<string> {
  const selected = nodesById.get(selectedNodeId);
  if (!selected || selected.type !== symbolType) return new Set();

  const related = new Set<string>([selectedNodeId]);
  for (const edge of edges) {
    if (edge.source !== selectedNodeId && edge.target !== selectedNodeId) continue;
    const neighborId = edge.source === selectedNodeId ? edge.target : edge.source;
    if (nodesById.get(neighborId)?.type === symbolType) related.add(neighborId);
  }
  return related;
}

/** Return a selected node and every node connected to it by one direct graph edge. */
export function getRelatedNodeIds(
  edges: GraphEdge[],
  nodesById: ReadonlyMap<string, GraphNode>,
  selectedNodeId: string,
): Set<string> {
  if (!nodesById.has(selectedNodeId)) return new Set();

  const related = new Set<string>([selectedNodeId]);
  for (const edge of edges) {
    if (edge.source === selectedNodeId && nodesById.has(edge.target)) {
      related.add(edge.target);
    } else if (edge.target === selectedNodeId && nodesById.has(edge.source)) {
      related.add(edge.source);
    }
  }
  return related;
}

/** Return the selected file and files connected to it by a direct graph edge. */
export function getRelatedFileNodeIds(
  edges: GraphEdge[],
  nodesById: ReadonlyMap<string, GraphNode>,
  selectedFileId: string,
): Set<string> {
  const selected = nodesById.get(selectedFileId);
  if (!selected || selected.type !== "file") return new Set();

  const related = new Set<string>([selectedFileId]);
  for (const edge of edges) {
    if (edge.source !== selectedFileId && edge.target !== selectedFileId) continue;
    const neighborId = edge.source === selectedFileId ? edge.target : edge.source;
    if (nodesById.get(neighborId)?.type === "file") related.add(neighborId);
  }
  return related;
}
