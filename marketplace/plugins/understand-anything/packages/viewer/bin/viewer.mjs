#!/usr/bin/env node
/**
 * understand-anything-viewer — serve a generated knowledge graph in the
 * dashboard UI with nothing but Node.js. Read-only, no Claude Code, no LLM.
 *
 * Usage:
 *     understand-anything-viewer [project-dir] [--port <n>] [--no-open]
 *
 * The project directory (default: cwd) must contain a data directory —
 * `.ua/` or legacy `.understand-anything/` — with a knowledge-graph.json
 * produced by /understand.
 *
 * Security model mirrors the dashboard dev server (vite.config.ts):
 *   - binds to 127.0.0.1 only
 *   - every data endpoint requires the one-time ?token= printed at startup
 *   - graph JSON is served with node filePaths relativised to the project
 *   - /file-content.json only serves files listed in the graph, capped at
 *     1 MB, never binary
 */
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import crypto from "node:crypto";
import { validateGraph } from "@understand-anything/core/schema";
import { resolveUaPath } from "@understand-anything/core";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getGraphFreshnessBatch } from "./dist/staleness.js";

const DIST_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "dist");
const MAX_SOURCE_FILE_BYTES = 1024 * 1024;
// ── CLI args ───────────────────────────────────────────────────────────────

const args = process.argv.slice(2);
let projectRoot = process.cwd();
let host = process.env.UNDERSTAND_HOST || "127.0.0.1";
let port = 5173;
let portExplicit = false;
let openBrowser = true;

for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === "--host") {
    host = args[++i];
    if (!host || host.startsWith("-")) {
      console.error("Error: --host requires a hostname or IP address");
      process.exit(1);
    }
  } else if (a === "--port") {
    port = Number(args[++i]);
    portExplicit = true;
    // 0 asks the OS for any free port.
    if (!Number.isInteger(port) || port < 0 || port > 65535) {
      console.error("Error: --port must be an integer between 0 and 65535");
      process.exit(1);
    }
  } else if (a === "--no-open") {
    openBrowser = false;
  } else if (a === "--help" || a === "-h") {
    console.log("Usage: understand-anything-viewer [project-dir] [--host <host>] [--port <n>] [--no-open]");
    process.exit(0);
  } else if (!a.startsWith("-")) {
    projectRoot = path.resolve(a);
  } else {
    console.error(`Error: unknown option ${a}`);
    process.exit(1);
  }
}

if (!fs.existsSync(DIST_DIR)) {
  console.error(
    "Error: embedded dashboard build not found. This tarball was packed " +
    "without running the build — run `pnpm --filter understand-anything-viewer build` first.",
  );
  process.exit(1);
}

projectRoot = fs.realpathSync(projectRoot);
let graphDir;
let graphPath;
try {
  graphDir = resolveUaPath(projectRoot);
  graphPath = resolveUaPath(projectRoot, "knowledge-graph.json");
} catch (error) {
  console.error(`Error: unsafe UA data path: ${error.message}`);
  process.exit(1);
}

if (!fs.existsSync(graphPath)) {
  console.error(
    `Error: no knowledge graph found under ${projectRoot}\n` +
    "Expected .ua/knowledge-graph.json (or legacy .understand-anything/). " +
    "Generate one with /understand first, or pass the project directory as an argument.",
  );
  process.exit(1);
}

const ACCESS_TOKEN = process.env.UNDERSTAND_ACCESS_TOKEN || crypto.randomBytes(16).toString("hex");

// ── Helpers (mirroring vite.config.ts) ────────────────────────────────────

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(payload));
}

function setNoStoreHeaders(res) {
  res.setHeader("Cache-Control", "no-store, private, max-age=0");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
}

function normalizeGraphPath(filePath) {
  const rawPath = path.isAbsolute(filePath)
    ? filePath.startsWith(projectRoot)
      ? path.relative(projectRoot, filePath)
      : null
    : filePath;
  if (rawPath === null) return null;
  const normalized = path.normalize(rawPath);
  if (
    !normalized ||
    normalized === "." ||
    normalized.includes("\0") ||
    normalized === ".." ||
    normalized.startsWith(`..${path.sep}`) ||
    path.isAbsolute(normalized)
  ) {
    return null;
  }
  return normalized.split(path.sep).join("/");
}

function graphFilePathSet() {
  const allowed = new Set();
  try {
    const raw = JSON.parse(fs.readFileSync(resolveUaPath(projectRoot, "knowledge-graph.json"), "utf-8"));
    for (const node of raw.nodes ?? []) {
      if (typeof node.filePath !== "string") continue;
      const normalized = normalizeGraphPath(node.filePath);
      if (normalized) allowed.add(normalized);
    }
  } catch {
    return allowed;
  }
  return allowed;
}

