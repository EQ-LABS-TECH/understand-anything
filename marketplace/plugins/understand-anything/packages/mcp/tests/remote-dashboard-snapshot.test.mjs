import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { writeRemoteGenerationSnapshot } from "../lib/remote-dashboard-snapshot.mjs";

describe("writeRemoteGenerationSnapshot", () => {
  let root;

  afterEach(() => {
    if (root) fs.rmSync(root, { recursive: true, force: true });
    root = undefined;
  });

  it("preserves valid JSON and the published graph checksum", () => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), "ua-remote-generation-"));
    const graph = { project: { name: "fixture" }, nodes: [], edges: [], layers: [], tour: [] };
    const graphText = JSON.stringify(graph, null, 2) + "\n";
    const manifest = {
      generationId: "2026-12-07T00-00-00-000Z-0123456789ab",
      graphSha256: createHash("sha256").update(graphText).digest("hex"),
    };

    writeRemoteGenerationSnapshot(root, { graph, manifest });

    const generationDir = path.join(root, "generations", manifest.generationId);
    const writtenGraph = fs.readFileSync(path.join(generationDir, "knowledge-graph.json"), "utf8");
    const writtenManifest = JSON.parse(fs.readFileSync(path.join(generationDir, "manifest.json"), "utf8"));

    expect(writtenGraph.endsWith("\n")).toBe(true);
    expect(writtenGraph.endsWith("\\\\n")).toBe(false);
    expect(createHash("sha256").update(writtenGraph).digest("hex")).toBe(writtenManifest.graphSha256);
    expect(JSON.parse(writtenGraph)).toEqual(graph);
  });
});
