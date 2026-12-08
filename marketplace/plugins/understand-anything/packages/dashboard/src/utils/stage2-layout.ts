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
