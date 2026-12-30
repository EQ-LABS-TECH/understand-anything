#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";
import { mergeDesignGraph } from "@understand-anything/core/figma";
import { resolveUaPath } from "../../hooks/ua-data-path.mjs";
import {
  isValidDesignManifest,
  loadAnalysisBatches,
} from "./figma-merge-helpers.mjs";

const [, , projectRoot] = process.argv;
const interDir = resolveUaPath(projectRoot, "intermediate");
let manifest;
try {
  manifest = JSON.parse(readFileSync(resolveUaPath(projectRoot, "intermediate", "scan-manifest.json"), "utf8"));
} catch (error) {
  console.error("Merge failed: scan-manifest.json is missing or invalid:", error.message);
  process.exit(1);
}
if (!isValidDesignManifest(manifest)) {
  console.error("Merge failed: scan-manifest.json must contain project, nodes[], and edges[].");
  process.exit(1);
}
const analyses = loadAnalysisBatches(interDir);

const result = mergeDesignGraph(
  { nodes: manifest.nodes, edges: manifest.edges },
  analyses,
  manifest.project,
);
if (!result.success || !result.data) {
  console.error("Merge failed:", result.fatal ?? "unknown error");
  process.exit(1);
}

const graphPath = resolveUaPath(projectRoot, "knowledge-graph.json");
const metaPath = resolveUaPath(projectRoot, "meta.json");
const verifiedGraphPath = resolveUaPath(projectRoot, "knowledge-graph.json");
const verifiedMetaPath = resolveUaPath(projectRoot, "meta.json");
writeFileSync(verifiedGraphPath, JSON.stringify(result.data, null, 2));
writeFileSync(verifiedMetaPath, JSON.stringify({
  lastAnalyzedAt: new Date().toISOString(),
  gitCommitHash: "",
  figmaVersion: manifest.figmaVersion ?? "",
  version: "1.0.0",
  analyzedFiles: result.data.nodes.length,
}, null, 2));

console.error(
  `Design graph: ${result.data.nodes.length} nodes, ${result.data.edges.length} edges, ` +
  `${result.data.layers.length} layers, ${result.data.tour.length} tour steps`,
);
for (const issue of result.issues) {
  if (issue.level !== "auto-corrected") console.error(`[${issue.level}] ${issue.message}`);
}
