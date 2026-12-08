/**
 * The domain canvas may fit its viewport only after the current ELK layout
 * has been committed and React Flow has measured every rendered node.
 */
export function isDomainGraphViewportReady(
  layoutReady: boolean,
  nodeCount: number,
  nodesInitialized: boolean,
): boolean {
  return layoutReady && nodeCount > 0 && nodesInitialized;
}
