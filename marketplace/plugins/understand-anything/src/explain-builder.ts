import type {
  KnowledgeGraph,
  GraphNode,
  GraphEdge,
  Layer,
} from "@understand-anything/core";

export interface ExplainContext {
  projectName: string;
  path: string;
  targetNode: GraphNode | null;
  childNodes: GraphNode[];
  connectedNodes: GraphNode[];
  relevantEdges: GraphEdge[];
  layers: Layer[];
  truncatedNodes: boolean;
  truncatedEdges: boolean;
}

/**
 * Build a context for explaining a specific file or function.
 * Supports file paths ("src/auth.ts") and path:function ("src/auth.ts:login").
 */
export function buildExplainContext(
  graph: KnowledgeGraph,
  path: string,
  maxNodes = 100,
  maxEdges = 250,
): ExplainContext {
  const { nodes, edges, layers } = graph;

  let targetNode: GraphNode | null = null;

  // Check for path:function format (e.g. "src/auth.ts:login")
  const colonIdx = path.lastIndexOf(":");
  if (colonIdx > 0 && !path.includes("://")) {
    const filePath = path.slice(0, colonIdx);
    const funcName = path.slice(colonIdx + 1);
    targetNode =
      nodes.find(
        (n) => n.filePath === filePath && n.name === funcName,
      ) ?? null;
  }

  // Fall back to file path match
  if (!targetNode) {
    targetNode = nodes.find((n) => n.filePath === path) ?? null;
  }

  if (!targetNode) {
    return {
      projectName: graph.project.name,
      path,
      targetNode: null,
      childNodes: [],
      connectedNodes: [],
      relevantEdges: [],
      layers: [],
      truncatedNodes: false,
      truncatedEdges: false,
    };
  }

  // Find child nodes (contained by this node via "contains" edges)
  const childIds = new Set(edges.filter((edge) => edge.source === targetNode!.id && edge.type === "contains").map((edge) => edge.target));
  const allChildNodes = nodes.filter((node) => childIds.has(node.id));
  const childNodes = allChildNodes.slice(0, maxNodes);
  let truncatedNodes = allChildNodes.length > childNodes.length;

  const allRelatedIds = new Set([
    targetNode.id,
    ...childNodes.map((n) => n.id),
  ]);

  // Find connected nodes (1-hop neighbors, excluding children and self)
  const connectedIds = new Set<string>();
  const relevantEdges: GraphEdge[] = [];
  let truncatedEdges = false;
  const remainingNodes = Math.max(0, maxNodes - childNodes.length);
  for (const edge of edges) {
    if (!allRelatedIds.has(edge.source) && !allRelatedIds.has(edge.target)) continue;
    if (relevantEdges.length < maxEdges) relevantEdges.push(edge);
    else truncatedEdges = true;
    const neighbour = allRelatedIds.has(edge.source) ? edge.target : edge.source;
    if (allRelatedIds.has(neighbour) || connectedIds.has(neighbour)) continue;
    if (connectedIds.size < remainingNodes) connectedIds.add(neighbour);
    else truncatedNodes = true;
  }
  const connectedNodes = nodes.filter((n) => connectedIds.has(n.id));

  const matchingLayers = layers.filter((layer) => layer.nodeIds.includes(targetNode!.id));
  const matchedLayers = matchingLayers.slice(0, maxNodes);
  if (matchingLayers.length > matchedLayers.length) truncatedNodes = true;

  return {
    projectName: graph.project.name,
    path,
    targetNode,
    childNodes,
    connectedNodes,
    relevantEdges,
    layers: matchedLayers,
    truncatedNodes,
    truncatedEdges,
  };
}

/**
 * Format the explain context as a structured prompt for LLM consumption.
 */
export function formatExplainPrompt(ctx: ExplainContext): string {
  if (!ctx.targetNode) {
    return [
      `# Component Not Found`,
      ``,
      `The path "${ctx.path}" was not found in the knowledge graph for ${ctx.projectName}.`,
      ``,
      `Possible reasons:`,
      `- The file hasn't been analyzed yet — try running /understand first`,
      `- The path may be different in the graph — check the exact file path`,
      `- The file may have been deleted or renamed since the last analysis`,
    ].join("\n");
  }

  const { targetNode, childNodes, connectedNodes, relevantEdges, layers } = ctx;
  const lines: string[] = [];

  lines.push(`# Deep Dive: ${targetNode.name}`);
  lines.push("");
  lines.push(
    `**Type:** ${targetNode.type} | **Complexity:** ${targetNode.complexity}`,
  );
  if (targetNode.filePath)
    lines.push(`**File:** \`${targetNode.filePath}\``);
  if (targetNode.lineRange)
    lines.push(
      `**Lines:** ${targetNode.lineRange[0]}-${targetNode.lineRange[1]}`,
    );
  lines.push("");
  lines.push(`**Summary:** ${targetNode.summary}`);
  lines.push("");

  if (layers.length > 0) {
    lines.push("## Architectural Layers");
    for (const layer of layers) {
      lines.push(`- **${layer.name}:** ${layer.description}`);
    }
    lines.push("");
  }

  if (childNodes.length > 0) {
    lines.push("## Internal Components");
    for (const child of childNodes) {
      lines.push(`- **${child.name}** (${child.type}): ${child.summary}`);
    }
    lines.push("");
  }

  if (connectedNodes.length > 0) {
    lines.push("## Connected Components");
    for (const node of connectedNodes) {
      lines.push(`- **${node.name}** (${node.type}): ${node.summary}`);
    }
    lines.push("");
  }

  if (relevantEdges.length > 0) {
    const nodeMap = new Map(
      [...[targetNode], ...childNodes, ...connectedNodes].map((n) => [
        n.id,
        n,
      ]),
    );
    lines.push("## Relationships");
    for (const edge of relevantEdges) {
      if (edge.type === "contains") continue;
      const src = nodeMap.get(edge.source)?.name ?? edge.source;
      const tgt = nodeMap.get(edge.target)?.name ?? edge.target;
      const desc = edge.description ? ` — ${edge.description}` : "";
      lines.push(`- ${src} --[${edge.type}]--> ${tgt}${desc}`);
    }
    lines.push("");
  }

  if (targetNode.languageNotes) {
    lines.push("## Language Notes");
    lines.push(targetNode.languageNotes);
    lines.push("");
  }

  if (ctx.truncatedNodes || ctx.truncatedEdges) {
    lines.push("## Context limits");
    if (ctx.truncatedNodes) lines.push("- Related-node limit reached.");
    if (ctx.truncatedEdges) lines.push("- Relationship limit reached.");
    lines.push("Narrow the target or raise maxNodes/maxEdges to inspect more context.");
    lines.push("");
  }
  lines.push("## Instructions");
  lines.push("Provide a thorough explanation of this component:");
  lines.push("1. What it does and why it exists in the project");
  lines.push("2. How data flows through it (inputs, processing, outputs)");
  lines.push("3. How it interacts with connected components");
  lines.push("4. Any patterns, idioms, or design decisions worth noting");
  lines.push("5. Potential gotchas or areas of complexity");
  lines.push("");

  return lines.join("\n");
}
