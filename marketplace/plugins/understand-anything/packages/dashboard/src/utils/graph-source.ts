export type GraphSource = "local" | "remote";

export const DEFAULT_REMOTE_GRAPH_URL =
  "https://eq-labs-tech.github.io/understand-anything/demo/knowledge-graph.json";

/**
 * Resolve a graph-related asset URL for the selected source.
 *
 * The remote URL must point directly to knowledge-graph.json; sibling assets
 * (domain graph, metadata, and overlays) are resolved beside that file.
 */
export function resolveGraphAssetUrl(
  fileName: string,
  source: GraphSource,
  token: string | null,
  remoteGraphUrl?: string,
): string {
  if (source === "remote") {
    const graphUrl = new URL(remoteGraphUrl?.trim() || DEFAULT_REMOTE_GRAPH_URL);
    if (graphUrl.protocol !== "https:" && graphUrl.protocol !== "http:") {
      throw new Error("Remote graph URL must use HTTP or HTTPS");
    }
    return new URL(fileName, graphUrl).toString();
  }

  const path = `/${fileName}`;
  return token ? `${path}?token=${encodeURIComponent(token)}` : path;
}
