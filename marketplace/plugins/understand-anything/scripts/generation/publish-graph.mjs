#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { resolve, basename, dirname, join, relative } from "node:path";
import { writeFileSync } from "node:fs";
import { assertNoSymlinkComponents } from "../../hooks/ua-data-path.mjs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  publishGeneration,
  pruneGenerations,
  loadLatestGeneration,
  resolveUaDir,
  resolveUaPath,
  assertSafeProjectPath,
} from "@understand-anything/core";

function git(args, cwd) {
  try {
    return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return "";
  }
}

function parseGenerationRetention(value) {
  if (value === undefined) return 50;
  if (!/^[1-9][0-9]*$/.test(value)) {
    throw new Error("UA_GENERATION_RETENTION must be a positive decimal integer");
  }
  const retention = Number(value);
  if (!Number.isSafeInteger(retention)) {
    throw new Error("UA_GENERATION_RETENTION must be a safe positive integer");
  }
  return retention;
}

function repositoryIdentity(projectRoot) {
  const configured = process.env.UA_REPOSITORY_ID ?? process.env.GITHUB_REPOSITORY;
  if (configured) return configured;
  const remote = git(["remote", "get-url", "origin"], projectRoot);
  if (remote) {
    const ssh = remote.match(/^git@([^:]+):(.+)$/);
    try {
      const url = ssh ? null : new URL(remote);
      const host = (ssh?.[1] ?? url?.hostname ?? "").toLowerCase();
      const repositoryPath = (ssh?.[2] ?? url?.pathname ?? "")
        .replace(/^\/+|\/+$/g, "")
        .replace(/\.git$/, "");
      if (host && repositoryPath) {
        return host === "github.com" ? repositoryPath : host + "/" + repositoryPath;
      }
    } catch {
      // A malformed remote is not persisted; use the local repository identity.
    }
  }
  return "local:" + basename(projectRoot);
}
const analyzerRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../../../../../");
const analyzerCommitSha = process.env.UA_ANALYZER_COMMIT_SHA || git(["rev-parse", "HEAD"], analyzerRoot);
const projectRoot = resolve(process.env.UA_PROJECT_ROOT ?? process.env.GITHUB_WORKSPACE ?? process.cwd());
const retention = parseGenerationRetention(process.env.UA_GENERATION_RETENTION);
const uaDir = resolveUaDir(projectRoot);
const graphPath = resolve(projectRoot, process.env.UA_GRAPH_PATH ?? ".ua/knowledge-graph.json");
const safeGraphPath = resolveUaPath(projectRoot, relative(uaDir, graphPath));
const graph = JSON.parse(await readFile(safeGraphPath, "utf8"));
const uaDirectory = dirname(safeGraphPath);
const overlayRelativePath = relative(uaDir, join(uaDirectory, "diff-overlay.json"));
const overlayPath = resolveUaPath(projectRoot, overlayRelativePath);
const previousGeneration = loadLatestGeneration(projectRoot);
const completedAt = new Date().toISOString();
const trigger = process.env.GITHUB_EVENT_NAME ?? "manual";
if (!["push", "pull_request", "workflow_dispatch", "schedule", "manual"].includes(trigger)) {
  throw new Error(`Unsupported generation trigger: ${trigger}`);
}

const commitSha = process.env.UA_SOURCE_SHA ?? process.env.GITHUB_SHA
  ?? git(["rev-parse", "HEAD"], projectRoot) ?? graph.project.gitCommitHash;
const requestedRef = process.env.UA_SOURCE_REF ?? process.env.GITHUB_REF_NAME
  ?? git(["branch", "--show-current"], projectRoot) ?? "HEAD";
const packagePath = fileURLToPath(new URL("../../packages/core/package.json", import.meta.url));
const safePackagePath = assertNoSymlinkComponents(packagePath);
const packageJson = JSON.parse(await readFile(safePackagePath, "utf8"));
const manifest = publishGeneration(projectRoot, graph, {
  repository: repositoryIdentity(projectRoot),
  requestedRef: requestedRef || "HEAD",
  commitSha: commitSha || graph.project.gitCommitHash,
  analyzerVersion: process.env.UA_ANALYZER_VERSION ?? packageJson.version,
  analyzerCommitSha,
  schemaVersion: process.env.UA_SCHEMA_VERSION ?? graph.version,
  trigger,
  mode: process.env.UA_ANALYSIS_MODE === "incremental" ? "incremental" : "full",
  startedAt: process.env.UA_ANALYSIS_STARTED_AT ?? graph.project.analyzedAt ?? completedAt,
  completedAt,
});


const changedFiles = previousGeneration
  ? execFileSync("git", [
      "diff",
      "--no-renames",
      "--name-only",
      previousGeneration.manifest.commitSha,
      manifest.commitSha,
      "--",
    ], { cwd: projectRoot, encoding: "utf8" }).split(/\r?\n/).filter(Boolean).sort()
  : [];
const changedFileSet = new Set(changedFiles);
const previousGraph = previousGeneration?.graph;
const changedNodeSet = new Set();
for (const node of [...(previousGraph?.nodes ?? []), ...graph.nodes]) {
  if (typeof node.filePath === "string" && changedFileSet.has(node.filePath)) changedNodeSet.add(node.id);
}
const changedNodeIds = [...changedNodeSet].sort();
const currentNodeIds = new Set(graph.nodes.map((node) => node.id));
const affectedNodeIds = new Set();
for (const edge of [...(previousGraph?.edges ?? []), ...graph.edges]) {
  if (changedNodeSet.has(edge.source) && currentNodeIds.has(edge.target)) affectedNodeIds.add(edge.target);
  if (changedNodeSet.has(edge.target) && currentNodeIds.has(edge.source)) affectedNodeIds.add(edge.source);
}
for (const id of changedNodeSet) affectedNodeIds.delete(id);
const diffOverlay = {
  version: "1.0.0",
  baseCommitSha: previousGeneration?.manifest.commitSha ?? null,
  commitSha: manifest.commitSha,
  generatedAt: completedAt,
  changedFiles,
  changedNodeIds,
  affectedNodeIds: [...affectedNodeIds].sort(),
};
const serializedOverlay = JSON.stringify(diffOverlay, null, 2) + "\n";
const generationOverlayPath = resolveUaPath(projectRoot, "generations", manifest.generationId, "diff-overlay.json");
const verifiedOverlayPath = resolveUaPath(projectRoot, overlayRelativePath);
const verifiedGenerationOverlayPath = resolveUaPath(projectRoot, "generations", manifest.generationId, "diff-overlay.json");
writeFileSync(verifiedOverlayPath, serializedOverlay, "utf8");
writeFileSync(verifiedGenerationOverlayPath, serializedOverlay, "utf8");
const removed = pruneGenerations(projectRoot, retention);
process.stdout.write(JSON.stringify({
  manifest,
  diff: {
    baseCommitSha: diffOverlay.baseCommitSha,
    changedFileCount: diffOverlay.changedFiles.length,
    changedNodeCount: diffOverlay.changedNodeIds.length,
    affectedNodeCount: diffOverlay.affectedNodeIds.length,
  },
  removedGenerations: removed,
  warnings: [],
}, null, 2) + "\n");
