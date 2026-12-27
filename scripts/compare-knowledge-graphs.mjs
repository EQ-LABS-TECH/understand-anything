

import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { createHash } from "node:crypto";

const USAGE = `Usage:
  node scripts/compare-knowledge-graphs.mjs --baseline <ci-graph.json> --candidate <ai-graph.json> [--output <report.json>]

Compara dos KnowledgeGraph por identidad semántica. No modifica los grafos de entrada.
`;

function parseArgs(args) {
  const options = {};
  for (let index = 0; index < args.length; index += 1) {
    const key = args[index];
    if (key === "--help" || key === "-h") return { help: true };
    if (!["--baseline", "--candidate", "--output"].includes(key)) {
      throw new Error(`Argumento desconocido: ${key}`);
    }
    const value = args[index + 1];
    if (!value || value.startsWith("--")) throw new Error(`Falta el valor de ${key}`);
    options[key.slice(2)] = value;
    index += 1;
  }
  if (!options.baseline || !options.candidate) {
    throw new Error("Se requieren --baseline y --candidate.");
  }
  return options;
}

async function readGraph(path, label) {
  let source;
  try {
    source = await readFile(resolve(path), "utf8");
  } catch (error) {
    throw new Error(`No se pudo leer ${label} "${path}": ${error.message}`, { cause: error });
  }

  let graph;
  try {
    graph = JSON.parse(source);
  } catch (error) {
    throw new Error(`${label} no contiene JSON válido: ${error.message}`, { cause: error });
  }
  if (!graph || typeof graph !== "object" || Array.isArray(graph)) {
    throw new Error(`${label} debe ser un objeto JSON.`);
  }
  for (const field of ["project", "nodes", "edges", "layers", "tour"]) {
    if (field === "project") {
      if (!graph.project || typeof graph.project !== "object" || Array.isArray(graph.project)) {
        throw new Error(`${label}.project debe ser un objeto.`);
      }
    } else if (!Array.isArray(graph[field])) {
      throw new Error(`${label}.${field} debe ser un array.`);
    }
  }
  return { graph, sha256: createHash("sha256").update(source).digest("hex") };
}

function stable(value) {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, stable(value[key])]));
  }
  return value;
}

