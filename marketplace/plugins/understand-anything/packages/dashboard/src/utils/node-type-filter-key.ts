export function createNodeTypeFilterKey(filters: object): string {
  return Object.entries(filters)
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([type, enabled]) => `${type}:${enabled}`)
    .join("\n");
}
