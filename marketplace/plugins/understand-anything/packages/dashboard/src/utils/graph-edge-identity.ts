type GraphEdgeIdentity = {
  source: string;
  target: string;
  type: string;
  [key: string]: unknown;
};

function stableValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stableValue);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.keys(value).sort().map((key) => [
        key,
        stableValue((value as Record<string, unknown>)[key]),
      ]),
    );
  }
  return value;
}

/** Collision-free identity for a graph edge, including metadata. */
export function graphEdgeIdentityKey<T extends GraphEdgeIdentity>(edge: T): string {
  const metadata = Object.fromEntries(
    Object.entries(edge)
      .filter(([key]) => !["source", "target", "type"].includes(key))
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, value]) => [key, stableValue(value)]),
  );
  return JSON.stringify([edge.source, edge.type, edge.target, metadata]);
}
