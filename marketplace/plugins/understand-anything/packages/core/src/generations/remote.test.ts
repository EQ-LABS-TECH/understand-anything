import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import type { KnowledgeGraph } from "../types.js";
import type { GenerationManifest, GenerationPointer } from "./index.js";
import { comparePublishedGenerations, fetchLatestPublishedGraph, listPublishedGenerations } from "./remote.js";

const graph: KnowledgeGraph = {
  version: "1.0.0",
  project: {
    name: "remote-project",
    languages: ["typescript"],
    frameworks: [],
    description: "Remote test graph",
    analyzedAt: "2026-12-06T00:00:00.000Z",
    gitCommitHash: "abc123",
  },
  nodes: [{
    id: "file:src/index.ts",
    type: "file",
    name: "index.ts",
    filePath: "src/index.ts",
    summary: "Entry",
    tags: ["source"],
    complexity: "simple",
  }],
  edges: [],
  layers: [{ id: "layer:src", name: "src", description: "Source", nodeIds: ["file:src/index.ts"] }],
  tour: [],
};

const graphText = JSON.stringify(graph, null, 2) + "\n";
const generationId = "2026-12-06T00-00-30-000Z-abcdef123456";
const pointer: GenerationPointer = {
  generationId,
  commitSha: "abc123",
  updatedAt: "2026-12-06T00:00:30.000Z",
};
const manifest: GenerationManifest = {
  generationId,
  repository: "owner/repo",
  requestedRef: "main",
  commitSha: "abc123",
  analyzerVersion: "0.1.0",
  schemaVersion: "1.0.0",
  trigger: "push",
  mode: "full",
  startedAt: "2026-12-06T00:00:00.000Z",
  completedAt: "2026-12-06T00:00:30.000Z",
  status: "success",
  graphSha256: createHash("sha256").update(graphText).digest("hex"),
  nodeCount: 1,
  edgeCount: 0,
};

