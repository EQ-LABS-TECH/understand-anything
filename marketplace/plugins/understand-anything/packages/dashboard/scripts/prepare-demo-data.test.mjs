import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, test } from "node:test";
import { prepareDemoData } from "./prepare-demo-data.mjs";

let tempDir;

async function createDist() {
  tempDir = await mkdtemp(path.join(os.tmpdir(), "ua-demo-data-"));
  await mkdir(tempDir, { recursive: true });
  await writeFile(
    path.join(tempDir, "knowledge-graph.json"),
    JSON.stringify({
      version: "1.2.3",
      project: {
        name: "fixture",
        languages: ["typescript"],
        frameworks: [],
        description: "Test fixture",
        analyzedAt: "2026-12-01T00:00:00.000Z",
        gitCommitHash: "abc123",
      },
      nodes: [
        { id: "file-a", type: "file", name: "a.ts", filePath: "src/a.ts", summary: "", tags: [], complexity: "simple" },
        { id: "file-a-copy", type: "file", name: "a.ts copy", filePath: "src/a.ts", summary: "", tags: [], complexity: "simple" },
        { id: "function-a", type: "function", name: "run", filePath: "src/a.ts", summary: "", tags: [], complexity: "simple" },
      ],
      edges: [],
      layers: [],
      tour: [],
    }),
  );
  return tempDir;
}

afterEach(async () => {
  if (tempDir) await rm(tempDir, { recursive: true, force: true });
  tempDir = undefined;
});

test("generates metadata and default config from the published graph", async () => {
  const distDir = await createDist();
  await prepareDemoData(distDir);

  const meta = JSON.parse(
    await readFile(path.join(distDir, "meta.json"), "utf8"),
  );
  const config = JSON.parse(
    await readFile(path.join(distDir, "config.json"), "utf8"),
  );

  assert.deepEqual(meta, {
    lastAnalyzedAt: "2026-12-01T00:00:00.000Z",
    gitCommitHash: "abc123",
    version: "1.2.3",
    analyzedFiles: 1,
  });
  assert.deepEqual(config, { autoUpdate: false, outputLanguage: "en" });
});

test("preserves custom config and metadata theme", async () => {
  const distDir = await createDist();
  await writeFile(
    path.join(distDir, "meta.json"),
    JSON.stringify({ theme: { presetId: "dark-gold", accentId: "gold" } }),
  );
  await writeFile(
    path.join(distDir, "config.json"),
    JSON.stringify({ outputLanguage: "es", autoUpdate: true }),
  );

  await prepareDemoData(distDir);

  const meta = JSON.parse(
    await readFile(path.join(distDir, "meta.json"), "utf8"),
  );
  const config = JSON.parse(
    await readFile(path.join(distDir, "config.json"), "utf8"),
  );
  assert.equal(meta.theme.presetId, "dark-gold");
  assert.equal(meta.analyzedFiles, 1);
  assert.deepEqual(config, { autoUpdate: true, outputLanguage: "es" });
});

test("rejects malformed optional diff assets", async () => {
  const distDir = await createDist();
  await writeFile(
    path.join(distDir, "diff-overlay.json"),
    JSON.stringify({ changedNodeIds: "not-an-array" }),
  );

  await assert.rejects(
    prepareDemoData(distDir),
    /diff-overlay.json must contain an array of string IDs: changedNodeIds/,
  );
});


test("rejects a present optional asset whose JSON root is null", async () => {
  const distDir = await createDist();
  await writeFile(path.join(distDir, "domain-graph.json"), "null");

  await assert.rejects(
    prepareDemoData(distDir),
    /Invalid domain-graph\.json/,
  );
});

test("rejects structurally invalid knowledge graph collections", async () => {
  const distDir = await createDist();
  const graphPath = path.join(distDir, "knowledge-graph.json");
  const graph = JSON.parse(await readFile(graphPath, "utf8"));
  graph.edges = null;
  await writeFile(graphPath, JSON.stringify(graph));

  await assert.rejects(
    prepareDemoData(distDir),
    /Invalid knowledge-graph\.json: edges/,
  );
});

test("rejects structurally invalid domain graph assets", async () => {
  const distDir = await createDist();
  const graph = JSON.parse(await readFile(path.join(distDir, "knowledge-graph.json"), "utf8"));
  graph.nodes = "invalid";
  await writeFile(path.join(distDir, "domain-graph.json"), JSON.stringify(graph));

  await assert.rejects(
    prepareDemoData(distDir),
    /Invalid domain-graph\.json: nodes/,
  );
});

test("rejects non-string IDs in optional diff assets", async () => {
  const distDir = await createDist();
  await writeFile(
    path.join(distDir, "diff-overlay.json"),
    JSON.stringify({ changedNodeIds: ["node-1", 2], affectedNodeIds: [] }),
  );

  await assert.rejects(
    prepareDemoData(distDir),
    /diff-overlay\.json must contain an array of string IDs: changedNodeIds/,
  );
});


test("rejects blank IDs in both optional diff collections", async () => {
  const distDir = await createDist();
  const overlayPath = path.join(distDir, "diff-overlay.json");

  for (const key of ["changedNodeIds", "affectedNodeIds"]) {
    const overlay = { changedNodeIds: [], affectedNodeIds: [] };
    overlay[key] = ["   "];
    await writeFile(overlayPath, JSON.stringify(overlay));

    await assert.rejects(
      prepareDemoData(distDir),
      new RegExp(`diff-overlay\\.json must contain an array of string IDs: ${key}`),
    );
  }
});

test("rejects a present diff asset whose JSON root is null", async () => {
  const distDir = await createDist();
  await writeFile(path.join(distDir, "diff-overlay.json"), "null");

  await assert.rejects(
    prepareDemoData(distDir),
    /diff-overlay\.json must contain a JSON object/,
  );
});
