import type { GraphNode, GraphEdge } from "@understand-anything/core/types";
import type { FilterState, NodeType, Complexity, EdgeCategory } from "../store";
import { EDGE_CATEGORY_MAP } from "../store";
import { isAnySelection, matchesOptionalSelection, matchesSelection } from "./filter-contract";

/**
 * Filter nodes based on active filters.
 *
 * Pass `nodeIdToLayerIds` from the store (precomputed once on `setGraph`)
 * so the layer-membership check is O(1) per node. The previous shape took
 * `Layer[]` and ran `layer.nodeIds.includes(node.id)` per node-per-layer,
 * which was O(N × L × K) and dominated export time on large graphs (#102).
 *
 * Membership semantics are any-layer-wins, matching the prior shape: a
 * node in L1 and L2 with only L2 selected passes. The store's other
 * index, `nodeIdToLayerId`, is first-wins and is for navigation, not
 * filtering — using it here would silently drop multi-layer nodes whose
 * first declared layer isn't selected.
 */
export function filterNodes(
  nodes: GraphNode[],
  nodeIdToLayerIds: Map<string, Set<string>>,
  filters: FilterState,
): GraphNode[] {
  const hasLayerFilter = !isAnySelection(filters.layerIds);
  return nodes.filter((node) => {
    // Filter by node type
    if (!matchesSelection(node.type as NodeType, filters.nodeTypes)) {
      return false;
    }

    // Filter by complexity
    if (
      !matchesOptionalSelection(node.complexity as Complexity | undefined, filters.complexities)
    ) {
      return false;
    }

    // Architectural responsibility and test strategy are independent of node type.
    if (!matchesOptionalSelection(node.architectureCategory, filters.architectureCategories)) {
      return false;
    }
    if (!matchesOptionalSelection(node.testContext, filters.testContexts)) {
      return false;
    }

    // Filter by layer (if any layers are selected)
    if (hasLayerFilter) {
      const layerIds = nodeIdToLayerIds.get(node.id);
      if (!layerIds) return false;
      let inSelected = false;
      for (const lid of layerIds) {
        if (filters.layerIds.has(lid)) {
          inSelected = true;
          break;
        }
      }
      if (!inSelected) return false;
    }

    return true;
  });
}

/**
 * Filter edges based on visible nodes and active edge category filters
 */
export function filterEdges(
  edges: GraphEdge[],
  visibleNodeIds: Set<string>,
  filters: FilterState,
): GraphEdge[] {
  return edges.filter((edge) => {
    // Only keep edges between visible nodes
    if (!visibleNodeIds.has(edge.source) || !visibleNodeIds.has(edge.target)) {
      return false;
    }

    // Filter by edge category
    const edgeCategory = getEdgeCategory(edge.type);
    if (!matchesOptionalSelection(edgeCategory, filters.edgeCategories)) {
      return false;
    }

    return true;
  });
}

/**
 * Determine which category an edge type belongs to
 */
// Reverse index (edge type → category), built once at module load. Replaces a
// per-edge linear scan over every category's type array — `getEdgeCategory`
// runs for every edge in `filterEdges`. First category wins, matching the
// original `Object.entries` scan order.
const EDGE_TYPE_TO_CATEGORY: Map<string, EdgeCategory> = (() => {
  const m = new Map<string, EdgeCategory>();
  for (const [category, types] of Object.entries(EDGE_CATEGORY_MAP)) {
    for (const t of types) {
      if (!m.has(t)) m.set(t, category as EdgeCategory);
    }
  }
  return m;
})();

function getEdgeCategory(edgeType: string): EdgeCategory | null {
  return EDGE_TYPE_TO_CATEGORY.get(edgeType) ?? null;
}