function detectLanguage(filePath) {
  const ext = path.extname(filePath).slice(1).toLowerCase();
  const byExt = {
    bash: "bash", c: "c", cc: "cpp", cpp: "cpp", cs: "csharp", css: "css",
    go: "go", h: "c", hpp: "cpp", html: "markup", java: "java",
    js: "javascript", jsx: "jsx", json: "json", md: "markdown",
    mjs: "javascript", py: "python", rb: "ruby", rs: "rust", sh: "bash",
    ts: "typescript", tsx: "tsx", txt: "text", yaml: "yaml", yml: "yaml",
  };
  return byExt[ext] ?? "text";
}

function isPathWithinRoot(root, candidate) {
  const relativePath = path.relative(path.resolve(root), path.resolve(candidate));
  return relativePath === "" || (
    relativePath !== ".." &&
    !relativePath.startsWith(`..${path.sep}`) &&
    !path.isAbsolute(relativePath)
  );
}

function sanitiseGraphFilePath(filePath) {
  if (path.isAbsolute(filePath)) {
    if (isPathWithinRoot(projectRoot, filePath)) {
      return path.relative(path.resolve(projectRoot), path.resolve(filePath))
        .split(path.sep).join("/");
    }
    return path.basename(filePath);
  }
  return path.win32.isAbsolute(filePath) ? path.win32.basename(filePath) : filePath;
}

function readRegularFileWithinRoot(root, candidate) {
  let descriptor;
  try {
    const realRoot = fs.realpathSync(root);
    const requestedRelative = path.relative(root, candidate);
    const realCandidate = path.resolve(realRoot, requestedRelative);
    if (!isPathWithinRoot(realRoot, realCandidate)) return null;

    let current = realRoot;
    for (const segment of path.relative(realRoot, realCandidate).split(path.sep)) {
      if (!segment || segment === ".") continue;
      current = path.join(current, segment);
      if (fs.lstatSync(current).isSymbolicLink()) return null;
    }

    const realFile = fs.realpathSync(realCandidate);
    if (!isPathWithinRoot(realRoot, realFile)) return null;
    const noFollow = process.platform === "win32" ? 0 : (fs.constants.O_NOFOLLOW ?? 0);
    const flags = fs.constants.O_RDONLY | noFollow;
    descriptor = fs.openSync(realFile, flags);
    const stat = fs.fstatSync(descriptor);
    if (!stat.isFile()) return null;
    if (stat.size > MAX_SOURCE_FILE_BYTES) return { stat, buffer: null };
    return { stat, buffer: fs.readFileSync(descriptor) };
  } catch {
    return null;
  } finally {
    if (descriptor !== undefined) fs.closeSync(descriptor);
  }
}

function readSourceFile(url) {
  const reject = (message, statusCode = 400) => ({ statusCode, payload: { error: message } });
  const requestedPath = url.searchParams.get("path") ?? "";
  if (!requestedPath) return reject("Missing path");
  if (requestedPath.includes("\0")) return reject("Invalid path");
  if (path.isAbsolute(requestedPath) || path.win32.isAbsolute(requestedPath)) return reject("Absolute paths are not allowed");

  const normalizedPath = path.normalize(requestedPath);
  if (
    normalizedPath === "." ||
    normalizedPath.startsWith(`..${path.sep}`) ||
    normalizedPath === ".." ||
    path.isAbsolute(normalizedPath)
  ) {
    return reject("Path must stay inside the project");
  }

  const absoluteFile = path.resolve(projectRoot, normalizedPath);
  const relativeToRoot = path.relative(path.resolve(projectRoot), absoluteFile);
  if (!relativeToRoot || !isPathWithinRoot(projectRoot, absoluteFile)) {
    return reject("Path must stay inside the project");
  }
  const safeRelativePath = relativeToRoot.split(path.sep).join("/");
  if (!graphFilePathSet().has(safeRelativePath)) {
    return reject("File is not in the knowledge graph", 404);
  }

  const file = readRegularFileWithinRoot(projectRoot, absoluteFile);
  if (!file) return reject("File not found or symbolic links are not allowed", 404);
  const { stat, buffer } = file;
  if (stat.size > MAX_SOURCE_FILE_BYTES) return reject("File is too large to preview", 413);
  if (!buffer) return reject("File could not be read", 404);
  if (buffer.includes(0)) return reject("Binary files cannot be previewed", 415);

  const content = buffer.toString("utf8");
  return {
    statusCode: 200,
    payload: {
      path: safeRelativePath,
      language: detectLanguage(relativeToRoot),
      content,
      sizeBytes: buffer.byteLength,
      lineCount: content.length === 0 ? 0 : content.split(/\r\n|\n|\r/).length,
    },
  };
}