describe("fetchLatestPublishedGraph", () => {
  it("loads, checksums and validates the latest remote generation", async () => {
    const calls: string[] = [];
    const responses = new Map([
      ["latest.json", JSON.stringify(pointer)],
      [`generations/${generationId}/manifest.json`, JSON.stringify(manifest)],
      [`generations/${generationId}/knowledge-graph.json`, graphText],
    ]);
    const fetcher = (async (input: string | URL | Request) => {
      const url = String(input);
      calls.push(url);
      const path = decodeURIComponent(url.split("/contents/")[1].split("?")[0]);
      const body = responses.get(path);
      return new Response(body ?? "not found", { status: body ? 200 : 404 });
    }) as typeof fetch;

    const result = await fetchLatestPublishedGraph("owner/repo", { fetcher });

    expect(result.graph).toEqual(graph);
    expect(result.manifest).toEqual(manifest);
    expect(calls).toHaveLength(3);
    expect(calls[0]).toContain("ref=ua-graphs");
  });

  it("sends the caller's token only as an authorization header", async () => {
    let authorization: string | null = null;
    const fetcher = (async (_input: string | URL | Request, init?: RequestInit) => {
      authorization = new Headers(init?.headers).get("Authorization");
      return new Response(JSON.stringify(pointer), { status: 200 });
    }) as typeof fetch;

    await expect(fetchLatestPublishedGraph("owner/repo", { token: "secret", fetcher }))
      .rejects.toThrow();
    expect(authorization).toBe("Bearer secret");
  });

  it("rejects a latest pointer with a timestamp that differs from its manifest", async () => {
    const responses = [
      JSON.stringify({ ...pointer, updatedAt: "2026-12-06T00:00:31.000Z" }),
      JSON.stringify(manifest),
      graphText,
    ];
    const fetcher = (async () => new Response(responses.shift() ?? "", { status: 200 })) as typeof fetch;

    await expect(fetchLatestPublishedGraph("owner/repo", { fetcher }))
      .rejects.toThrow(/pointer provenance does not match/);
  });

  it("rejects a remote manifest with a different graph schema version", async () => {
    const responses = [
      JSON.stringify(pointer),
      JSON.stringify({ ...manifest, schemaVersion: "2.0.0" }),
      graphText,
    ];
    const fetcher = (async () => new Response(responses.shift() ?? "", { status: 200 })) as typeof fetch;

    await expect(fetchLatestPublishedGraph("owner/repo", { fetcher }))
      .rejects.toThrow(/schema version does not match/);
  });

  it("rejects a graph whose checksum does not match the manifest", async () => {
    const responses = [
      JSON.stringify(pointer),
      JSON.stringify({ ...manifest, graphSha256: "0".repeat(64) }),
      graphText,
    ];
    const fetcher = (async () => new Response(responses.shift() ?? "", { status: 200 })) as typeof fetch;

    await expect(fetchLatestPublishedGraph("owner/repo", { fetcher }))
      .rejects.toThrow(/checksum mismatch/);
  });

  it("lists remote generation manifests from the storage branch", async () => {
    const files = new Map([
      [`generations/${generationId}/manifest.json`, JSON.stringify(manifest)],
      [`generations/${generationId}/knowledge-graph.json`, graphText],
    ]);
    const fetcher = (async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes("/contents/generations?")) {
        return new Response(JSON.stringify([{ name: generationId, type: "dir" }]), { status: 200 });
      }
      const filePath = decodeURIComponent(url.split("/contents/")[1].split("?")[0]);
      const body = files.get(filePath);
      return new Response(body ?? "not found", { status: body ? 200 : 404 });
    }) as typeof fetch;

    const result = await listPublishedGenerations("owner/repo", { fetcher });
    expect(result).toEqual([manifest]);
  });

  it("compares two remote generations", async () => {
    const nextGraph: KnowledgeGraph = {
      ...graph,
      project: { ...graph.project, gitCommitHash: "def456" },
      nodes: [{ ...graph.nodes[0], summary: "Changed entry" }],
    };
    const nextText = JSON.stringify(nextGraph, null, 2) + "\n";
    const nextId = "2026-12-06T00-01-30-000Z-fedcba654321";
    const nextManifest: GenerationManifest = {
      ...manifest,
      generationId: nextId,
      commitSha: "def456",
      completedAt: "2026-12-06T00:01:30.000Z",
      graphSha256: createHash("sha256").update(nextText).digest("hex"),
    };
    const files = new Map([
      [`generations/${generationId}/manifest.json`, JSON.stringify(manifest)],
      [`generations/${generationId}/knowledge-graph.json`, graphText],
      [`generations/${nextId}/manifest.json`, JSON.stringify(nextManifest)],
      [`generations/${nextId}/knowledge-graph.json`, nextText],
    ]);
    const fetcher = (async (input: string | URL | Request) => {
      const url = String(input);
      const path = decodeURIComponent(url.split("/contents/")[1].split("?")[0]);
      return new Response(files.get(path) ?? "not found", { status: files.has(path) ? 200 : 404 });
    }) as typeof fetch;

    const diff = await comparePublishedGenerations("owner/repo", generationId, nextId, { fetcher });
    expect(diff.nodes.changed).toContain("file:src/index.ts");
    expect(diff.nodes.added).toEqual([]);
    expect(diff.nodes.removed).toEqual([]);
  });

  it("accepts namespaced storage branches", async () => {
    let requestedUrl = "";
    const fetcher = (async (input: string | URL | Request) => {
      requestedUrl = String(input);
      return new Response("not found", { status: 404 });
    }) as typeof fetch;

    await expect(fetchLatestPublishedGraph("owner/repo", {
      branch: "artifacts/graphs",
      fetcher,
    })).rejects.toThrow(/Unable to read latest graph pointer/);
    expect(requestedUrl).toContain("ref=artifacts%2Fgraphs");
  });

  it("rejects invalid repository and branch identifiers", async () => {
    await expect(fetchLatestPublishedGraph("../repo")).rejects.toThrow(/owner\/name/);
    await expect(fetchLatestPublishedGraph("owner/repo", { branch: "../main" }))
      .rejects.toThrow(/valid branch name/);
  });
});
