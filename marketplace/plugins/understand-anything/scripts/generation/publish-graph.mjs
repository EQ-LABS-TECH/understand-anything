#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { publishGeneration, pruneGenerations } from "@understand-anything/core";

function required(name) {
  const value = process.env[name];
  if (!value?.trim()) throw new Error(`Missing required environment variable: ${name}`);
  return value.trim();
}

const projectRoot = resolve(process.env.GITHUB_WORKSPACE ?? process.cwd());
const graphPath = resolve(projectRoot, process.env.UA_GRAPH_PATH ?? ".ua/knowledge-graph.json");
const graph = JSON.parse(await readFile(graphPath, "utf8"));
const startedAt = process.env.UA_ANALYSIS_STARTED_AT ?? new Date().toISOString();
const completedAt = new Date().toISOString();
const trigger = process.env.GITHUB_EVENT_NAME ?? "manual";

if (!["push", "workflow_dispatch", "schedule", "manual"].includes(trigger)) {
  throw new Error(`Unsupported generation trigger: ${trigger}`);
}

const manifest = publishGeneration(projectRoot, graph, {
  repository: required("GITHUB_REPOSITORY"),
  requestedRef: required("UA_SOURCE_REF"),
  commitSha: required("UA_SOURCE_SHA"),
  analyzerVersion: required("UA_ANALYZER_VERSION"),
  schemaVersion: graph.version,
  trigger,
  mode: process.env.UA_ANALYSIS_MODE === "incremental" ? "incremental" : "full",
  startedAt,
  completedAt,
});

const retention = Number.parseInt(process.env.UA_GENERATION_RETENTION ?? "50", 10);
const removed = pruneGenerations(projectRoot, retention);

process.stdout.write(JSON.stringify({
  manifest,
  removedGenerations: removed,
}, null, 2) + "\n");