function serveGraphJson(res, fileName) {
  let candidate;
  try {
    candidate = resolveUaPath(projectRoot, fileName);
  } catch {
    sendJson(res, 500, { error: "Unsafe UA data path" });
    return;
  }
  if (fs.existsSync(candidate)) {
    try {
      const raw = JSON.parse(fs.readFileSync(resolveUaPath(projectRoot, fileName), "utf-8"));
      // Sanitise absolute node filePaths so the developer's directory
      // layout is never sent to the browser.
      if (Array.isArray(raw.nodes)) {
        raw.nodes = raw.nodes.map((node) => {
          if (typeof node.filePath !== "string") return node;
          const abs = node.filePath;
          return { ...node, filePath: sanitiseGraphFilePath(abs) };
        });
      }
      sendJson(res, 200, raw);
    } catch {
      sendJson(res, 500, { error: "Failed to read graph file" });
    }
    return;
  }
  if (fileName === "knowledge-graph.json") {
    sendJson(res, 404, { error: "No knowledge graph found. Run /understand first." });
  } else {
    res.statusCode = 404;
    res.end();
  }
}

function readGraphMetadata(fileName) {
  const graph = JSON.parse(
    fs.readFileSync(resolveUaPath(projectRoot, fileName), "utf-8"),
  );
  return {
    graphCommitHash:
      typeof graph.project?.gitCommitHash === "string"
        ? graph.project.gitCommitHash
        : undefined,
    lastAnalyzedAt:
      typeof graph.project?.analyzedAt === "string"
        ? graph.project.analyzedAt
        : undefined,
  };
}

async function readGraphFreshness(signal) {
  let knowledgeGraph;
  let domainGraph;
  try {
    knowledgeGraph = resolveUaPath(projectRoot, "knowledge-graph.json");
    domainGraph = resolveUaPath(projectRoot, "domain-graph.json");
  } catch {
    return {
      statusCode: 500,
      payload: { error: "Unsafe UA data path" },
    };
  }
  if (!fs.existsSync(knowledgeGraph)) {
    return {
      statusCode: 404,
      payload: { error: "No knowledge graph found. Run /understand first." },
    };
  }

  let inputs;
  try {
    inputs = {
      knowledge: readGraphMetadata("knowledge-graph.json"),
      ...(fs.existsSync(domainGraph)
        ? { domain: readGraphMetadata("domain-graph.json") }
        : {}),
    };
  } catch {
    return {
      statusCode: 500,
      payload: { error: "Failed to read graph file" },
    };
  }

  return {
    statusCode: 200,
    payload: {
      graphs: await getGraphFreshnessBatch(projectRoot, inputs, { signal }),
    },
  };
}

const GENERATION_ID_PATTERN = /^[0-9TZ-]+-[a-f0-9]{12}$/;
const ANALYZER_COMMIT_SHA_PATTERN = /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/i;

