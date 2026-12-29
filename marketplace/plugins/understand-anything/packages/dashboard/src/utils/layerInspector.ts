import type { GraphEdge, GraphNode, KnowledgeGraph, Layer } from "@understand-anything/core/types";

export interface LayerTypeCount {
  type: GraphNode["type"];
  count: number;
  percentage: number;
}

export interface LayerContentCounts {
  files: number;
  classes: number;
  functions: number;
}

export interface LayerInspectorRelationship {
  edge: GraphEdge;
  node: GraphNode;
  direction: "outgoing" | "incoming";
  scope: "internal" | "external";
}

export interface LayerInspectorData {
  nodes: GraphNode[];
  typeCounts: LayerTypeCount[];
  contentCounts: LayerContentCounts;
  relationships: LayerInspectorRelationship[];
}

export function buildLayerInspectorData(
  layer: Layer,
  graph: KnowledgeGraph,
): LayerInspectorData {
  const nodesById = new Map(graph.nodes.map((node) => [node.id, node]));
  const layerNodeIds = new Set(layer.nodeIds);
  const resolvedIds = new Set<string>();
  const nodes = layer.nodeIds.flatMap((id) => {
    const node = nodesById.get(id);
    if (!node || resolvedIds.has(id)) return [];
    resolvedIds.add(id);
    return [node];
  });

  const counts = new Map<GraphNode["type"], number>();
  for (const node of nodes) {
    counts.set(node.type, (counts.get(node.type) ?? 0) + 1);
  }

  const total = nodes.length;
  const typeCounts = [...counts.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([type, count]) => ({
      type,
      count,
      percentage: total === 0 ? 0 : (count / total) * 100,
    }));

  // A layer commonly contains file nodes only. Include their nested definitions
  // by following "contains" edges so the summary reflects the code inside them.
  const containedNodes = new Map<string, GraphNode>();
  const containsBySource = new Map<string, string[]>();
  for (const edge of graph.edges) {
    if (edge.type !== "contains") continue;
    const children = containsBySource.get(edge.source) ?? [];
    children.push(edge.target);
    containsBySource.set(edge.source, children);
  }
  const pendingIds = nodes.map((node) => node.id);
  const visitedIds = new Set(pendingIds);

  while (pendingIds.length > 0) {
    const parentId = pendingIds.pop()!;
    for (const childId of containsBySource.get(parentId) ?? []) {
      if (visitedIds.has(childId)) continue;
      const child = nodesById.get(childId);
      if (!child) continue;
      visitedIds.add(child.id);
      containedNodes.set(child.id, child);
      pendingIds.push(child.id);
    }
  }

  const allLayerContentNodes = [...nodes, ...containedNodes.values()];
  const contentCounts: LayerContentCounts = {
    files: nodes.filter((node) => node.type === "file").length,
    classes: allLayerContentNodes.filter((node) => node.type === "class").length,
    functions: allLayerContentNodes.filter((node) => node.type === "function").length,
  };

  const relationships = graph.edges.flatMap((edge) => {
    const source = nodesById.get(edge.source);
    const target = nodesById.get(edge.target);
    if (!source || !target) return [];

    const sourceInLayer = layerNodeIds.has(edge.source) && resolvedIds.has(edge.source);
    const targetInLayer = layerNodeIds.has(edge.target) && resolvedIds.has(edge.target);
    if (!sourceInLayer && !targetInLayer) return [];

    return [{
      edge,
      node: sourceInLayer ? target : source,
      direction: sourceInLayer ? "outgoing" as const : "incoming" as const,
      scope: sourceInLayer && targetInLayer ? "internal" as const : "external" as const,
    }];
  });

  return { nodes, typeCounts, contentCounts, relationships };
}
