import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, rmSync, existsSync, writeFileSync, mkdirSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { saveGraph, loadGraph, saveDomainGraph, saveMeta, loadMeta, saveFingerprints, loadFingerprints, saveConfig, loadConfig, resolveUaDirName, resolveUaPath } from "./index.js";
import type { KnowledgeGraph, AnalysisMeta } from "../types.js";
import type { FingerprintStore } from "../fingerprint.js";

describe("persistence", () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), "ua-test-"));
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  const sampleGraph: KnowledgeGraph = {
    version: "1.0.0",
    project: {
      name: "test-project",
      languages: ["typescript"],
      frameworks: ["vitest"],
      description: "A test project",
      analyzedAt: "2026-03-14T00:00:00.000Z",
      gitCommitHash: "abc123",
    },
    nodes: [
      {
        id: "node-1",
        type: "file",
        name: "index.ts",
        filePath: "src/index.ts",
        lineRange: [1, 50],
        summary: "Entry point",
        tags: ["entry"],
        complexity: "simple",
      },
    ],
    edges: [
      {
        source: "node-1",
        target: "node-1",
        type: "imports",
        direction: "forward",
        weight: 0.8,
      },
    ],
    layers: [
      {
        id: "layer-1",
        name: "Core",
        description: "Core layer",
        nodeIds: ["node-1"],
      },
    ],
    tour: [
      {
        order: 1,
        title: "Start here",
        description: "Begin with the entry point",
        nodeIds: ["node-1"],
      },
    ],
  };

  const sampleMeta: AnalysisMeta = {
    lastAnalyzedAt: "2026-03-14T00:00:00.000Z",
    gitCommitHash: "abc123",
    version: "1.0.0",
    analyzedFiles: 42,
  };

  describe("saveGraph / loadGraph", () => {
    it("writes knowledge-graph.json to .ua/", () => {
      saveGraph(tempDir, sampleGraph);
      expect(existsSync(join(tempDir, ".ua", "knowledge-graph.json"))).toBe(true);
    });

    it("reads back the saved graph correctly without deriving classification metadata", () => {
      saveGraph(tempDir, sampleGraph);
      const loaded = loadGraph(tempDir);
      expect(loaded).toEqual(sampleGraph);
      expect(loaded?.nodes[0]).not.toHaveProperty("architectureCategory");
      expect(loaded?.nodes[0]).not.toHaveProperty("classificationSource");
      expect(loaded?.nodes[0]).not.toHaveProperty("classificationConfidence");
      expect(loaded?.nodes[0]).not.toHaveProperty("classificationReason");
    });

    it("sanitises sibling-prefix and foreign Windows absolute paths", () => {
      const graph = {
        ...sampleGraph,
        nodes: [
          { ...sampleGraph.nodes[0], filePath: `${tempDir}-backup/private/config.ts` },
          { ...sampleGraph.nodes[0], id: "node-2", filePath: String.raw`C:\Users\alice\repo-backup\private\secrets.json` },
          { ...sampleGraph.nodes[0], id: "node-3", filePath: join(tempDir, "src", "index.ts") },
        ],
      };

      saveGraph(tempDir, graph);
      const loaded = loadGraph(tempDir);
      expect(loaded?.nodes.map((node) => node.filePath)).toEqual([
        "config.ts",
        "secrets.json",
        "src/index.ts",
      ]);
    });

    it("returns null when no graph exists", () => {
      expect(loadGraph(tempDir)).toBeNull();
    });

    it("rejects an invalid candidate without replacing the last valid graph", () => {
      saveGraph(tempDir, sampleGraph);
      const invalidGraph = { ...sampleGraph, project: null };

      expect(() => saveGraph(tempDir, invalidGraph as unknown as KnowledgeGraph))
        .toThrow(/Cannot save invalid knowledge graph/);
      expect(loadGraph(tempDir)).toEqual(sampleGraph);
    });

    it("throws when the persisted graph is fatally invalid", () => {
      const dir = join(tempDir, ".ua");
      mkdirSync(dir, { recursive: true });
      writeFileSync(
        join(dir, "knowledge-graph.json"),
        JSON.stringify({ ...sampleGraph, project: null }),
        "utf-8",
      );

      expect(() => loadGraph(tempDir)).toThrow(/Invalid knowledge graph/);
    });

    it("skips validation when validate option is false", () => {
      const dir = join(tempDir, ".ua");
      mkdirSync(dir, { recursive: true });
      writeFileSync(
        join(dir, "knowledge-graph.json"),
        JSON.stringify({ ...sampleGraph, version: 123 }),
        "utf-8",
      );

      const loaded = loadGraph(tempDir, { validate: false });
      expect(loaded).not.toBeNull();
      expect(loaded?.version).toBe(123);
    });
  });

  describe("saveMeta / loadMeta", () => {
    it("writes meta.json to .ua/", () => {
      saveMeta(tempDir, sampleMeta);
      expect(existsSync(join(tempDir, ".ua", "meta.json"))).toBe(true);
    });

    it("reads back the saved meta correctly", () => {
      saveMeta(tempDir, sampleMeta);
      expect(loadMeta(tempDir)).toEqual(sampleMeta);
    });

    it("returns null when no meta exists", () => {
      expect(loadMeta(tempDir)).toBeNull();
    });
  });

  describe("saveFingerprints / loadFingerprints", () => {
    const sampleFingerprints: FingerprintStore = {
      version: "1.0.0",
      gitCommitHash: "abc123",
      generatedAt: "2026-03-14T00:00:00.000Z",
      files: {
        "src/index.ts": {
          filePath: "src/index.ts",
          contentHash: "deadbeef",
          functions: [],
          classes: [],
          imports: [],
          exports: [],
          totalLines: 10,
          hasStructuralAnalysis: false,
        },
      },
    };

    it("round-trips fingerprints correctly", () => {
      saveFingerprints(tempDir, sampleFingerprints);
      expect(loadFingerprints(tempDir)).toEqual(sampleFingerprints);
    });

    it("returns null when no fingerprints file exists", () => {
      expect(loadFingerprints(tempDir)).toBeNull();
    });

    it("returns null when fingerprints.json is corrupted", () => {
      saveFingerprints(tempDir, sampleFingerprints);
      writeFileSync(join(tempDir, ".ua", "fingerprints.json"), "{{not valid json!!", "utf-8");
      expect(loadFingerprints(tempDir)).toBeNull();
    });
  });

  describe("saveConfig / loadConfig", () => {
    it("round-trips config correctly", () => {
      saveConfig(tempDir, { autoUpdate: true });
      expect(loadConfig(tempDir)).toEqual({ autoUpdate: true, outputLanguage: "en" });
    });

    it("returns default config when no file exists", () => {
      expect(loadConfig(tempDir)).toEqual({ autoUpdate: false, outputLanguage: "en" });
    });

    it("returns default config when config.json is corrupted", () => {
      saveConfig(tempDir, { autoUpdate: true });
      writeFileSync(join(tempDir, ".ua", "config.json"), "not json!!", "utf-8");
      expect(loadConfig(tempDir)).toEqual({ autoUpdate: false, outputLanguage: "en" });
    });

    it.each([
      ["null root", null, { autoUpdate: false, outputLanguage: "en" }],
      ["array root", [], { autoUpdate: false, outputLanguage: "en" }],
      ["empty object", {}, { autoUpdate: false, outputLanguage: "en" }],
      ["non-boolean autoUpdate", { autoUpdate: "true", outputLanguage: "es" }, { autoUpdate: false, outputLanguage: "es" }],
      ["non-string outputLanguage", { autoUpdate: true, outputLanguage: 42 }, { autoUpdate: true, outputLanguage: "en" }],
      ["both fields have invalid types", { autoUpdate: 1, outputLanguage: null }, { autoUpdate: false, outputLanguage: "en" }],
    ])("normalizes structurally invalid config: %s", (_label, value, expected) => {
      mkdirSync(join(tempDir, ".ua"), { recursive: true });
      writeFileSync(join(tempDir, ".ua", "config.json"), JSON.stringify(value), "utf-8");

      expect(loadConfig(tempDir)).toEqual(expected);
    });
  });
});

