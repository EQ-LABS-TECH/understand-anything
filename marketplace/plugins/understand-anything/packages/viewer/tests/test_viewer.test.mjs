// End-to-end tests for the standalone viewer (packages/viewer/bin/viewer.mjs).
// Spawns the real server against a fixture project and exercises the token
// gate, graph sanitisation, file-content allowlist, and .ua/legacy resolution.
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, rmSync, mkdirSync, writeFileSync, readFileSync, existsSync, symlinkSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join, dirname, resolve, basename } from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const VIEWER_BIN = join(
  REPO_ROOT,
  
  "packages",
  "viewer",
  "bin",
  "viewer.mjs",
);
const VIEWER_DIST = join(REPO_ROOT,  "packages", "viewer", "dist");

function fixtureGraph(gitCommitHash, filePath = "src/a.ts") {
  return {
    version: "1.0.0",
    project: {
      name: "fixture", languages: ["ts"], frameworks: [], description: "d",
      analyzedAt: "2026-07-17T00:00:00.000Z", gitCommitHash,
    },
    nodes: [
      {
        id: "file:src/a.ts", type: "file", name: "a.ts", filePath,
        summary: "s", tags: [], complexity: "simple",
      },
    ],
    edges: [],
    layers: [],
    tour: [],
  };
}

function writeGeneration(root, generationId, graph, completedAt) {
  const dataDir = join(root, ".ua");
  const generationDir = join(dataDir, "generations", generationId);
  mkdirSync(generationDir, { recursive: true });
  const graphText = JSON.stringify(graph, null, 2) + "\n";
  const manifest = {
    generationId,
    repository: "owner/repo",
    requestedRef: "main",
    commitSha: graph.project.gitCommitHash,
    analyzerVersion: "0.1.0",
    analyzerCommitSha: "a".repeat(40),
    schemaVersion: graph.version,
    trigger: "manual",
    mode: "full",
    startedAt: completedAt,
    completedAt,
    status: "success",
    graphSha256: createHash("sha256").update(graphText).digest("hex"),
    nodeCount: graph.nodes.length,
    edgeCount: graph.edges.length,
  };
  writeFileSync(join(generationDir, "knowledge-graph.json"), graphText);
  writeFileSync(join(generationDir, "manifest.json"), JSON.stringify(manifest));
  return manifest;
}

function git(projectRoot, ...args) {
  return execFileSync("git", args, {
    cwd: projectRoot,
    encoding: "utf8",
  }).trim();
}

function setupProject(dataDirName) {
  const root = mkdtempSync(join(tmpdir(), "ua-viewer-"));
  mkdirSync(join(root, "src"), { recursive: true });
  writeFileSync(join(root, "src", "a.ts"), "export const a = 1;\n");
  writeFileSync(join(root, "secret.txt"), "not in graph\n");
  git(root, "init");
  git(root, "config", "core.autocrlf", "false");
  git(root, "config", "user.email", "viewer-tests@example.com");
  git(root, "config", "user.name", "Viewer Tests");
  git(root, "add", "--all");
  git(root, "commit", "-m", "baseline");

  const dataDir = join(root, dataDirName);
  mkdirSync(dataDir, { recursive: true });
  writeFileSync(
    join(dataDir, "knowledge-graph.json"),
    JSON.stringify(fixtureGraph(git(root, "rev-parse", "HEAD"))),
  );
  return root;
}

/** Start the viewer and wait for the printed URL. Returns { proc, url, token, port }. */
function startViewer(projectRoot, options = {}) {
  return new Promise((resolvePromise, rejectPromise) => {
    const proc = spawn(
      process.execPath,
      [...(options.nodeArgs ?? []), VIEWER_BIN, projectRoot, "--no-open", "--port", "0"],
      { env: { ...process.env, ...(options.env ?? {}) }, stdio: ["ignore", "pipe", "pipe"] },
    );
    let out = "";
    const timer = setTimeout(() => {
      proc.kill();
      rejectPromise(new Error(`viewer did not start.\n${out}`));
    }, 10_000);
    const onData = (chunk) => {
      out += String(chunk);
      const m = out.match(/http:\/\/127\.0\.0\.1:(\d+)\/\?token=([a-f0-9]+)/);
      if (m) {
        clearTimeout(timer);
        resolvePromise({ proc, url: m[0], port: Number(m[1]), token: m[2] });
      }
    };
    proc.stdout.on("data", onData);
    proc.stderr.on("data", onData);
    proc.on("exit", (code) => {
      clearTimeout(timer);
      rejectPromise(new Error(`viewer exited with ${code}.\n${out}`));
    });
  });
}

