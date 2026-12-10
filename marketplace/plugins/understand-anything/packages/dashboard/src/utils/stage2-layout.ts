/**
 * Returns whether any currently expanded container is still waiting for its
 * Stage 2 child layout. Stale expansion IDs from another topology are ignored.
 */
export function hasPendingStage2Layouts<T>(
  containerIds: readonly string[],
  expandedContainers: ReadonlySet<string>,
  containerLayoutCache: ReadonlyMap<string, T>,
): boolean {
  return containerIds.some(
    (containerId) =>
      expandedContainers.has(containerId) && !containerLayoutCache.has(containerId),
  );
}


/**
 * Returns true only when the committed Stage 1 result belongs to the current
 * structural input and layout revision. This closes the render/effect gap in
 * which the previous topology can still report a ready layout.
 */
export function isLayoutResultCurrent<T>(
  currentInput: T | null,
  committedInput: T | null,
  currentRevision: number,
  committedRevision: number,
): boolean {
  return currentInput === committedInput && currentRevision === committedRevision;
}
