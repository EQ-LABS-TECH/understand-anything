import { createHash } from "node:crypto";
import fs from "node:fs";
import { createServer, request as httpRequest, type IncomingHttpHeaders, type Server } from "node:http";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createDataEndpointsMiddleware } from "../../vite.config";

let graphRoot: string;
let otherProjectRoot: string | undefined;
let originalGraphDir: string | undefined;
const servers: Server[] = [];

function fixtureGraph(commitSha: string, summary = "Entry") {
  return {
    version: "1.0.0",
    project: {
      name: "fixture",
      languages: ["typescript"],
      frameworks: [],
      description: "Fixture graph",
      analyzedAt: "2026-12-06T00:00:00.000Z",
      gitCommitHash: commitSha,
    },
    nodes: [{
      id: "file:src/index.ts",
      type: "file",
      name: "index.ts",
      filePath: "src/index.ts",
      summary,
      tags: ["source"],
      complexity: "simple",
    }],
    edges: [],
    layers: [{ id: "layer:src", name: "src", description: "Source", nodeIds: ["file:src/index.ts"] }],
    tour: [],
  };
}

function writeGeneration(id: string, commitSha: string, summary: string, completedAt: string) {
  const graph = fixtureGraph(commitSha, summary);
  const graphText = JSON.stringify(graph, null, 2) + "\n";
  const generationDir = path.join(graphRoot, ".ua", "generations", id);
  fs.mkdirSync(generationDir, { recursive: true });
  const manifest = {
    generationId: id,
    repository: "owner/repo",
    requestedRef: "main",
    commitSha,
    analyzerVersion: "0.1.0",
    analyzerCommitSha: "a".repeat(40),
    schemaVersion: "1.0.0",
    trigger: "manual",
    mode: "full",
    startedAt: completedAt,
    completedAt,
    status: "success",
    graphSha256: createHash("sha256").update(graphText).digest("hex"),
    nodeCount: 1,
    edgeCount: 0,
  };
  fs.writeFileSync(path.join(generationDir, "knowledge-graph.json"), graphText);
  fs.writeFileSync(path.join(generationDir, "manifest.json"), JSON.stringify(manifest));
  return manifest;
}

async function startServer(token: string): Promise<string> {
  const middleware = createDataEndpointsMiddleware(token);
  const server = createServer((req, res) => middleware(req, res, () => {
    res.statusCode = 404;
    res.end();
  }));
  servers.push(server);
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve());
  });
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Missing test server address");
  return `http://127.0.0.1:${address.port}`;
}

function getJson(base: string, url: string): Promise<{ status: number; body: unknown; headers: IncomingHttpHeaders }> {
  return new Promise((resolve, reject) => {
    const req = httpRequest(`${base}${url}`, { agent: false }, (res) => {
      const chunks: Buffer[] = [];
      res.on("data", (chunk: Buffer) => chunks.push(chunk));
      res.on("end", () => resolve({
        status: res.statusCode ?? 0,
        headers: res.headers,
        body: Buffer.concat(chunks).toString("utf8")
          ? JSON.parse(Buffer.concat(chunks).toString("utf8"))
          : null,
      }));
    });
    req.once("error", reject);
    req.end();
  });
}

beforeEach(() => {
  originalGraphDir = process.env.GRAPH_DIR;
  graphRoot = fs.mkdtempSync(path.join(os.tmpdir(), "ua-dashboard-generations-"));
  process.env.GRAPH_DIR = graphRoot;
  fs.mkdirSync(path.join(graphRoot, ".ua"), { recursive: true });
  fs.writeFileSync(path.join(graphRoot, ".ua", "knowledge-graph.json"), JSON.stringify(fixtureGraph("head")));
});

