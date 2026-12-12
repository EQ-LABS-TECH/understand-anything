export interface SelectionViewportState {
  selectedNodeId: string | null;
  navigationLevel: string;
  activeLayerId: string | null;
  detailLevel: string;
  showFunctionsInClassView: boolean;
  projectSymbolViewActive: boolean;
  layerFilterKey: string;
  nodeTypeFilterKey: string;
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
    && previous.nodeTypeFilterKey === current.nodeTypeFilterKey;
}
