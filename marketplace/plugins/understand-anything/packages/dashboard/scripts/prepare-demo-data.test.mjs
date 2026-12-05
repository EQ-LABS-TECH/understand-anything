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
        analyzedAt: "2026-12-01T00:00:00.000Z",
        gitCommitHash: "abc123",
      },
      nodes: [
        { type: "file", filePath: "src/a.ts" },
        { type: "file", filePath: "src/a.ts" },
        { type: "function", filePath: "src/a.ts" },
      ],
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
    /diff-overlay.json must contain an array field: changedNodeIds/,
  );
});