afterEach(async () => {
  for (const server of servers.splice(0)) {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
  vi.restoreAllMocks();
  if (originalGraphDir === undefined) delete process.env.GRAPH_DIR;
  else process.env.GRAPH_DIR = originalGraphDir;
  fs.rmSync(graphRoot, { recursive: true, force: true });
  if (otherProjectRoot) fs.rmSync(otherProjectRoot, { recursive: true, force: true });
  otherProjectRoot = undefined;
});

describe("Dashboard graph generation endpoints", () => {
  it("requires the dashboard access token for generation history", async () => {
    const base = await startServer("test-token");
    await expect(getJson(base, "/graph-history.json")).resolves.toMatchObject({
      status: 403,
      body: { error: "Forbidden: missing or invalid token" },
    });
  });

  it("lists the latest generation and historical manifests", async () => {
    const firstId = "2026-12-06T00-00-00-000Z-abcdef123456";
    const secondId = "2026-12-06T00-01-00-000Z-fedcba654321";
    const first = writeGeneration(firstId, "commit-1", "Entry", "2026-12-06T00:00:00.000Z");
    const second = writeGeneration(secondId, "commit-2", "Updated", "2026-12-06T00:01:00.000Z");
    fs.writeFileSync(
      path.join(graphRoot, ".ua", "latest.json"),
      JSON.stringify({ generationId: secondId, commitSha: "commit-2", updatedAt: second.completedAt }),
    );
    const base = await startServer("test-token");

    const response = await getJson(base, "/graph-history.json?token=test-token");
    expect(response.status).toBe(200);
    const body = response.body as {
      latest: { generationId: string };
      generations: Array<{
        generationId: string;
        graphSha256: string;
        repository: string;
        requestedRef: string;
        analyzerVersion: string;
        analyzerCommitSha: string;
        schemaVersion: string;
        trigger: string;
        mode: string;
      }>;
    };
    expect(body.latest.generationId).toBe(secondId);
    expect(body.generations.map((item) => item.generationId)).toEqual([secondId, firstId]);
    expect(body.generations[1].graphSha256).toBe(first.graphSha256);
    expect(body.generations[1]).toMatchObject({
      repository: "owner/repo",
      requestedRef: "main",
      analyzerVersion: "0.1.0",
      schemaVersion: "1.0.0",
      trigger: "manual",
      mode: "full",
    });
  });

  it("marks every protected data endpoint as private and non-cacheable", async () => {
    const base = await startServer("test-token");
    const paths = [
      "/knowledge-graph.json",
      "/domain-graph.json",
      "/diff-overlay.json",
      "/meta.json",
      "/config.json",
      "/code-lessons.json",
      "/file-content.json?path=src/index.ts",
      "/graph-history.json",
      "/graph-diff.json?from=missing&to=missing",
    ];

    for (const path of paths) {
      const separator = path.includes("?") ? "&" : "?";
      const response = await getJson(base, `${path}${separator}token=test-token`);
      expect(response.headers["cache-control"]).toContain("no-store");
      expect(response.headers.pragma).toBe("no-cache");
      expect(response.headers.expires).toBe("0");
    }
  });

  it("serves sidecars only from the directory containing the selected graph", async () => {
    const currentDir = path.join(graphRoot, ".ua");
    const legacyDir = path.join(graphRoot, ".understand-anything");
    fs.mkdirSync(legacyDir, { recursive: true });
    const sidecars = [
      ["config.json", { autoUpdate: true, outputLanguage: "es", marker: "current" }, { autoUpdate: false, marker: "legacy" }],
      ["meta.json", { marker: "current" }, { marker: "legacy" }],
      ["diff-overlay.json", { marker: "current" }, { marker: "legacy" }],
      ["domain-graph.json", { marker: "current" }, { marker: "legacy" }],
    ] as const;
    for (const [name, current, legacy] of sidecars) {
      fs.writeFileSync(path.join(currentDir, name), JSON.stringify(current));
      fs.writeFileSync(path.join(legacyDir, name), JSON.stringify(legacy));
    }
    const base = await startServer("test-token");

    for (const name of ["config.json", "meta.json", "diff-overlay.json", "domain-graph.json"]) {
      const response = await getJson(base, `/${name}?token=test-token`);
      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({ marker: "current" });
    }

    for (const name of ["meta.json", "diff-overlay.json", "domain-graph.json"]) {
      fs.rmSync(path.join(currentDir, name));
      const response = await getJson(base, `/${name}?token=test-token`);
      expect(response.status).toBe(404);
      expect(response.body).toBeNull();
    }
    fs.rmSync(path.join(currentDir, "config.json"));
    await expect(getJson(base, "/config.json?token=test-token")).resolves.toMatchObject({
      status: 200,
      body: { autoUpdate: false, outputLanguage: "en" },
    });
  });

  it("does not fall back to config or metadata sidecars from another project in cwd", async () => {
    otherProjectRoot = fs.mkdtempSync(path.join(os.tmpdir(), "ua-dashboard-other-project-"));
    const otherUaDir = path.join(otherProjectRoot, ".ua");
    fs.mkdirSync(otherUaDir, { recursive: true });
    fs.writeFileSync(
      path.join(otherUaDir, "config.json"),
      JSON.stringify({ autoUpdate: true, outputLanguage: "fr", marker: "other-project" }),
    );
    fs.writeFileSync(
      path.join(otherUaDir, "meta.json"),
      JSON.stringify({ marker: "other-project" }),
    );
    vi.spyOn(process, "cwd").mockReturnValue(otherProjectRoot);

    const base = await startServer("test-token");
    const config = await getJson(base, "/config.json?token=test-token");
    const meta = await getJson(base, "/meta.json?token=test-token");

    expect(config.status).toBe(200);
    expect(config.body).toEqual({ autoUpdate: false, outputLanguage: "en" });
    expect(meta.status).toBe(404);
    expect(meta.body).toEqual({ error: "Not found" });
  });

  it("rejects history when latest pointer provenance does not match", async () => {
    const id = "2026-12-06T00-02-00-000Z-abcdef123456";
    const generation = writeGeneration(id, "commit-1", "Entry", "2026-12-06T00:02:00.000Z");
    fs.writeFileSync(
      path.join(graphRoot, ".ua", "latest.json"),
      JSON.stringify({ generationId: id, commitSha: "wrong-commit", updatedAt: generation.completedAt }),
    );
    const base = await startServer("test-token");

    const response = await getJson(base, "/graph-history.json?token=test-token");
    expect(response.status).toBe(500);
    expect(response.body).toMatchObject({ error: "Failed to read graph generation history" });
  });

  it("compares generation nodes and verifies their graph checksums", async () => {
    const firstId = "2026-12-06T00-00-00-000Z-abcdef123456";
    const secondId = "2026-12-06T00-01-00-000Z-fedcba654321";
    writeGeneration(firstId, "commit-1", "Entry", "2026-12-06T00:00:00.000Z");
    writeGeneration(secondId, "commit-2", "Updated", "2026-12-06T00:01:00.000Z");
    const base = await startServer("test-token");

    const response = await getJson(
      base,
      `/graph-diff.json?token=test-token&from=${firstId}&to=${secondId}`,
    );
    expect(response.status).toBe(200);
    const body = response.body as { nodes: { changed: string[] } };
    expect(body.nodes.changed).toContain("file:src/index.ts");

    fs.writeFileSync(
      path.join(graphRoot, ".ua", "generations", secondId, "knowledge-graph.json"),
      "{}",
    );
    const corrupted = await getJson(
      base,
      `/graph-diff.json?token=test-token&from=${firstId}&to=${secondId}`,
    );
    expect(corrupted.status).toBe(409);
  });
});
