#!/usr/bin/env node
import { createHash } from "node:crypto";
import { access, mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";

const repository = process.env.UA_GRAPH_REPOSITORY ?? "EQ-LABS-TECH/understand-anything";
const branch = process.env.UA_GRAPH_BRANCH ?? "ua-graphs";
const targetDir = process.env.UA_GRAPH_DIR ?? "/data";
const pollSeconds = Math.max(15, Number.parseInt(process.env.UA_GRAPH_POLL_SECONDS ?? "60", 10) || 60);
const rawBase = `https://raw.githubusercontent.com/${repository}/${encodeURIComponent(branch).replace("%2F", "/")}/`;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchText(path) {
  const response = await fetch(rawBase + path, { signal: AbortSignal.timeout(30000), cache: "no-store" });
  if (!response.ok) throw new Error(`GET ${path}: HTTP ${response.status}`);
  return response.text();
}

async function atomicWrite(path, content) {
  const temporary = `${path}.tmp-${process.pid}`;
  await writeFile(temporary, content);
  await rename(temporary, path);
}

async function syncOnce() {
  const latestText = await fetchText("latest.json");
  const latest = JSON.parse(latestText);
  if (typeof latest.generationId !== "string"
    || !/^[0-9TZ-]+-[a-f0-9]{12}$/.test(latest.generationId)
    || typeof latest.commitSha !== "string"
    || !/^[a-f0-9]{40}$/i.test(latest.commitSha)
    || !Number.isFinite(Date.parse(latest.updatedAt))) {
    throw new Error("Invalid latest.json pointer");
  }

  try {
    const current = JSON.parse(await readFile(join(targetDir, "latest.json"), "utf8"));
    if (current.generationId === latest.generationId) {
      const generationDir = join(targetDir, "generations", latest.generationId);
      const [localManifestText, localGraphText] = await Promise.all([
        readFile(join(generationDir, "manifest.json"), "utf8"),
        readFile(join(targetDir, "knowledge-graph.json"), "utf8"),
      ]);
      const localManifest = JSON.parse(localManifestText);
      const localChecksum = createHash("sha256").update(localGraphText).digest("hex");
      if (localManifest.status === "success"
        && localManifest.generationId === latest.generationId
        && localManifest.commitSha === latest.commitSha
        && localManifest.graphSha256 === localChecksum) {
        return;
      }
      process.stderr.write("Local graph integrity check failed; restoring the published generation.\\n");
    }
  } catch {
    // First sync, corrupt pointer, or incomplete local state: fetch and validate the published generation.
  }

  const generationPath = `generations/${latest.generationId}/`;
  const [manifestText, graphText, overlayText] = await Promise.all([
    fetchText(generationPath + "manifest.json"),
    fetchText(generationPath + "knowledge-graph.json"),
    fetchText("diff-overlay.json"),
  ]);
  const manifest = JSON.parse(manifestText);
  const graph = JSON.parse(graphText);
  const overlay = JSON.parse(overlayText);
  const checksum = createHash("sha256").update(graphText).digest("hex");

  if (manifest.status !== "success"
    || manifest.generationId !== latest.generationId
    || manifest.commitSha !== latest.commitSha
    || manifest.completedAt !== latest.updatedAt
    || manifest.graphSha256 !== checksum
    || !Array.isArray(graph.nodes)
    || !Array.isArray(graph.edges)
    || graph.project?.gitCommitHash !== manifest.commitSha
    || overlay.commitSha !== manifest.commitSha) {
    throw new Error("Generation validation failed; current graph was preserved");
  }

  const generationsDir = join(targetDir, "generations");
  const generationDir = join(generationsDir, latest.generationId);
  await mkdir(generationDir, { recursive: true });

  await atomicWrite(join(generationDir, "knowledge-graph.json"), graphText);
  await atomicWrite(join(generationDir, "manifest.json"), manifestText);
  await atomicWrite(join(generationDir, "diff-overlay.json"), overlayText);
  await atomicWrite(join(targetDir, "diff-overlay.json"), overlayText);
  await atomicWrite(join(targetDir, "knowledge-graph.json"), graphText);
  await atomicWrite(join(targetDir, "latest.json"), latestText);
  process.stdout.write(`Synchronized generation ${latest.generationId} (source ${manifest.commitSha}, ${graph.nodes.length} nodes, ${graph.edges.length} edges).\\n`);
}

await mkdir(targetDir, { recursive: true });
for (;;) {
  try {
    await syncOnce();
  } catch (error) {
    process.stderr.write(`Graph sync failed: ${error.message}\\n`);
  }
  await sleep(pollSeconds * 1000);
}