function nodeKey(node) {
  const type = String(node.type ?? "").toLowerCase();
  const path = typeof node.filePath === "string" ? node.filePath.replaceAll("\\", "/").replace(/^\.\//, "") : "";
  const qualifiedName = typeof node.qualifiedName === "string" ? node.qualifiedName : "";
  if (path && (qualifiedName || type === "file")) {
    return JSON.stringify([type, path, qualifiedName]);
  }
  if (path && node.name) return JSON.stringify([type, path, String(node.name)]);
  // IDs are intentionally excluded: generators may assign different IDs.
  // For pathless conceptual nodes, the normalized type/name pair is the fallback.
  if (node.name) return JSON.stringify([type, String(node.name).trim().toLowerCase()]);
  return null;
}

function indexBy(items, keyOf, label) {
  const index = new Map();
  const duplicates = [];
  const unkeyed = [];
  for (const item of items) {
    const key = keyOf(item);
    if (!key) {
      unkeyed.push(item?.id ?? item?.name ?? "(sin identidad)");
      continue;
    }
    if (index.has(key)) duplicates.push(key);
    else index.set(key, item);
  }
  return { index, duplicates, unkeyed, label };
}

function ratio(numerator, denominator) {
  return denominator === 0 ? (numerator === 0 ? 1 : 0) : numerator / denominator;
}

function score(baselineKeys, candidateKeys) {
  const baseline = new Set(baselineKeys);
  const candidate = new Set(candidateKeys);
  const matched = [...candidate].filter((key) => baseline.has(key)).length;
  const precision = ratio(matched, candidate.size);
  const recall = ratio(matched, baseline.size);
  const f1 = precision + recall === 0 ? 0 : (2 * precision * recall) / (precision + recall);
  return {
    baseline: baseline.size,
    candidate: candidate.size,
    matched,
    omitted: [...baseline].filter((key) => !candidate.has(key)).length,
    added: [...candidate].filter((key) => !baseline.has(key)).length,
    precision: Number(precision.toFixed(6)),
    recall: Number(recall.toFixed(6)),
    f1: Number(f1.toFixed(6)),
  };
}

function edgeKey(edge, nodeIdentityById) {
  const source = nodeIdentityById.get(edge.source);
  const target = nodeIdentityById.get(edge.target);
  if (!source || !target || !edge.type) return null;
  const metadata = Object.fromEntries(
    Object.entries(edge).filter(([key]) => !["source", "target", "type"].includes(key)),
  );
  return JSON.stringify([source, String(edge.type).toLowerCase(), target, stable(metadata)]);
}

function duplicateIds(items) {
  const seen = new Set();
  const duplicates = [];
  for (const item of items) {
    if (typeof item?.id !== "string" || !item.id) continue;
    if (seen.has(item.id)) duplicates.push(item.id);
    seen.add(item.id);
  }
  return duplicates;
}

function inspectGraph(graph) {
  const ids = new Set(graph.nodes.map((node) => node?.id).filter((id) => typeof id === "string"));
  const nodeIdentities = new Map();
  const invalidNodeIdentity = [];
  for (const node of graph.nodes) {
    const key = nodeKey(node);
    if (typeof node?.id === "string" && key) nodeIdentities.set(node.id, key);
    else invalidNodeIdentity.push(node?.id ?? node?.name ?? "(sin identidad)");
  }

  const danglingEdges = graph.edges
    .filter((edge) => !ids.has(edge?.source) || !ids.has(edge?.target))
    .map((edge) => ({ source: edge?.source, target: edge?.target, type: edge?.type }));
  const danglingLayerReferences = graph.layers.flatMap((layer, index) =>
    (Array.isArray(layer?.nodeIds) ? layer.nodeIds : [])
      .filter((id) => !ids.has(id))
      .map((id) => ({ layer: layer?.id ?? index, nodeId: id })),
  );
  const danglingTourReferences = graph.tour.flatMap((step, index) =>
    (Array.isArray(step?.nodeIds) ? step.nodeIds : [])
      .filter((id) => !ids.has(id))
      .map((id) => ({ step: step?.order ?? index, nodeId: id })),
  );

  return {
    nodeIdentities,
    structural: {
      duplicateNodeIds: duplicateIds(graph.nodes),
      duplicateNodeSemanticKeys: indexBy(graph.nodes, nodeKey, "nodes").duplicates,
      nodesWithoutSemanticIdentity: invalidNodeIdentity,
      danglingEdges,
      danglingLayerReferences,
      danglingTourReferences,
    },
  };
}

function compareGraphs(baseline, candidate, baselineSha256, candidateSha256) {
  const baselineInspection = inspectGraph(baseline);
  const candidateInspection = inspectGraph(candidate);
  const baselineNodes = indexBy(baseline.nodes, nodeKey, "baseline.nodes");
  const candidateNodes = indexBy(candidate.nodes, nodeKey, "candidate.nodes");

  const baselineNodeKeys = [...baselineNodes.index.keys()];
  const candidateNodeKeys = [...candidateNodes.index.keys()];
  const nodeMetrics = score(baselineNodeKeys, candidateNodeKeys);

  const commonNodeKeys = baselineNodeKeys.filter((key) => candidateNodes.index.has(key));
  const nodeAttributeDifferences = commonNodeKeys.flatMap((key) => {
    const left = baselineNodes.index.get(key);
    const right = candidateNodes.index.get(key);
    const fields = ["name", "type", "filePath", "qualifiedName", "summary", "complexity", "architectureCategory", "testContext"];
    const differences = fields.filter((field) => JSON.stringify(stable(left[field])) !== JSON.stringify(stable(right[field])));
    return differences.length ? [{ key, fields: differences }] : [];
  });

  const baselineEdgeKeys = baseline.edges.map((edge) => edgeKey(edge, baselineInspection.nodeIdentities)).filter(Boolean);
  const candidateEdgeKeys = candidate.edges.map((edge) => edgeKey(edge, candidateInspection.nodeIdentities)).filter(Boolean);
  const edgeMetrics = score(baselineEdgeKeys, candidateEdgeKeys);

  const baselineCommit = baseline.project.gitCommitHash ?? null;
  const candidateCommit = candidate.project.gitCommitHash ?? null;
  return {
    schema: "ua-graph-comparison/v1",
    generatedAt: new Date().toISOString(),
    baseline: {
      sha256: baselineSha256,
      commit: baselineCommit,
      version: baseline.version ?? null,
      kind: baseline.kind ?? null,
      nodes: baseline.nodes.length,
      edges: baseline.edges.length,
    },
    candidate: {
      sha256: candidateSha256,
      commit: candidateCommit,
      version: candidate.version ?? null,
      kind: candidate.kind ?? null,
      nodes: candidate.nodes.length,
      edges: candidate.edges.length,
    },
    comparability: {
      sameSourceCommit: Boolean(baselineCommit && candidateCommit && baselineCommit === candidateCommit),
      sameGraphKind: (baseline.kind ?? "codebase") === (candidate.kind ?? "codebase"),
      note: "La coincidencia de commit y kind debe verificarse antes de interpretar las métricas como comparación controlada.",
    },
    metrics: {
      nodes: nodeMetrics,
      edges: edgeMetrics,
      nodeAttributeDifferences,
    },
    structure: {
      baseline: baselineInspection.structural,
      candidate: candidateInspection.structural,
      candidateEdgesWithoutComparableEndpoints: candidate.edges.length - candidateEdgeKeys.length,
    },
    limitations: [
      "La identidad semántica usa type + filePath + qualifiedName; recurre a type + filePath + name o type + name cuando faltan campos.",
      "Las métricas no sustituyen validateGraph de Core ni certifican por sí solas la validez del esquema.",
      "Las diferencias de atributos se informan solo para nodos emparejados y no se agregan a la puntuación F1.",
      "La identidad de relaciones usa origen, tipo, destino y el contenido normalizado de la arista; diferencias de metadatos se contabilizan como relaciones distintas.",
    ],
  };
}

async function main() {
  let options;
  try {
    options = parseArgs(process.argv.slice(2));
  } catch (error) {
    process.stderr.write(`Error: ${error.message}\n\n${USAGE}`);
    process.exitCode = 2;
    return;
  }
  if (options.help) {
    process.stdout.write(USAGE);
    return;
  }

  try {
    const [baseline, candidate] = await Promise.all([
      readGraph(options.baseline, "baseline"),
      readGraph(options.candidate, "candidate"),
    ]);
    const report = compareGraphs(
      baseline.graph,
      candidate.graph,
      baseline.sha256,
      candidate.sha256,
    );
    const output = `${JSON.stringify(report, null, 2)}\n`;

    if (options.output) {
      await writeFile(resolve(options.output), output, "utf8");
      process.stdout.write(`Reporte escrito: ${options.output}\n`);
    } else {
      process.stdout.write(output);
    }
    process.stdout.write(
      `Nodos F1: ${report.metrics.nodes.f1} | Relaciones F1: ${report.metrics.edges.f1}\n`,
    );
  } catch (error) {
    process.stderr.write(`Error: ${error.message}\n`);
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await main();
}

export { compareGraphs, edgeKey, nodeKey, parseArgs };
