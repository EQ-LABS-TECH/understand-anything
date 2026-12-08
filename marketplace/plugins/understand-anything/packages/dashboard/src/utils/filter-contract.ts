/**
 * Shared filter-selection contract.
 *
 * An empty selection is neutral (Any). A non-empty selection matches only
 * selected values. Callers compose independent filter groups with AND.
 */
export function isAnySelection<T>(selected: ReadonlySet<T>): boolean {
  return selected.size === 0;
}

export function matchesSelection<T>(
  value: T,
  selected: ReadonlySet<T>,
): boolean {
  return isAnySelection(selected) || selected.has(value);
}

export function matchesOptionalSelection<T>(
  value: T | null | undefined,
  selected: ReadonlySet<T>,
): boolean {
  return isAnySelection(selected) || (value != null && selected.has(value));
}
