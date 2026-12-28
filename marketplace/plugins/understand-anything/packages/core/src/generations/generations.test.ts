import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync, readFileSync, writeFileSync, mkdirSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import type { KnowledgeGraph } from "../types.js";
import {
  compareGenerations,
  listGenerations,
  listGenerationManifestPage,
  loadGeneration,
  loadLatestGeneration,
  pruneGenerations,
  publishGeneration,
} from "./index.js";

describe("graph generations", () => {
  let root: string;
  let counter: number;

  const graph = (commitSha: string, summary = "Entry point"): KnowledgeGraph => ({
    version: "1.0.0",
    project: {
      name: "test-project",
      languages: ["typescript"],
      frameworks: [],
      description: "Test graph",
      analyzedAt: "2026-12-06T00:00:00.000Z",
      gitCommitHash: commitSha,
    },
    nodes: [{
      id: "file:src/index.ts",
      type: "file",
      name: "index.ts",
      filePath: "src/index.ts",
      summary,
      tags: ["entry"],
      complexity: "simple",
    }],
    edges: [],
    layers: [{ id: "layer:core", name: "Core", description: "Core", nodeIds: ["file:src/index.ts"] }],
    tour: [],
  });

  const provenance = (commitSha: string) => {
    counter += 1;
    return {
      repository: "EQ-LABS-TECH/example",
      requestedRef: "refs/heads/main",
      commitSha,
      analyzerVersion: "0.1.0",
      analyzerCommitSha: "a".repeat(40),
      schemaVersion: "1.0.0",
      trigger: "manual" as const,
      mode: "full" as const,
      startedAt: `2026-12-06T00:0${counter}:00.000Z`,
      completedAt: `2026-12-06T00:0${counter}:30.000Z`,
    };
  };

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "ua-generations-"));
    counter = 0;
  });

  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it("rejects an abbreviated analyzer commit SHA", () => {
    expect(() => publishGeneration(root, graph("commit-1"), {
      ...provenance("commit-1"),
      analyzerCommitSha: "abc123",
    })).toThrow(/full Git commit SHA/);
  });

  it("publishes immutable generations and advances latest only after verification", () => {
    const first = publishGeneration(root, graph("commit-1"), provenance("commit-1"));
    const second = publishGeneration(root, graph("commit-2"), provenance("commit-2"));

    expect(first.generationId).not.toBe(second.generationId);
    expect(loadLatestGeneration(root)?.manifest.generationId).toBe(second.generationId);
    expect(loadGeneration(root, first.generationId)?.graph.project.gitCommitHash).toBe("commit-1");
    expect(listGenerations(root)).toHaveLength(2);
    const index = JSON.parse(readFileSync(join(root, ".ua", "generations", "index.json"), "utf-8"));
    expect(index.version).toBe(1);
    expect(index.latest.generationId).toBe(second.generationId);
    expect(index.generations.map((item: { generationId: string }) => item.generationId))
      .toEqual([second.generationId, first.generationId]);
  });

  it("does not collide when edge identity fields contain the legacy delimiter", () => {
    const before = graph("commit-1");
    before.nodes = [
      { ...before.nodes[0], id: "a|imports", name: "a|imports.ts", filePath: "a|imports.ts" },
      { ...before.nodes[0], id: "b", name: "b.ts", filePath: "b.ts" },
    ];
    before.edges = [{
      source: "a|imports",
      target: "b",
      type: "imports",
      direction: "forward",
      weight: 0.5,
    }];
    const after = graph("commit-2");
    after.nodes = [
      { ...after.nodes[0], id: "a", name: "a.ts", filePath: "a.ts" },
      { ...after.nodes[0], id: "imports|b", name: "imports|b.ts", filePath: "imports|b.ts" },
    ];
    after.edges = [{
      source: "a",
      target: "imports|b",
      type: "imports",
      direction: "forward",
      weight: 0.5,
    }];

    const first = publishGeneration(root, before, provenance("commit-1"));
    const second = publishGeneration(root, after, provenance("commit-2"));
    const diff = compareGenerations(root, first.generationId, second.generationId);

    expect(diff.edges.added).toEqual([JSON.stringify(["a", "imports", "imports|b"])]);
    expect(diff.edges.removed).toEqual([JSON.stringify(["a|imports", "imports", "b"])]);
    expect(diff.edges.changed).toEqual([]);
  });

  it("preserves parallel edges with different metadata during comparison", () => {
    const first = graph("commit-1");
    const shared = {
      source: "file:src/index.ts",
      target: "file:src/index.ts",
      type: "calls" as const,
      direction: "forward" as const,
    };
    first.edges = [
      { ...shared, weight: 0.2, description: "first relation" },
      { ...shared, weight: 0.8, description: "second relation" },
    ];
    const second = graph("commit-2");
    second.edges = [{ ...shared, weight: 0.2, description: "first relation" }];

    const before = publishGeneration(root, first, provenance("commit-1"));
    const after = publishGeneration(root, second, provenance("commit-2"));
    const diff = compareGenerations(root, before.generationId, after.generationId);

    expect(diff.edges.changed).toContain(
      JSON.stringify(["file:src/index.ts", "calls", "file:src/index.ts"]),
    );
  });

  it("publishes generations triggered by merged pull requests", () => {
    const source = provenance("commit-pr");
    const saved = publishGeneration(root, graph("commit-pr"), {
      ...source,
      trigger: "pull_request",
    });

    expect(saved.trigger).toBe("pull_request");
  });

  it("rejects a graph whose schema version does not match provenance", () => {
    expect(() => publishGeneration(root, graph("commit-1"), {
      ...provenance("commit-1"),
      schemaVersion: "2.0.0",
    })).toThrow(/schema version does not match/);
    expect(loadLatestGeneration(root)).toBeNull();
  });

  it("rejects generation timestamps in reverse order", () => {
    const source = provenance("commit-1");
    expect(() => publishGeneration(root, graph("commit-1"), {
      ...source,
      startedAt: "2026-12-06T00:02:00.000Z",
      completedAt: "2026-12-06T00:01:00.000Z",
    })).toThrow(/timestamps must be valid and ordered/);
  });

  it("rejects a graph whose commit does not match provenance", () => {
    expect(() => publishGeneration(root, graph("old"), provenance("new")))
      .toThrow(/does not match/);
    expect(loadLatestGeneration(root)).toBeNull();
  });

  it("rejects an invalid graph without moving latest", () => {
    const first = publishGeneration(root, graph("commit-1"), provenance("commit-1"));
    const invalid = { ...graph("commit-2"), project: null } as unknown as KnowledgeGraph;
    expect(() => publishGeneration(root, invalid, provenance("commit-2"))).toThrow();
    expect(loadLatestGeneration(root)?.manifest.generationId).toBe(first.generationId);
  });

  it("detects added, removed and changed nodes between generations", () => {
    const first = publishGeneration(root, graph("commit-1"), provenance("commit-1"));
    const next = graph("commit-2", "Updated entry point");
    next.nodes.push({
      id: "function:src/index.ts:run",
      type: "function",
      name: "run",
      filePath: "src/index.ts",
      summary: "Run",
      tags: [],
      complexity: "simple",
    });
    const second = publishGeneration(root, next, provenance("commit-2"));
    const diff = compareGenerations(root, first.generationId, second.generationId);

    expect(diff.nodes.changed).toContain("file:src/index.ts");
    expect(diff.nodes.added).toContain("function:src/index.ts:run");
    expect(diff.nodes.removed).toEqual([]);
  });

  it("does not report unchanged edges as modified", () => {
    const firstGraph = graph("commit-1");
    firstGraph.nodes.push({
      id: "function:src/index.ts:run",
      type: "function",
      name: "run",
      filePath: "src/index.ts",
      summary: "Run",
      tags: [],
      complexity: "simple",
    });
    firstGraph.edges.push({
      source: "file:src/index.ts",
      target: "function:src/index.ts:run",
      type: "contains",
      direction: "forward",
      weight: 1,
    });
    const first = publishGeneration(root, firstGraph, provenance("commit-1"));

    const secondGraph = graph("commit-2");
    secondGraph.nodes.push(...firstGraph.nodes.slice(1));
    secondGraph.edges.push(...firstGraph.edges);
    const second = publishGeneration(root, secondGraph, provenance("commit-2"));
    const diff = compareGenerations(root, first.generationId, second.generationId);

    expect(diff.edges).toEqual({ added: [], removed: [], changed: [] });
  });

  it("detects checksum tampering", () => {
    const saved = publishGeneration(root, graph("commit-1"), provenance("commit-1"));
    writeFileSync(
      join(root, ".ua", "generations", saved.generationId, "knowledge-graph.json"),
      "{}",
      "utf-8",
    );
    expect(() => loadGeneration(root, saved.generationId)).toThrow(/checksum mismatch/);
  });

  it("prunes old generations but always retains latest", () => {
    const first = publishGeneration(root, graph("commit-1"), provenance("commit-1"));
    const second = publishGeneration(root, graph("commit-2"), provenance("commit-2"));
    const third = publishGeneration(root, graph("commit-3"), provenance("commit-3"));

    const removed = pruneGenerations(root, 1);
    expect(removed).toContain(first.generationId);
    expect(removed).toContain(second.generationId);
    expect(loadGeneration(root, third.generationId)).not.toBeNull();
    expect(loadLatestGeneration(root)?.manifest.generationId).toBe(third.generationId);
    const index = JSON.parse(readFileSync(join(root, ".ua", "generations", "index.json"), "utf-8"));
    expect(index.latest.generationId).toBe(third.generationId);
    expect(index.generations.map((item: { generationId: string }) => item.generationId))
      .toEqual([third.generationId]);
  });

  it("uses the existing legacy data directory", () => {
    mkdirSync(join(root, ".understand-anything"));
    const saved = publishGeneration(root, graph("commit-1"), provenance("commit-1"));
    expect(loadGeneration(root, saved.generationId)).not.toBeNull();
    expect(loadLatestGeneration(root)?.manifest.generationId).toBe(saved.generationId);
  });

  it.each([".ua", ".understand-anything"])("rejects an externally linked %s data directory", (name) => {
    const external = mkdtempSync(join(tmpdir(), "ua-generation-external-"));
    try {
      symlinkSync(external, join(root, name), process.platform === "win32" ? "junction" : "dir");
      expect(() => publishGeneration(root, graph("commit-1"), provenance("commit-1")))
        .toThrow(/symbolic links are not allowed/);
      expect(() => loadLatestGeneration(root)).toThrow(/symbolic links are not allowed/);
    } finally {
      rmSync(external, { recursive: true, force: true });
    }
  });

  it("rejects an externally linked generations directory", () => {
    mkdirSync(join(root, ".ua"));
    const external = mkdtempSync(join(tmpdir(), "ua-generations-external-"));
    try {
      symlinkSync(external, join(root, ".ua", "generations"), process.platform === "win32" ? "junction" : "dir");
      expect(() => listGenerations(root)).toThrow(/symbolic links are not allowed/);
      expect(() => publishGeneration(root, graph("commit-1"), provenance("commit-1")))
        .toThrow(/symbolic links are not allowed/);
    } finally {
      rmSync(external, { recursive: true, force: true });
    }
  });

  it.runIf(process.platform !== "win32")("rejects a symlinked latest pointer", () => {
    publishGeneration(root, graph("commit-1"), provenance("commit-1"));
    const external = join(root, "external-latest.json");
    writeFileSync(external, "{}", "utf-8");
    rmSync(join(root, ".ua", "latest.json"));
    symlinkSync(external, join(root, ".ua", "latest.json"), "file");
    expect(() => loadLatestGeneration(root)).toThrow(/symbolic links are not allowed/);
  });

  it.runIf(process.platform !== "win32")("rejects symlinked generation graph and manifest files", () => {
    const saved = publishGeneration(root, graph("commit-1"), provenance("commit-1"));
    const generationDir = join(root, ".ua", "generations", saved.generationId);
    const external = join(root, "external-generation-file.json");
    writeFileSync(external, "{}", "utf-8");

    const graphPath = join(generationDir, "knowledge-graph.json");
    rmSync(graphPath);
    symlinkSync(external, graphPath, "file");
    expect(() => loadGeneration(root, saved.generationId)).toThrow(/symbolic links are not allowed/);

    rmSync(graphPath);
    writeFileSync(graphPath, JSON.stringify(graph("commit-1"), null, 2) + "\n", "utf-8");
    const manifestPath = join(generationDir, "manifest.json");
    rmSync(manifestPath);
    symlinkSync(external, manifestPath, "file");
    expect(() => loadGeneration(root, saved.generationId)).toThrow(/symbolic links are not allowed/);
  });

  it("rejects a latest pointer to a missing generation", () => {
    const saved = publishGeneration(root, graph("commit-1"), provenance("commit-1"));
    rmSync(join(root, ".ua", "generations", saved.generationId), { recursive: true });
    expect(() => loadLatestGeneration(root)).toThrow(/references a missing generation/);
  });

  it("rejects an invalid latest pointer timestamp", () => {
    publishGeneration(root, graph("commit-1"), provenance("commit-1"));
    writeFileSync(
      join(root, ".ua", "latest.json"),
      JSON.stringify({ generationId: "2026-12-06T00-01-30-000Z-abcdef123456", commitSha: "commit-1", updatedAt: "invalid" }),
      "utf-8",
    );
    expect(() => loadLatestGeneration(root)).toThrow(/pointer is invalid/);
  });

  it("rejects malformed generation identifiers", () => {
    expect(() => loadGeneration(root, "../latest.json")).toThrow(/Invalid generation ID/);
  });
  it("pages manifests without reading historical graph files", () => {
    const first = publishGeneration(root, graph("commit-1"), provenance("commit-1"));
    publishGeneration(root, graph("commit-2"), provenance("commit-2"));
    rmSync(join(root, ".ua", "generations", first.generationId, "knowledge-graph.json"));
    const page = listGenerationManifestPage(root, { offset: 1, limit: 1 });
    expect(page.total).toBe(2);
    expect(page.items.map((item) => item.generationId)).toEqual([first.generationId]);
    expect(page.nextOffset).toBeNull();
  });
});
