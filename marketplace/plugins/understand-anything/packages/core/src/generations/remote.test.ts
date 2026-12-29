import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import type { KnowledgeGraph } from "../types.js";
import type { GenerationIndex, GenerationManifest, GenerationPointer } from "./index.js";
import { clearRemoteGenerationCache, comparePublishedGenerations, fetchLatestPublishedGraph, listPublishedGenerations } from "./remote.js";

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
  commitSha: manifest.commitSha,
  updatedAt: "2026-12-06T00:00:30.000Z",
};
const manifest: GenerationManifest = {
  generationId,
  repository: "owner/repo",
  requestedRef: "main",
  commitSha: "abc123",
  analyzerVersion: "0.1.0",
  analyzerCommitSha: "a".repeat(40),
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
  beforeEach(() => clearRemoteGenerationCache());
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
    expect(result.graphText).toBe(graphText);
    expect(result.manifest).toEqual(manifest);
    expect(calls).toHaveLength(4);
    expect(calls[0]).toContain("generations/index.json");
    expect(calls[1]).toContain("latest.json");
    expect(calls[1]).toContain("ref=ua-graphs");
  });

  it("loads the latest generation from the compact index in two requests", async () => {
    const index: GenerationIndex = { version: 1, latest: pointer, generations: [manifest] };
    const calls: string[] = [];
    const fetcher = (async (input: string | URL | Request) => {
      const url = String(input);
      calls.push(url);
      const path = decodeURIComponent(url.split("/contents/")[1].split("?")[0]);
      if (path === "generations/index.json") return new Response(JSON.stringify(index), { status: 200 });
      if (path === `generations/${generationId}/knowledge-graph.json`) return new Response(graphText, { status: 200 });
      return new Response("not found", { status: 404 });
    }) as typeof fetch;
    const result = await fetchLatestPublishedGraph("owner/repo", { fetcher });
    expect(result.manifest).toEqual(manifest);
    expect(result.index).toEqual(index);
    expect(calls).toHaveLength(2);
  });

  it("rejects an index whose latest pointer disagrees with its manifest", async () => {
    const invalidIndex: GenerationIndex = {
      version: 1,
      latest: { ...pointer, commitSha: "different-commit" },
      generations: [manifest],
    };
    const fetcher = (async () => new Response(JSON.stringify(invalidIndex), { status: 200 })) as typeof fetch;
    await expect(fetchLatestPublishedGraph("owner/repo", { fetcher }))
      .rejects.toThrow(/latest pointer does not match its manifest/i);
  });

  it("reuses cached responses and revalidates them with ETags", async () => {
    const index: GenerationIndex = { version: 1, latest: pointer, generations: [manifest] };
    const calls: Array<{ path: string; etag: string | null }> = [];
    const fetcher = (async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      const path = decodeURIComponent(url.split("/contents/")[1].split("?")[0]);
      const etag = new Headers(init?.headers).get("If-None-Match");
      calls.push({ path, etag });
      if (etag) return new Response(null, { status: 304 });
      if (path === "generations/index.json") return new Response(JSON.stringify(index), { status: 200, headers: { ETag: '"index-v1"' } });
      if (path === `generations/${generationId}/knowledge-graph.json`) return new Response(graphText, { status: 200, headers: { ETag: '"graph-v1"' } });
      return new Response("not found", { status: 404 });
    }) as typeof fetch;
    await fetchLatestPublishedGraph("owner/repo", { fetcher });
    await fetchLatestPublishedGraph("owner/repo", { fetcher });
    expect(calls).toHaveLength(2);
    await fetchLatestPublishedGraph("owner/repo", { fetcher, cacheTtlMs: 0 });
    expect(calls).toHaveLength(4);
    expect(calls.slice(2).map((call) => call.etag)).toEqual(['"index-v1"', '"graph-v1"']);
  });

  it("reports rate-limit reset headers without retrying immediately", async () => {
    let calls = 0;
    const fetcher = (async () => {
      calls += 1;
      return new Response("rate limited", { status: 429, headers: { "Retry-After": "120", "X-RateLimit-Remaining": "0" } });
    }) as typeof fetch;
    await expect(fetchLatestPublishedGraph("owner/repo", { fetcher }))
      .rejects.toThrow(/rate limit reached.*retry after.*UA_GRAPH_READ_TOKEN/i);
    expect(calls).toBe(1);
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
      new Response("not found", { status: 404 }),
      new Response(JSON.stringify({ ...pointer, updatedAt: "2026-12-06T00:00:31.000Z" }), { status: 200 }),
      new Response(JSON.stringify(manifest), { status: 200 }),
      new Response(graphText, { status: 200 }),
    ];
    const fetcher = (async () => responses.shift() ?? new Response("", { status: 404 })) as typeof fetch;

    await expect(fetchLatestPublishedGraph("owner/repo", { fetcher }))
      .rejects.toThrow(/pointer provenance does not match/);
  });

  it("rejects a remote manifest with a different graph schema version", async () => {
    const responses = [
      new Response("not found", { status: 404 }),
      new Response(JSON.stringify(pointer), { status: 200 }),
      new Response(JSON.stringify({ ...manifest, schemaVersion: "2.0.0" }), { status: 200 }),
      new Response(graphText, { status: 200 }),
    ];
    const fetcher = (async () => responses.shift() ?? new Response("", { status: 404 })) as typeof fetch;

    await expect(fetchLatestPublishedGraph("owner/repo", { fetcher }))
      .rejects.toThrow(/schema version does not match/);
  });

  it("rejects a graph whose checksum does not match the manifest", async () => {
    const responses = [
      new Response("not found", { status: 404 }),
      new Response(JSON.stringify(pointer), { status: 200 }),
      new Response(JSON.stringify({ ...manifest, graphSha256: "0".repeat(64) }), { status: 200 }),
      new Response(graphText, { status: 200 }),
    ];
    const fetcher = (async () => responses.shift() ?? new Response("", { status: 404 })) as typeof fetch;

    await expect(fetchLatestPublishedGraph("owner/repo", { fetcher }))
      .rejects.toThrow(/checksum mismatch/);
  });

  it("paginates more than 1,000 legacy generations through the Git tree", async () => {
    const manifests = Array.from({ length: 1_005 }, (_, index) => {
      const completedAt = new Date(Date.UTC(2026, 0, 1, 0, 0, index)).toISOString();
      const id = `${completedAt.replace(/[^0-9TZ]/g, "-")}-${index.toString(16).padStart(12, "0")}`;
      return { ...manifest, generationId: id, completedAt, commitSha: manifest.commitSha };
    });
    const manifestById = new Map(manifests.map((item) => [item.generationId, item]));
    const calls: string[] = [];
    const fetcher = (async (input: string | URL | Request) => {
      const url = String(input);
      calls.push(url);
      if (url.includes("/contents/generations/index.json?")) return new Response("not found", { status: 404 });
      if (url.endsWith("/git/ref/heads/ua-graphs")) {
        return new Response(JSON.stringify({ object: { sha: "a".repeat(40) } }), { status: 200 });
      }
      if (url.endsWith(`/git/commits/${"a".repeat(40)}`)) {
        return new Response(JSON.stringify({ tree: { sha: "b".repeat(40) } }), { status: 200 });
      }
      if (url.includes(`/git/trees/${"b".repeat(40)}?recursive=1`)) {
        return new Response(JSON.stringify({
          truncated: false,
          tree: manifests.map((item) => ({
            path: `generations/${item.generationId}/manifest.json`,
            type: "blob",
          })),
        }), { status: 200 });
      }
      const path = decodeURIComponent(url.split("/contents/")[1].split("?")[0]);
      const segments = path.split("/");
      if (segments.length === 3 && segments[0] === "generations" && segments[2] === "knowledge-graph.json") {
        return new Response(graphText, { status: 200 });
      }
      const item = segments.length === 3 && segments[0] === "generations" && segments[2] === "manifest.json"
        ? manifestById.get(segments[1])
        : undefined;
      return new Response(item ? JSON.stringify(item) : "not found", { status: item ? 200 : 404 });
    }) as typeof fetch;

    const firstPage = await listPublishedGenerations("owner/repo", { fetcher, limit: 100 });
    const secondPage = await listPublishedGenerations("owner/repo", {
      fetcher,
      limit: 100,
      before: firstPage[firstPage.length - 1].generationId,
    });

    expect(firstPage).toHaveLength(100);
    expect(secondPage).toHaveLength(100);
    expect(firstPage[0].generationId).toBe(manifests[1_004].generationId);
    expect(secondPage[0].generationId).toBe(manifests[904].generationId);
    expect(calls.filter((url) => url.includes("/git/trees/"))).toHaveLength(2);
    expect(calls.filter((url) => url.includes("/manifest.json?"))).toHaveLength(200);
    expect(calls.filter((url) => url.includes("/knowledge-graph.json?"))).toHaveLength(200);
  });

  it("rejects a truncated Git tree instead of returning incomplete remote history", async () => {
    const fetcher = (async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes("/contents/generations/index.json?")) return new Response("not found", { status: 404 });
      if (url.endsWith("/git/ref/heads/ua-graphs")) {
        return new Response(JSON.stringify({ object: { sha: "a".repeat(40) } }), { status: 200 });
      }
      if (url.endsWith(`/git/commits/${"a".repeat(40)}`)) {
        return new Response(JSON.stringify({ tree: { sha: "b".repeat(40) } }), { status: 200 });
      }
      return new Response(JSON.stringify({ truncated: true, tree: [] }), { status: 200 });
    }) as typeof fetch;
    await expect(listPublishedGenerations("owner/repo", { fetcher }))
      .rejects.toThrow(/tree is truncated.*refusing to return incomplete history/i);
  });

  it("paginates indexed history without additional manifest requests", async () => {
    const olderId = "2026-12-05T00-00-30-000Z-123456abcdef";
    const older: GenerationManifest = {
      ...manifest, generationId: olderId, completedAt: "2026-12-05T00:00:30.000Z",
    };
    const index: GenerationIndex = { version: 1, latest: pointer, generations: [manifest, older] };
    const calls: string[] = [];
    const fetcher = (async (input: string | URL | Request) => {
      const url = String(input); calls.push(url);
      const path = decodeURIComponent(url.split("/contents/")[1].split("?")[0]);
      if (path === "generations/index.json") return new Response(JSON.stringify(index), { status: 200 });
      if (path.endsWith("/knowledge-graph.json")) return new Response(graphText, { status: 200 });
      return new Response("not found", { status: 404 });
    }) as typeof fetch;
    const first = await listPublishedGenerations("owner/repo", { fetcher, limit: 1 });
    const second = await listPublishedGenerations("owner/repo", { fetcher, limit: 1, before: first[0].generationId });
    expect(first).toEqual([manifest]);
    expect(second).toEqual([older]);
    expect(calls.filter((url) => url.includes("generations/index.json"))).toHaveLength(1);
    expect(calls.filter((url) => url.includes("knowledge-graph.json"))).toHaveLength(2);
  });

  it("rejects indexed history when a historical graph checksum does not match", async () => {
    const invalidManifest = { ...manifest, graphSha256: "0".repeat(64) };
    const index: GenerationIndex = { version: 1, latest: pointer, generations: [invalidManifest] };
    const fetcher = (async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes("generations/index.json")) return new Response(JSON.stringify(index), { status: 200 });
      if (url.includes("knowledge-graph.json")) return new Response(graphText, { status: 200 });
      return new Response("not found", { status: 404 });
    }) as typeof fetch;
    await expect(listPublishedGenerations("owner/repo", { fetcher })).rejects.toThrow(/checksum mismatch/i);
  });

  it("paginates indexed history beyond the GitHub Contents API directory limit", async () => {
    const manifests = Array.from({ length: 1_005 }, (_, index) => {
      const completedAt = new Date(Date.UTC(2026, 0, 1, 0, 0, index)).toISOString();
      const generationId = `${completedAt.replace(/[^0-9TZ]/g, "-")}-${index.toString(16).padStart(12, "0")}`;
      return {
        ...manifest,
        generationId,
        completedAt,
        commitSha: "abc123",
      };
    });
    const latestManifest = manifests[manifests.length - 1];
    const index: GenerationIndex = {
      version: 1,
      latest: {
        generationId: latestManifest.generationId,
        commitSha: latestManifest.commitSha,
        updatedAt: latestManifest.completedAt,
      },
      generations: manifests,
    };
    const calls: string[] = [];
    const fetcher = (async (input: string | URL | Request) => {
      const url = String(input); calls.push(url);
      const path = decodeURIComponent(url.split("/contents/")[1].split("?")[0]);
      if (path === "generations/index.json") return new Response(JSON.stringify(index), { status: 200 });
      if (path.endsWith("/knowledge-graph.json")) return new Response(graphText, { status: 200 });
      return new Response("not found", { status: 404 });
    }) as typeof fetch;

    const firstPage = await listPublishedGenerations("owner/repo", { fetcher, limit: 100 });
    const secondPage = await listPublishedGenerations("owner/repo", {
      fetcher,
      limit: 100,
      before: firstPage[firstPage.length - 1].generationId,
    });

    expect(firstPage).toHaveLength(100);
    expect(secondPage).toHaveLength(100);
    expect(firstPage[0].generationId).toBe(latestManifest.generationId);
    expect(secondPage[0].generationId).toBe(manifests[904].generationId);
    expect(calls.filter((url) => url.includes("generations/index.json"))).toHaveLength(2);
    expect(calls.filter((url) => url.includes("knowledge-graph.json"))).toHaveLength(200);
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

  it("preserves parallel edges with different metadata in remote comparisons", async () => {
    const firstId = "2026-12-06T00-02-30-000Z-111111111111";
    const secondId = "2026-12-06T00-03-30-000Z-222222222222";
    const firstGraph: KnowledgeGraph = {
      ...graph,
      project: { ...graph.project, gitCommitHash: "before" },
      edges: [
        { source: "file:src/index.ts", target: "file:src/index.ts", type: "calls", direction: "forward", weight: 0.2, description: "first relation" },
        { source: "file:src/index.ts", target: "file:src/index.ts", type: "calls", direction: "forward", weight: 0.8, description: "second relation" },
      ],
    };
    const secondGraph: KnowledgeGraph = {
      ...graph,
      project: { ...graph.project, gitCommitHash: "after" },
      edges: [
        { source: "file:src/index.ts", target: "file:src/index.ts", type: "calls", direction: "forward", weight: 0.2, description: "first relation" },
      ],
    };
    const makeManifest = (source: KnowledgeGraph, id: string): GenerationManifest => {
      const text = JSON.stringify(source, null, 2) + "\n";
      return {
        ...manifest,
        generationId: id,
        commitSha: source.project.gitCommitHash,
        graphSha256: createHash("sha256").update(text).digest("hex"),
        nodeCount: source.nodes.length,
        edgeCount: source.edges.length,
      };
    };
    const firstManifest = makeManifest(firstGraph, firstId);
    const secondManifest = makeManifest(secondGraph, secondId);
    const files = new Map([
      [`generations/${firstId}/manifest.json`, JSON.stringify(firstManifest)],
      [`generations/${firstId}/knowledge-graph.json`, JSON.stringify(firstGraph, null, 2) + "\n"],
      [`generations/${secondId}/manifest.json`, JSON.stringify(secondManifest)],
      [`generations/${secondId}/knowledge-graph.json`, JSON.stringify(secondGraph, null, 2) + "\n"],
    ]);
    const fetcher = (async (input: string | URL | Request) => {
      const url = String(input);
      const path = decodeURIComponent(url.split("/contents/")[1].split("?")[0]);
      return new Response(files.get(path) ?? "not found", { status: files.has(path) ? 200 : 404 });
    }) as typeof fetch;

    const diff = await comparePublishedGenerations("owner/repo", firstId, secondId, { fetcher });
    expect(diff.edges.changed).toContain(
      JSON.stringify(["file:src/index.ts", "calls", "file:src/index.ts"]),
    );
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

  it("accepts valid Git branch names containing plus and at-sign characters", async () => {
    for (const branch of ["release/v1.2+hotfix", "feature/@team"]) {
      const requested: string[] = [];
      const fetcher = (async (input: string | URL | Request) => {
        requested.push(String(input));
        return new Response("not found", { status: 404 });
      }) as typeof fetch;

      await expect(fetchLatestPublishedGraph("owner/repo", { branch, fetcher }))
        .rejects.toThrow(/Unable to read remote generation index|Unable to read latest graph pointer/);
      expect(requested.some((url) => url.includes(`ref=${encodeURIComponent(branch)}`))).toBe(true);
    }
  });

  it("rejects invalid Git branch ref formats", async () => {
    for (const branch of [
      "../main",
      "feature//main",
      "feature/..",
      "feature/@{name}",
      "feature/has space",
      "feature/name.lock",
      "feature/name?bad",
      "@",
    ]) {
      await expect(fetchLatestPublishedGraph("owner/repo", { branch }))
        .rejects.toThrow(/valid branch name/);
    }
    await expect(fetchLatestPublishedGraph("../repo")).rejects.toThrow(/owner\/name/);
  });
});
