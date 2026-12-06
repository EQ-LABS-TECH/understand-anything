#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { resolve, basename } from "node:path";
import { execFileSync } from "node:child_process";
import { publishGeneration, pruneGenerations } from "@understand-anything/core";

function git(args, cwd) {
  try {
    return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return "";
  }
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
        .replace(/^\\/+|\\/+$/g, "")
        .replace(/\\.git$/, "");
      if (host && repositoryPath) {
        return host === "github.com" ? repositoryPath : `${host}/${repositoryPath}`;
      }
    } catch {
      // A malformed remote is not persisted; use the local repository identity.
    }
  }
  return `local:${basename(projectRoot)}`;
}
const projectRoot = resolve(process.env.UA_PROJECT_ROOT ?? process.env.GITHUB_WORKSPACE ?? process.cwd());
const graphPath = resolve(projectRoot, process.env.UA_GRAPH_PATH ?? ".ua/knowledge-graph.json");
const graph = JSON.parse(await readFile(graphPath, "utf8"));
const completedAt = new Date().toISOString();
const trigger = process.env.GITHUB_EVENT_NAME ?? "manual";
if (!["push", "workflow_dispatch", "schedule", "manual"].includes(trigger)) {
  throw new Error(`Unsupported generation trigger: ${trigger}`);
}

const commitSha = process.env.UA_SOURCE_SHA ?? process.env.GITHUB_SHA
  ?? git(["rev-parse", "HEAD"], projectRoot) ?? graph.project.gitCommitHash;
const requestedRef = process.env.UA_SOURCE_REF ?? process.env.GITHUB_REF_NAME
  ?? git(["branch", "--show-current"], projectRoot) ?? "HEAD";
const packagePath = new URL("../../packages/core/package.json", import.meta.url);
const packageJson = JSON.parse(await readFile(packagePath, "utf8"));
const manifest = publishGeneration(projectRoot, graph, {
  repository: repositoryIdentity(projectRoot),
  requestedRef: requestedRef || "HEAD",
  commitSha: commitSha || graph.project.gitCommitHash,
  analyzerVersion: process.env.UA_ANALYZER_VERSION ?? packageJson.version,
  schemaVersion: process.env.UA_SCHEMA_VERSION ?? graph.version,
  trigger,
  mode: process.env.UA_ANALYSIS_MODE === "incremental" ? "incremental" : "full",
  startedAt: process.env.UA_ANALYSIS_STARTED_AT ?? graph.project.analyzedAt ?? completedAt,
  completedAt,
});

const retention = Number.parseInt(process.env.UA_GENERATION_RETENTION ?? "50", 10);
const warnings = [];
let removed = [];
try {
  removed = pruneGenerations(projectRoot, retention);
} catch (error) {
  warnings.push(`Generation published, but retention cleanup failed: ${error.message}`);
  process.stderr.write(`Warning: ${warnings[warnings.length - 1]}\n`);
}
process.stdout.write(JSON.stringify({ manifest, removedGenerations: removed, warnings }, null, 2) + "\n");