function stableJson(value) {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stableJson(value[key])}`).join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

function readGeneration(generationId) {
  if (!GENERATION_ID_PATTERN.test(generationId)) {
    throw Object.assign(new Error("Invalid generation ID"), { statusCode: 400 });
  }
  const graphPath = resolveUaPath(projectRoot, "generations", generationId, "knowledge-graph.json");
  const manifestPath = resolveUaPath(projectRoot, "generations", generationId, "manifest.json");
  if (!fs.existsSync(graphPath) || !fs.existsSync(manifestPath)) {
    throw Object.assign(new Error("Generation not found"), { statusCode: 404 });
  }
  const graphText = fs.readFileSync(graphPath, "utf8");
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  const checksum = crypto.createHash("sha256").update(graphText).digest("hex");
  const graph = JSON.parse(graphText);
  const validation = validateGraph(graph);
  if (!manifest || typeof manifest !== "object" || !validation.success
    || manifest.generationId !== generationId || manifest.status !== "success"
    || manifest.graphSha256 !== checksum || manifest.schemaVersion !== graph.version
    || graph.project?.gitCommitHash !== manifest.commitSha
    || !Number.isInteger(manifest.nodeCount) || manifest.nodeCount !== graph.nodes.length
    || !Number.isInteger(manifest.edgeCount) || manifest.edgeCount !== graph.edges.length
    || (manifest.analyzerCommitSha !== undefined
      && !ANALYZER_COMMIT_SHA_PATTERN.test(manifest.analyzerCommitSha))) {
    throw Object.assign(new Error("Generation checksum, graph, or manifest mismatch"), { statusCode: 409 });
  }
  return { graph, manifest };
}

function readGenerationHistory() {
  const historyDir = resolveUaPath(projectRoot, "generations");
  if (!fs.existsSync(historyDir)) return { latest: null, generations: [] };
  const latestPath = resolveUaPath(projectRoot, "latest.json");
  const latest = fs.existsSync(latestPath)
    ? JSON.parse(fs.readFileSync(latestPath, "utf8"))
    : null;
  const generations = fs.readdirSync(historyDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && GENERATION_ID_PATTERN.test(entry.name))
    .map((entry) => {
      try {
        return readGeneration(entry.name).manifest;
      } catch {
        return null;
      }
    })
    .filter(Boolean)
    .sort((a, b) => b.completedAt.localeCompare(a.completedAt));
  if (latest) {
    if (typeof latest.generationId !== "string" || !GENERATION_ID_PATTERN.test(latest.generationId)
      || typeof latest.commitSha !== "string" || !Number.isFinite(Date.parse(latest.updatedAt))) {
      throw new Error("Latest generation pointer is invalid");
    }
    const latestGeneration = generations.find((item) => item.generationId === latest.generationId);
    if (!latestGeneration || latestGeneration.commitSha !== latest.commitSha
      || latestGeneration.completedAt !== latest.updatedAt) {
      throw new Error("Latest generation pointer provenance does not match its manifest");
    }
  }
  return { latest, generations };
}

function compareGenerationGraphs(fromId, toId) {
  const from = readGeneration(fromId).graph;
  const to = readGeneration(toId).graph;
  const keyed = (items, key) => {
    const groups = new Map();
    for (const item of items) {
      const id = key(item);
      const values = groups.get(id) ?? [];
      values.push(stableJson(item));
      groups.set(id, values);
    }
    return new Map([...groups].map(([id, values]) => [id, JSON.stringify(values.sort())]));
  };
  const compare = (before, after) => {
    const added = [];
    const removed = [];
    const changed = [];
    for (const [id, value] of after) {
      if (!before.has(id)) added.push(id);
      else if (before.get(id) !== value) changed.push(id);
    }
    for (const id of before.keys()) if (!after.has(id)) removed.push(id);
    return { added: added.sort(), removed: removed.sort(), changed: changed.sort() };
  };
  return {
    from: fromId,
    to: toId,
    nodes: compare(
      keyed(from.nodes ?? [], (node) => node.id),
      keyed(to.nodes ?? [], (node) => node.id),
    ),
    edges: compare(
      keyed(from.edges ?? [], (edge) => JSON.stringify([edge.source, edge.type, edge.target])),
      keyed(to.edges ?? [], (edge) => JSON.stringify([edge.source, edge.type, edge.target])),
    ),
  };
}

const CONTENT_TYPES = {
  ".css": "text/css", ".html": "text/html", ".ico": "image/x-icon",
  ".js": "text/javascript", ".json": "application/json", ".map": "application/json",
  ".png": "image/png", ".svg": "image/svg+xml", ".txt": "text/plain",
  ".wasm": "application/wasm", ".woff": "font/woff", ".woff2": "font/woff2",
};

function serveStatic(res, pathname) {
  const relative = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  const absolute = path.resolve(DIST_DIR, relative);
  if (absolute !== DIST_DIR && !absolute.startsWith(DIST_DIR + path.sep)) {
    res.statusCode = 403;
    res.end("Forbidden");
    return;
  }
  if (!fs.existsSync(absolute) || !fs.statSync(absolute).isFile()) {
    res.statusCode = 404;
    res.end("Not found");
    return;
  }
  res.setHeader("Content-Type", CONTENT_TYPES[path.extname(absolute).toLowerCase()] ?? "application/octet-stream");
  res.end(fs.readFileSync(absolute));
}

// ── Server ────────────────────────────────────────────────────────────────

const PROTECTED = new Set([
  "/knowledge-graph.json",
  "/domain-graph.json",
  "/diff-overlay.json",
  "/meta.json",
  "/config.json",
  "/code-lessons.json",
  "/file-content.json",
  "/staleness.json",
  "/graph-history.json",
  "/graph-diff.json",
]);

const server = createServer((req, res) => {
  const url = new URL(req.url ?? "/", "http://127.0.0.1");
  const pathname = url.pathname;

  if (!PROTECTED.has(pathname)) {
    serveStatic(res, pathname);
    return;
  }

  setNoStoreHeaders(res);

  if (url.searchParams.get("token") !== ACCESS_TOKEN) {
    sendJson(res, 403, { error: "Forbidden: missing or invalid token" });
    return;
  }

  if (pathname === "/file-content.json") {
    const result = readSourceFile(url);
    sendJson(res, result.statusCode, result.payload);
    return;
  }

  if (pathname === "/graph-history.json") {
    try {
      sendJson(res, 200, readGenerationHistory());
    } catch {
      sendJson(res, 500, { error: "Failed to read graph generation history" });
    }
    return;
  }

  if (pathname === "/graph-diff.json") {
    const from = url.searchParams.get("from") ?? "";
    const to = url.searchParams.get("to") ?? "";
    if (!from || !to) {
      sendJson(res, 400, { error: "Both from and to generation IDs are required" });
      return;
    }
    try {
      sendJson(res, 200, compareGenerationGraphs(from, to));
    } catch (err) {
      sendJson(res, err.statusCode ?? 500, { error: err.message });
    }
    return;
  }

  if (pathname === "/staleness.json") {
    const controller = new AbortController();
    const abortIfDisconnected = () => { if (!res.writableEnded) controller.abort(); };
    const cleanup = () => { req.removeListener("aborted", abortIfDisconnected); res.removeListener("close", abortIfDisconnected); };
    req.once("aborted", abortIfDisconnected);
    res.once("close", abortIfDisconnected);
    void readGraphFreshness(controller.signal)
      .then((result) => { if (!controller.signal.aborted && !res.destroyed) sendJson(res, result.statusCode, result.payload); })
      .catch(() => { if (!controller.signal.aborted && !res.destroyed) sendJson(res, 500, { error: "Failed to read graph freshness" }); })
      .finally(cleanup);
    return;
  }

  if (pathname === "/config.json") {
    let candidate;
    try {
      candidate = resolveUaPath(projectRoot, "config.json");
    } catch {
      sendJson(res, 500, { error: "Unsafe UA data path" });
      return;
    }
    if (fs.existsSync(candidate)) {
      try {
        sendJson(res, 200, JSON.parse(fs.readFileSync(resolveUaPath(projectRoot, "config.json"), "utf-8")));
      } catch {
        sendJson(res, 500, { error: "Failed to read config file" });
      }
      return;
    }
    sendJson(res, 200, { autoUpdate: false, outputLanguage: "en" });
    return;
  }

  if (pathname === "/code-lessons.json") {
    let candidate;
    try {
      candidate = resolveUaPath(projectRoot, "code-lessons.json");
    } catch {
      sendJson(res, 500, { error: "Unsafe UA data path" });
      return;
    }
    if (fs.existsSync(candidate)) {
      try {
        sendJson(res, 200, JSON.parse(fs.readFileSync(resolveUaPath(projectRoot, "code-lessons.json"), "utf-8")));
      } catch {
        sendJson(res, 500, { error: "Failed to read code lessons file" });
      }
      return;
    }
    // Code lessons are optional — absent file means the dashboard
    // renders the code viewer without the lesson panel.
    res.statusCode = 404;
    res.end();
    return;
  }

  serveGraphJson(res, pathname.slice(1));
});

function listen(attemptPort, attemptsLeft) {
  server.once("error", (err) => {
    if (err.code === "EADDRINUSE" && !portExplicit && attemptsLeft > 0) {
      // server.listen(port, host, cb) registers cb with once("listening"), and a
      // failed bind leaves it attached. Drop it before retrying, or every failed
      // attempt's callback fires on the eventual successful bind (duplicate
      // banners, one browser tab per attempt).
      server.removeAllListeners("listening");
      listen(attemptPort + 1, attemptsLeft - 1);
    } else {
      console.error(`Error: could not bind ${host}:${attemptPort} — ${err.message}`);
      process.exit(1);
    }
  });
  server.listen(attemptPort, host, () => {
    const address = server.address();
    const boundPort = typeof address === "object" && address ? address.port : attemptPort;
    const displayHost = host === "0.0.0.0" || host === "::" ? "127.0.0.1" : host;
    const formattedHost = displayHost.includes(":") ? `[${displayHost}]` : displayHost;
    const dashboardUrl = `http://${formattedHost}:${boundPort}/?token=${ACCESS_TOKEN}`;
    console.log(`\n  Serving graph from ${graphDir}`);
    console.log(`  🔑  Dashboard URL: ${dashboardUrl}\n`);
    if (openBrowser) {
      const opener = process.platform === "darwin" ? "open" : process.platform === "win32" ? "start" : "xdg-open";
      spawn(opener, [dashboardUrl], { shell: process.platform === "win32", stdio: "ignore", detached: true }).unref();
    }
  });
}

listen(port, 10);