describe.skipIf(!existsSync(VIEWER_DIST))("understand-anything-viewer", () => {
  let root;
  let viewer;

  beforeAll(async () => {
    root = setupProject(".ua");
    viewer = await startViewer(root);
  }, 15_000);

  afterAll(() => {
    viewer?.proc.kill();
    if (root) rmSync(root, { recursive: true, force: true });
  });

  const base = () => `http://127.0.0.1:${viewer.port}`;

  it("serves the embedded dashboard index", async () => {
    const res = await fetch(`${base()}/`);
    expect(res.status).toBe(200);
    expect(await res.text()).toContain("<!doctype html>");
  });

  it("rejects data requests without the token", async () => {
    const res = await fetch(`${base()}/knowledge-graph.json`);
    expect(res.status).toBe(403);
  });

  it("serves the graph from .ua/ with a valid token", async () => {
    const res = await fetch(`${base()}/knowledge-graph.json?token=${viewer.token}`);
    expect(res.status).toBe(200);
    const graph = await res.json();
    expect(graph.nodes).toHaveLength(1);
    expect(graph.nodes[0].filePath).toBe("src/a.ts");
  });

  it("serves a protected no-store freshness report", async () => {
    const denied = await fetch(`${base()}/staleness.json`);
    expect(denied.status).toBe(403);
    expect(denied.headers.get("cache-control")).toContain("no-store");

    const res = await fetch(
      `${base()}/staleness.json?token=${viewer.token}`,
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toContain("no-store");
    expect(await res.json()).toMatchObject({
      graphs: {
        knowledge: {
          status: "fresh",
          graphCommitHash: git(root, "rev-parse", "HEAD"),
          headCommitHash: git(root, "rev-parse", "HEAD"),
        },
      },
    });
  });

  it("aborts the Core Git freshness operation when the HTTP client disconnects", async () => {
    const preloadPath = join(root, "abort-git-preload.cjs");
    const gitStubPath = join(root, "slow-git-child.mjs");
    const markerPath = join(root, "abort-git-marker.txt");
    writeFileSync(gitStubPath, "setInterval(() => {}, 1_000);\n");
    writeFileSync(preloadPath, `
const childProcess = require("node:child_process");
const { syncBuiltinESMExports } = require("node:module");
const fs = require("node:fs");
const originalExecFile = childProcess.execFile;

childProcess.execFile = function (file, args, options, callback) {
  if (file !== "git") return originalExecFile.call(this, file, args, options, callback);
  fs.appendFileSync(process.env.UA_VIEWER_ABORT_MARKER, "started\\n");
  return originalExecFile.call(
    this,
    process.execPath,
    [process.env.UA_VIEWER_GIT_STUB],
    options,
    (error, stdout, stderr) => {
      if (error && (error.name === "AbortError" || options?.signal?.aborted)) {
        fs.appendFileSync(process.env.UA_VIEWER_ABORT_MARKER, "aborted\\n");
      }
      callback(error, stdout, stderr);
    },
  );
};

syncBuiltinESMExports();
`);
    const abortViewer = await startViewer(root, {
      nodeArgs: ["--require", preloadPath],
      env: { UA_VIEWER_ABORT_MARKER: markerPath, UA_VIEWER_GIT_STUB: gitStubPath },
    });

    const waitForMarker = async (expected) => {
      const deadline = Date.now() + 5_000;
      while (Date.now() < deadline) {
        if (existsSync(markerPath) && readFileSync(markerPath, "utf8").includes(expected)) return;
        await new Promise((resolvePromise) => setTimeout(resolvePromise, 10));
      }
      throw new Error(`Timed out waiting for Git operation marker: ${expected}`);
    };

    try {
      const controller = new AbortController();
      const request = fetch(
        `http://127.0.0.1:${abortViewer.port}/staleness.json?token=${abortViewer.token}`,
        { signal: controller.signal },
      );
      await waitForMarker("started");
      controller.abort();
      await expect(request).rejects.toMatchObject({ name: "AbortError" });
      await waitForMarker("aborted");
      expect(readFileSync(markerPath, "utf8")).toContain("started\naborted");
    } finally {
      abortViewer.proc.kill();
      rmSync(preloadPath, { force: true });
      rmSync(gitStubPath, { force: true });
      rmSync(markerPath, { force: true });
    }
  });

  it("marks every protected data endpoint as private and non-cacheable", async () => {
    const paths = [
      "/knowledge-graph.json",
      "/domain-graph.json",
      "/diff-overlay.json",
      "/meta.json",
      "/config.json",
      "/code-lessons.json",
      "/file-content.json?path=src/a.ts",
      "/staleness.json",
      "/graph-history.json",
      "/graph-diff.json?from=missing&to=missing",
    ];

    for (const path of paths) {
      const url = new URL(path, base());
      url.searchParams.set("token", viewer.token);
      const response = await fetch(url);
      expect(response.headers.get("cache-control")).toContain("no-store");
      expect(response.headers.get("pragma")).toBe("no-cache");
      expect(response.headers.get("expires")).toBe("0");
    }
  });

  it("serves protected generation history and latest pointer", async () => {
    const id = "2026-07-17T00-00-00-000Z-abcdef123456";
    const graph = fixtureGraph(git(root, "rev-parse", "HEAD"));
    const manifest = writeGeneration(root, id, graph, "2026-07-17T00:00:00.000Z");
    writeFileSync(
      join(root, ".ua", "latest.json"),
      JSON.stringify({ generationId: id, commitSha: graph.project.gitCommitHash, updatedAt: manifest.completedAt }),
    );

    expect((await fetch(`${base()}/graph-history.json`)).status).toBe(403);
    const res = await fetch(`${base()}/graph-history.json?token=${viewer.token}`);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      latest: { generationId: id },
      generations: [{ generationId: id, graphSha256: manifest.graphSha256 }],
    });
  });

  it("omits historical generations whose manifest does not match their graph", async () => {
    const latestId = "2026-07-17T00-04-00-000Z-abcdef123456";
    const invalidId = "2026-07-17T00-03-00-000Z-fedcba654321";
    const commit = git(root, "rev-parse", "HEAD");
    const latest = writeGeneration(root, latestId, fixtureGraph(commit), "2026-07-17T00:04:00.000Z");
    const invalid = writeGeneration(root, invalidId, fixtureGraph(commit), "2026-07-17T00:03:00.000Z");
    writeFileSync(join(root, ".ua", "generations", invalidId, "manifest.json"),
      JSON.stringify({ ...invalid, nodeCount: invalid.nodeCount + 1 }));
    writeFileSync(join(root, ".ua", "latest.json"),
      JSON.stringify({ generationId: latestId, commitSha: commit, updatedAt: latest.completedAt }));
    const response = await fetch(`${base()}/graph-history.json?token=${viewer.token}`);
    expect(response.status).toBe(200);
    const generationIds = (await response.json()).generations.map((item) => item.generationId);
    expect(generationIds).toContain(latestId);
    expect(generationIds).not.toContain(invalidId);
  });

  it("rejects a checksum-matching graph that fails Core structural validation", async () => {
    const firstId = "2026-07-17T00-05-00-000Z-abcdef123456";
    const secondId = "2026-07-17T00-06-00-000Z-fedcba654321";
    const commit = git(root, "rev-parse", "HEAD");
    writeGeneration(root, firstId, fixtureGraph(commit), "2026-07-17T00:05:00.000Z");
    const second = writeGeneration(root, secondId, fixtureGraph(commit), "2026-07-17T00:06:00.000Z");
    const invalidGraphText = "{}\n";
    writeFileSync(join(root, ".ua", "generations", secondId, "knowledge-graph.json"), invalidGraphText);
    writeFileSync(join(root, ".ua", "generations", secondId, "manifest.json"), JSON.stringify({
      ...second, graphSha256: createHash("sha256").update(invalidGraphText).digest("hex"),
      nodeCount: 0, edgeCount: 0,
    }));
    const response = await fetch(`${base()}/graph-diff.json?token=${viewer.token}&from=${firstId}&to=${secondId}`);
    expect(response.status).toBe(409);
  });

  it("serves a protected node and edge comparison between generations", async () => {
    const firstId = "2026-07-17T00-00-00-000Z-abcdef123456";
    const secondId = "2026-07-17T00-01-00-000Z-fedcba654321";
    const commit = git(root, "rev-parse", "HEAD");
    const first = fixtureGraph(commit);
    const second = {
      ...first,
      nodes: [{ ...first.nodes[0], summary: "Updated summary" }],
    };
    writeGeneration(root, firstId, first, "2026-07-17T00:00:00.000Z");
    writeGeneration(root, secondId, second, "2026-07-17T00:01:00.000Z");

    const denied = await fetch(
      `${base()}/graph-diff.json?from=${firstId}&to=${secondId}`,
    );
    expect(denied.status).toBe(403);

    const res = await fetch(
      `${base()}/graph-diff.json?token=${viewer.token}&from=${firstId}&to=${secondId}`,
    );
    expect(res.status).toBe(200);
    const diff = await res.json();
    expect(diff.nodes.changed).toContain("file:src/a.ts");
    expect(diff.nodes.added).toEqual([]);
    expect(diff.nodes.removed).toEqual([]);
  });

  it("preserves parallel edges with different metadata in graph diffs", async () => {
    const firstId = "2026-07-17T00-02-00-000Z-abcdef123456";
    const secondId = "2026-07-17T00-03-00-000Z-fedcba654321";
    const commit = git(root, "rev-parse", "HEAD");
    const first = fixtureGraph(commit);
    const shared = {
      source: first.nodes[0].id,
      target: first.nodes[0].id,
      type: "calls",
      direction: "forward",
    };
    first.edges = [
      { ...shared, weight: 0.2, description: "first relation" },
      { ...shared, weight: 0.8, description: "second relation" },
    ];
    const second = { ...first, edges: [{ ...shared, weight: 0.2, description: "first relation" }] };
    writeGeneration(root, firstId, first, "2026-07-17T00:02:00.000Z");
    writeGeneration(root, secondId, second, "2026-07-17T00:03:00.000Z");

    const response = await fetch(
      `${base()}/graph-diff.json?token=${viewer.token}&from=${firstId}&to=${secondId}`,
    );
    expect(response.status).toBe(200);
    const diff = await response.json();
    expect(diff.edges.changed).toContain(
      JSON.stringify([first.nodes[0].id, "calls", first.nodes[0].id]),
    );
  });

  it("serves file content only for files listed in the graph", async () => {
    const ok = await fetch(
      `${base()}/file-content.json?token=${viewer.token}&path=${encodeURIComponent("src/a.ts")}`,
    );
    expect(ok.status).toBe(200);
    const body = await ok.json();
    expect(body.content).toContain("export const a");
    expect(body.language).toBe("typescript");

    const denied = await fetch(
      `${base()}/file-content.json?token=${viewer.token}&path=secret.txt`,
    );
    expect(denied.status).toBe(404);
  });

  it("sanitises sibling-prefix absolute paths in graph JSON", async () => {
    const sibling = `${root}-backup/private/config.ts`;
    writeFileSync(
      join(root, ".ua", "knowledge-graph.json"),
      JSON.stringify(fixtureGraph(git(root, "rev-parse", "HEAD"), sibling)),
    );
    const response = await fetch(
      `${base()}/knowledge-graph.json?token=${viewer.token}`,
    );
    expect(response.status).toBe(200);
    const graph = await response.json();
    expect(graph.nodes[0].filePath).toBe("config.ts");
  });

  it("rejects a source file replaced by an external symlink", async (context) => {
    const external = join(dirname(root), `${basename(root)}-secret.ts`);
    writeFileSync(external, "PRIVATE OUTSIDE CONTENT");
    try {
      rmSync(join(root, "src", "a.ts"), { force: true });
      try {
        symlinkSync(external, join(root, "src", "a.ts"), "file");
      } catch {
        context.skip();
        return;
      }
      const response = await fetch(
        `${base()}/file-content.json?token=${viewer.token}&path=${encodeURIComponent("src/a.ts")}`,
      );
      expect(response.status).toBe(404);
      expect(await response.text()).not.toContain("PRIVATE OUTSIDE CONTENT");
    } finally {
      rmSync(external, { force: true });
    }
  });

  it("rejects a parent directory replaced by an external symlink", async (context) => {
    const externalDir = join(dirname(root), `${basename(root)}-external`);
    mkdirSync(externalDir, { recursive: true });
    writeFileSync(join(externalDir, "a.ts"), "PRIVATE PARENT CONTENT");
    try {
      rmSync(join(root, "src"), { recursive: true, force: true });
      try {
        symlinkSync(externalDir, join(root, "src"), "dir");
      } catch {
        context.skip();
        return;
      }
      const response = await fetch(
        `${base()}/file-content.json?token=${viewer.token}&path=${encodeURIComponent("src/a.ts")}`,
      );
      expect(response.status).toBe(404);
      expect(await response.text()).not.toContain("PRIVATE PARENT CONTENT");
    } finally {
      rmSync(externalDir, { recursive: true, force: true });
    }
  });

  it("rejects path traversal in file-content", async () => {
    const res = await fetch(
      `${base()}/file-content.json?token=${viewer.token}&path=${encodeURIComponent("../outside.txt")}`,
    );
    expect(res.status).toBe(400);
  });

  it("blocks static requests escaping dist/", async () => {
    const res = await fetch(`${base()}/%2e%2e/package.json`);
    expect([403, 404]).toContain(res.status);
  });

  it("serves code lessons from the data directory", async () => {
    // Absent file → 404; the dashboard renders the viewer without lessons.
    const missing = await fetch(`${base()}/code-lessons.json?token=${viewer.token}`);
    expect(missing.status).toBe(404);

    const lessons = {
      version: 1,
      generatedAt: "2026-10-22T00:00:00.000Z",
      files: {
        "src/a.ts": {
          overview: "Entry fixture.",
          sections: [
            { title: "The export", lineRange: [1, 1], explanation: "Declares a.", tourOrder: 1 },
          ],
        },
      },
    };
    writeFileSync(join(root, ".ua", "code-lessons.json"), JSON.stringify(lessons));

    const denied = await fetch(`${base()}/code-lessons.json`);
    expect(denied.status).toBe(403);

    const res = await fetch(`${base()}/code-lessons.json?token=${viewer.token}`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.files["src/a.ts"].overview).toBe("Entry fixture.");
    expect(body.files["src/a.ts"].sections[0].lineRange).toEqual([1, 1]);

    rmSync(join(root, ".ua", "code-lessons.json"));
  });

  it("rejects a symlinked UA data directory at startup", async () => {
    const linkedRoot = setupProject(".ua");
    const externalDir = join(dirname(linkedRoot), `${basename(linkedRoot)}-external-ua`);
    mkdirSync(externalDir, { recursive: true });
    writeFileSync(join(externalDir, "knowledge-graph.json"), JSON.stringify(fixtureGraph(git(linkedRoot, "rev-parse", "HEAD"))));
    rmSync(join(linkedRoot, ".ua"), { recursive: true, force: true });
    symlinkSync(externalDir, join(linkedRoot, ".ua"), process.platform === "win32" ? "junction" : "dir");

    try {
      await expect(startViewer(linkedRoot)).rejects.toThrow(/symbolic links are not allowed/);
    } finally {
      rmSync(linkedRoot, { recursive: true, force: true });
      rmSync(externalDir, { recursive: true, force: true });
    }
  }, 15_000);

  it.skipIf(process.platform === "win32")("rejects a symlinked graph file at startup", async () => {
    const linkedRoot = setupProject(".ua");
    const externalGraph = join(dirname(linkedRoot), `${basename(linkedRoot)}-external-graph.json`);
    writeFileSync(externalGraph, JSON.stringify(fixtureGraph(git(linkedRoot, "rev-parse", "HEAD"))));
    rmSync(join(linkedRoot, ".ua", "knowledge-graph.json"), { force: true });
    symlinkSync(externalGraph, join(linkedRoot, ".ua", "knowledge-graph.json"), "file");

    try {
      await expect(startViewer(linkedRoot)).rejects.toThrow(/symbolic links are not allowed/);
    } finally {
      rmSync(linkedRoot, { recursive: true, force: true });
      rmSync(externalGraph, { force: true });
    }
  }, 15_000);

  it("rejects a symlinked generations directory when reading history", async () => {
    const linkedRoot = setupProject(".ua");
    const linkedViewer = await startViewer(linkedRoot);
    const externalHistory = join(dirname(linkedRoot), `${basename(linkedRoot)}-external-generations`);
    mkdirSync(externalHistory, { recursive: true });
    try {
      symlinkSync(externalHistory, join(linkedRoot, ".ua", "generations"), process.platform === "win32" ? "junction" : "dir");
      const response = await fetch(`http://127.0.0.1:${linkedViewer.port}/graph-history.json?token=${linkedViewer.token}`);
      expect(response.status).toBe(500);
      expect(await response.text()).not.toContain("external-generations");
    } finally {
      linkedViewer.proc.kill();
      rmSync(linkedRoot, { recursive: true, force: true });
      rmSync(externalHistory, { recursive: true, force: true });
    }
  }, 15_000);

  it("falls back to legacy .understand-anything/ projects", async () => {
    const legacyRoot = setupProject(".understand-anything");
    const legacyViewer = await startViewer(legacyRoot);
    try {
      const res = await fetch(
        `http://127.0.0.1:${legacyViewer.port}/knowledge-graph.json?token=${legacyViewer.token}`,
      );
      expect(res.status).toBe(200);
      expect((await res.json()).nodes).toHaveLength(1);
    } finally {
      legacyViewer.proc.kill();
      rmSync(legacyRoot, { recursive: true, force: true });
    }
  }, 15_000);
});

