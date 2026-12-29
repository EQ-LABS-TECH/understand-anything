export interface SelectionViewportState {
  selectedNodeId: string | null;
  navigationLevel: string;
  activeLayerId: string | null;
  detailLevel: string;
  showFunctionsInClassView: boolean;
  projectSymbolViewActive: boolean;
  layerFilterKey: string;
  nodeTypeFilterKey: string;
  graphFilterKey: string;
}

/**
 * A cleared selection should restore the graph viewport only when the
 * surrounding graph projection has not changed. Navigation and filter
 * transitions already request their own fit.
 */
export function shouldRefitAfterSelectionCleared(
  previous: SelectionViewportState,
  current: SelectionViewportState,
): boolean {
  return previous.selectedNodeId !== null
    && current.selectedNodeId === null
    && previous.navigationLevel === current.navigationLevel
    && previous.activeLayerId === current.activeLayerId
    && previous.detailLevel === current.detailLevel
    && previous.showFunctionsInClassView === current.showFunctionsInClassView
    && previous.projectSymbolViewActive === current.projectSymbolViewActive
    && previous.layerFilterKey === current.layerFilterKey
    && previous.nodeTypeFilterKey === current.nodeTypeFilterKey
    && previous.graphFilterKey === current.graphFilterKey;
}

export interface SelectionViewportEdge {
  source: string;
  target: string;
}

/**
 * A selected file is framed together with its directly connected visible
 * nodes. Other node types retain the single-node focus behavior.
 */
export function getSelectionFitNodeIds(
  selectedNodeId: string | null,
  selectedNodeType: string | undefined,
  edges: readonly SelectionViewportEdge[],
  visibleNodeIds?: ReadonlySet<string>,
): string[] {
  if (!selectedNodeId) return [];

  const related = new Set<string>([selectedNodeId]);
  if (selectedNodeType !== "file") return [...related];

  for (const edge of edges) {
    if (edge.source === selectedNodeId && (!visibleNodeIds || visibleNodeIds.has(edge.target))) {
      related.add(edge.target);
    } else if (edge.target === selectedNodeId && (!visibleNodeIds || visibleNodeIds.has(edge.source))) {
      related.add(edge.source);
    }
  }

  return [...related];
}