describe("legacy .understand-anything compatibility", () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), "ua-legacy-test-"));
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  it("resolves to .ua for fresh projects", () => {
    expect(resolveUaDirName(tempDir)).toBe(".ua");
  });

  it("keeps using an existing .understand-anything/ for reads and writes", () => {
    mkdirSync(join(tempDir, ".understand-anything"));
    expect(resolveUaDirName(tempDir)).toBe(".understand-anything");

    saveMeta(tempDir, { analyzedAt: "t", gitCommitHash: "abc", fileCount: 1 } as never);
    expect(existsSync(join(tempDir, ".understand-anything", "meta.json"))).toBe(true);
    expect(existsSync(join(tempDir, ".ua"))).toBe(false);
    expect(loadMeta(tempDir)?.gitCommitHash).toBe("abc");
  });

  it.each([".ua", ".understand-anything"])("rejects an externally linked %s data directory", (name) => {
    const external = mkdtempSync(join(tmpdir(), "ua-external-"));
    try {
      symlinkSync(external, join(tempDir, name), process.platform === "win32" ? "junction" : "dir");
      expect(() => resolveUaDirName(tempDir)).toThrow(/symbolic links are not allowed/);
      expect(() => resolveUaPath(tempDir, "knowledge-graph.json")).toThrow(/symbolic links are not allowed/);
    } finally {
      rmSync(external, { recursive: true, force: true });
    }
  });

  it.runIf(process.platform !== "win32")("rejects a symlinked graph file", () => {
    mkdirSync(join(tempDir, ".ua"));
    const external = join(tempDir, "external-graph.json");
    writeFileSync(external, "{}", "utf-8");
    symlinkSync(external, join(tempDir, ".ua", "knowledge-graph.json"), "file");
    expect(() => loadGraph(tempDir)).toThrow(/symbolic links are not allowed/);
  });

  it.runIf(process.platform !== "win32")("rejects a symlinked domain graph file on save", () => {
    mkdirSync(join(tempDir, ".ua"));
    const external = join(tempDir, "external-domain-graph.json");
    writeFileSync(external, "{}", "utf-8");
    symlinkSync(external, join(tempDir, ".ua", "domain-graph.json"), "file");

    expect(() => saveDomainGraph(tempDir, sampleGraph))
      .toThrow(/symbolic links are not allowed/);
  });

  it("rejects paths that escape the selected UA data directory", () => {
    expect(() => resolveUaPath(tempDir, "..", "outside.json"))
      .toThrow(/escapes the UA data directory/);
  });

  it("rejects linked nested directories before resolving files", () => {
    mkdirSync(join(tempDir, ".ua"));
    const external = mkdtempSync(join(tmpdir(), "ua-nested-external-"));
    try {
      symlinkSync(
        external,
        join(tempDir, ".ua", "intermediate"),
        process.platform === "win32" ? "junction" : "dir",
      );
      expect(() => resolveUaPath(tempDir, "intermediate", "batch-1.json"))
        .toThrow(/symbolic links are not allowed/);
    } finally {
      rmSync(external, { recursive: true, force: true });
    }
  });

  it("reads a graph saved under the legacy directory", () => {
    mkdirSync(join(tempDir, ".understand-anything"));
    const graph = {
      version: "1.0.0",
      project: { name: "p", languages: [], frameworks: [], description: "d", analyzedAt: "t", gitCommitHash: "" },
      nodes: [{ id: "file:a.ts", type: "file", name: "a.ts", summary: "s", tags: [], complexity: "simple" }],
      edges: [],
      layers: [],
      tour: [],
    } as never;
    saveGraph(tempDir, graph);
    expect(existsSync(join(tempDir, ".understand-anything", "knowledge-graph.json"))).toBe(true);
    expect(loadGraph(tempDir)?.nodes).toHaveLength(1);
  });
});