/** Hold a loopback port; resolves null if something else already holds it. */
function occupyPort(port) {
  return new Promise((resolvePromise) => {
    const server = createServer();
    server.once("error", () => resolvePromise(null));
    server.listen(port, "127.0.0.1", () => resolvePromise(server));
  });
}

describe.skipIf(!existsSync(VIEWER_DIST))("understand-anything-viewer port fallback", () => {
  it("announces the dashboard once after skipping busy ports", async () => {
    const root = setupProject(".ua");
    // Hold the default port and the next one so the viewer has to retry twice.
    const blockers = await Promise.all([5173, 5174].map(occupyPort));
    const proc = spawn(process.execPath, [VIEWER_BIN, root, "--no-open"], {
      env: { ...process.env },
      stdio: ["ignore", "pipe", "pipe"],
    });
    try {
      const out = await new Promise((resolvePromise, rejectPromise) => {
        let text = "";
        const timer = setTimeout(() => {
          rejectPromise(new Error(`viewer did not start.\n${text}`));
        }, 10_000);
        const onData = (chunk) => {
          text += String(chunk);
          if (text.includes("Dashboard URL")) {
            clearTimeout(timer);
            // Every 'listening' callback fires in the same tick; give the pipe a moment.
            setTimeout(() => resolvePromise(text), 500);
          }
        };
        proc.stdout.on("data", onData);
        proc.stderr.on("data", onData);
      });
      expect(out.match(/Dashboard URL/g)).toHaveLength(1);
      const ports = [...out.matchAll(/127\.0\.0\.1:(\d+)\//g)].map((m) => Number(m[1]));
      expect(ports).toHaveLength(1);
      expect(ports[0]).toBeGreaterThan(5174);
    } finally {
      proc.kill();
      for (const blocker of blockers) blocker?.close();
      rmSync(root, { recursive: true, force: true });
    }
  }, 15_000);
});
