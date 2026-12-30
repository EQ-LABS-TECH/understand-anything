/// <reference types="vitest" />
import { defineConfig, type UserConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import type { IncomingMessage, ServerResponse } from "http";
import {
  getGraphFreshnessBatch,
  type GraphFreshnessInput,
  type GraphFreshnessResult,
} from "../core/src/staleness";
import { assertSafeProjectPath, resolveUaPath } from "../core/src/persistence/index";

// Generate a one-time token when the server process starts.
// This token is printed to the terminal and must be in the URL
// to fetch knowledge-graph.json or diff-overlay.json.
const ACCESS_TOKEN = process.env.UNDERSTAND_ACCESS_TOKEN || crypto.randomBytes(16).toString("hex");
const MAX_SOURCE_FILE_BYTES = 1024 * 1024;

function graphFileCandidates(fileName: string): string[] {
  const graphDir = process.env.GRAPH_DIR;
  const roots = [
    ...(graphDir ? [graphDir] : []),
    process.cwd(),
    path.resolve(process.cwd(), "../../.."),
  ];
  return roots.flatMap((root) =>
    [".ua", ".understand-anything"].flatMap((directory) => {
      try {
        // Select the data directory by the graph file that actually exists.
        // A stale legacy directory must not shadow a current .ua graph.
        const candidate = path.join(root, directory, fileName);
        return [assertSafeProjectPath(root, candidate)];
      } catch {
        return [];
      }
    }),
  );
}

function findGraphFile(fileName: string): string | null {
  return graphFileCandidates(fileName).find((candidate) => fs.existsSync(candidate)) ?? null;
}

function sidecarFileCandidates(fileName: string): string[] {
  const graphFile = findGraphFile("knowledge-graph.json");
  if (!graphFile) return [];
  const projectRoot = projectRootFromGraphFile(graphFile);
  const candidate = path.join(path.dirname(graphFile), fileName);
  try {
    return [assertSafeProjectPath(projectRoot, candidate)];
  } catch {
    return [];
  }
}

function projectRootFromGraphFile(candidate: string): string {
  return path.dirname(path.dirname(candidate));
}

function isPathWithinRoot(root: string, candidate: string): boolean {
  const relativePath = path.relative(path.resolve(root), path.resolve(candidate));
  return relativePath === "" || (
    relativePath !== ".." &&
    !relativePath.startsWith(`..${path.sep}`) &&
    !path.isAbsolute(relativePath)
  );
}

function sanitiseGraphFilePath(filePath: string, projectRoot: string): string {
  if (path.isAbsolute(filePath)) {
    if (isPathWithinRoot(projectRoot, filePath)) {
      return path.relative(path.resolve(projectRoot), path.resolve(filePath))
        .split(path.sep).join("/");
    }
    return path.basename(filePath);
  }
  // Graphs can move between hosts. Do not mistake a Windows absolute path
  // for a relative POSIX path when the dashboard runs on Unix.
  return path.win32.isAbsolute(filePath) ? path.win32.basename(filePath) : filePath;
}

function readRegularFileWithinRoot(projectRoot: string, candidate: string) {
  let descriptor: number | undefined;
  try {
    const realRoot = fs.realpathSync(projectRoot);
    const requestedRelative = path.relative(projectRoot, candidate);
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

function normalizeGraphPath(filePath: string, projectRoot: string): string | null {
  const rawPath = path.isAbsolute(filePath)
    ? isPathWithinRoot(projectRoot, filePath)
      ? path.relative(path.resolve(projectRoot), path.resolve(filePath))
      : null
    : path.win32.isAbsolute(filePath)
      ? null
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

function graphFilePathSet(graphFile: string, projectRoot: string): Set<string> {
  const allowed = new Set<string>();
  try {
    const safeGraphFile = resolveUaPath(projectRootFromGraphFile(graphFile), path.basename(graphFile));
    const raw = JSON.parse(fs.readFileSync(safeGraphFile, "utf-8")) as {
      nodes?: Array<Record<string, unknown>>;
    };
    for (const node of raw.nodes ?? []) {
      if (typeof node.filePath !== "string") continue;
      const normalized = normalizeGraphPath(node.filePath, projectRoot);
      if (normalized) allowed.add(normalized);
    }
  } catch {
    return allowed;
  }
  return allowed;
}

function detectLanguage(filePath: string): string {
  const ext = path.extname(filePath).slice(1).toLowerCase();
  const byExt: Record<string, string> = {
    bash: "bash",
    c: "c",
    cc: "cpp",
    cpp: "cpp",
    cs: "csharp",
    css: "css",
    go: "go",
    h: "c",
    hpp: "cpp",
    html: "markup",
    java: "java",
    js: "javascript",
    jsx: "jsx",
    json: "json",
    md: "markdown",
    mjs: "javascript",
    py: "python",
    rb: "ruby",
    rs: "rust",
    sh: "bash",
    ts: "typescript",
    tsx: "tsx",
    txt: "text",
    yaml: "yaml",
    yml: "yaml",
  };
  return byExt[ext] ?? "text";
}

function sendJson(res: import("http").ServerResponse, statusCode: number, payload: unknown) {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(payload));
}

function setNoStoreHeaders(res: import("http").ServerResponse) {
  res.setHeader("Cache-Control", "no-store, private, max-age=0");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
}

function rejectFileRequest(message: string, statusCode = 400) {
  return { statusCode, payload: { error: message } };
}

function readSourceFile(url: URL) {
  const requestedPath = url.searchParams.get("path") ?? "";
  if (!requestedPath) return rejectFileRequest("Missing path");
  if (requestedPath.includes("\0")) return rejectFileRequest("Invalid path");
  if (path.isAbsolute(requestedPath)) return rejectFileRequest("Absolute paths are not allowed");

  const normalizedPath = path.normalize(requestedPath);
  if (
    normalizedPath === "." ||
    normalizedPath.startsWith(`..${path.sep}`) ||
    normalizedPath === ".." ||
    path.isAbsolute(normalizedPath)
  ) {
    return rejectFileRequest("Path must stay inside the project");
  }

  const graphFile = findGraphFile("knowledge-graph.json");
  if (!graphFile) {
    return rejectFileRequest("No knowledge graph found. Run /understand first.", 404);
  }

  const projectRoot = projectRootFromGraphFile(graphFile);
  const absoluteFile = path.resolve(projectRoot, normalizedPath);
  const relativeToRoot = path.relative(projectRoot, absoluteFile);
  if (
    !relativeToRoot ||
    relativeToRoot.startsWith(`..${path.sep}`) ||
    relativeToRoot === ".." ||
    path.isAbsolute(relativeToRoot)
  ) {
    return rejectFileRequest("Path must stay inside the project");
  }
  const safeRelativePath = relativeToRoot.split(path.sep).join("/");
  if (!graphFilePathSet(graphFile, projectRoot).has(safeRelativePath)) {
    return rejectFileRequest("File is not in the knowledge graph", 404);
  }

  const file = readRegularFileWithinRoot(projectRoot, absoluteFile);
  if (!file) return rejectFileRequest("File not found or symbolic links are not allowed", 404);
  const { stat, buffer } = file;
  if (stat.size > MAX_SOURCE_FILE_BYTES) {
    return rejectFileRequest("File is too large to preview", 413);
  }
  if (!buffer) return rejectFileRequest("File could not be read", 404);
  if (buffer.includes(0)) return rejectFileRequest("Binary files cannot be previewed", 415);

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

export interface DashboardFreshnessReport {
  graphs: {
    knowledge: GraphFreshnessResult;
    domain?: GraphFreshnessResult;
  };
}

function readGraphMetadata(graphFile: string): GraphFreshnessInput {
  const graph = JSON.parse(fs.readFileSync(graphFile, "utf-8")) as {
    project?: {
      gitCommitHash?: unknown;
      analyzedAt?: unknown;
    };
  };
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

export async function readGraphFreshness(signal?: AbortSignal) {
  const graphFile = findGraphFile("knowledge-graph.json");
  if (!graphFile) {
    return rejectFileRequest("No knowledge graph found. Run /understand first.", 404);
  }

  const domainGraphFile = path.join(path.dirname(graphFile), "domain-graph.json");
  let knowledgeInput: GraphFreshnessInput;
  let domainInput: GraphFreshnessInput | undefined;
  try {
    knowledgeInput = readGraphMetadata(graphFile);
    domainInput = fs.existsSync(domainGraphFile)
      ? readGraphMetadata(domainGraphFile)
      : undefined;
  } catch {
    return rejectFileRequest("Failed to read graph file", 500);
  }

  const projectRoot = projectRootFromGraphFile(graphFile);
  let graphs: DashboardFreshnessReport["graphs"];
  if (domainInput) {
    graphs = await getGraphFreshnessBatch(projectRoot, { knowledge: knowledgeInput, domain: domainInput }, { signal });
  } else {
    const result = await getGraphFreshnessBatch(projectRoot, { knowledge: knowledgeInput }, { signal });
    graphs = { knowledge: result.knowledge };
  }

  return {
    statusCode: 200,
    payload: { graphs } satisfies DashboardFreshnessReport,
  };
}

const GENERATION_ID_PATTERN = /^[0-9TZ-]+-[a-f0-9]{12}$/;
const ANALYZER_COMMIT_SHA_PATTERN = /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/i;

function stableGenerationJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableGenerationJson).join(",")}]`;
  if (value && typeof value === "object") {
    const object = value as Record<string, unknown>;
    return `{${Object.keys(object).sort().map((key) => `${JSON.stringify(key)}:${stableGenerationJson(object[key])}`).join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

function readGeneration(projectRoot: string, generationId: string) {
  if (!GENERATION_ID_PATTERN.test(generationId)) {
    throw Object.assign(new Error("Invalid generation ID"), { statusCode: 400 });
  }
  const graphPath = resolveUaPath(projectRoot, "generations", generationId, "knowledge-graph.json");
  const manifestPath = resolveUaPath(projectRoot, "generations", generationId, "manifest.json");
  if (!fs.existsSync(graphPath) || !fs.existsSync(manifestPath)) {
    throw Object.assign(new Error("Generation not found"), { statusCode: 404 });
  }
  const graphText = fs.readFileSync(resolveUaPath(projectRoot, "generations", generationId, "knowledge-graph.json"), "utf8");
  const manifest = JSON.parse(fs.readFileSync(resolveUaPath(projectRoot, "generations", generationId, "manifest.json"), "utf8"));
  const checksum = crypto.createHash("sha256").update(graphText).digest("hex");
  if (manifest.generationId !== generationId || manifest.graphSha256 !== checksum
    || (manifest.analyzerCommitSha !== undefined
      && !ANALYZER_COMMIT_SHA_PATTERN.test(manifest.analyzerCommitSha))) {
    throw Object.assign(new Error("Generation checksum or manifest mismatch"), { statusCode: 409 });
  }
  return JSON.parse(graphText) as {
    nodes?: Array<{ id: string }>;
    edges?: Array<{ source: string; target: string; type: string }>;
  };
}

function readGenerationHistory() {
  const graphFile = findGraphFile("knowledge-graph.json");
  if (!graphFile) return { latest: null, generations: [] };
  const projectRoot = projectRootFromGraphFile(graphFile);
  const historyDir = resolveUaPath(projectRoot, "generations");
  if (!fs.existsSync(historyDir)) return { latest: null, generations: [] };
  const latestPath = resolveUaPath(projectRoot, "latest.json");
  const latest = fs.existsSync(latestPath)
    ? JSON.parse(fs.readFileSync(resolveUaPath(projectRoot, "latest.json"), "utf8"))
    : null;
  const generations = fs.readdirSync(historyDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && GENERATION_ID_PATTERN.test(entry.name))
    .map((entry) => {
      const manifestPath = resolveUaPath(projectRoot, "generations", entry.name, "manifest.json");
      if (!fs.existsSync(manifestPath)) return null;
      const manifest = JSON.parse(fs.readFileSync(resolveUaPath(projectRoot, "generations", entry.name, "manifest.json"), "utf8"));
      return manifest.generationId === entry.name && manifest.status === "success"
        && (manifest.analyzerCommitSha === undefined
          || ANALYZER_COMMIT_SHA_PATTERN.test(manifest.analyzerCommitSha)) ? manifest : null;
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
    readGeneration(projectRoot, latest.generationId);
  }
  return { latest, generations };
}

function compareGenerationGraphs(fromId: string, toId: string) {
  const graphFile = findGraphFile("knowledge-graph.json");
  if (!graphFile) throw Object.assign(new Error("No knowledge graph found"), { statusCode: 404 });
  const projectRoot = projectRootFromGraphFile(graphFile);
  const from = readGeneration(projectRoot, fromId);
  const to = readGeneration(projectRoot, toId);
  const keyed = <T>(items: T[], key: (item: T) => string) =>
    new Map(items.map((item) => [key(item), stableGenerationJson(item)]));
  const compare = (before: Map<string, string>, after: Map<string, string>) => {
    const added: string[] = [];
    const removed: string[] = [];
    const changed: string[] = [];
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
      keyed(from.edges ?? [], (edge) => `${edge.source}|${edge.type}|${edge.target}`),
      keyed(to.edges ?? [], (edge) => `${edge.source}|${edge.type}|${edge.target}`),
    ),
  };
}

type DashboardDataMiddleware = (
  req: IncomingMessage,
  res: ServerResponse,
  next: () => void,
) => void;

export function createDashboardDataMiddleware(
  accessToken: string,
  freshnessReader: (signal: AbortSignal) => ReturnType<typeof readGraphFreshness> = readGraphFreshness,
): DashboardDataMiddleware {
  return (req, res, next) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1:5173");
    if (url.pathname !== "/staleness.json") {
      next();
      return;
    }

    setNoStoreHeaders(res);

    if (url.searchParams.get("token") !== accessToken) {
      sendJson(res, 403, { error: "Forbidden: missing or invalid token" });
      return;
    }

    const controller = new AbortController();
    const abortIfDisconnected = () => { if (!res.writableEnded) controller.abort(); };
    const cleanup = () => { req.removeListener("aborted", abortIfDisconnected); res.removeListener("close", abortIfDisconnected); };
    req.once("aborted", abortIfDisconnected);
    res.once("close", abortIfDisconnected);
    void freshnessReader(controller.signal)
      .then((result) => { if (!controller.signal.aborted && !res.destroyed) sendJson(res, result.statusCode, result.payload); })
      .catch(() => { if (!controller.signal.aborted && !res.destroyed) sendJson(res, 500, { error: "Failed to read graph freshness" }); })
      .finally(cleanup);
  };
}

/**
 * All data endpoints except /staleness.json. Exported so the test harness
 * exercises exactly what the dev server serves (review #6).
 */
export function createDataEndpointsMiddleware(
  accessToken: string,
): DashboardDataMiddleware {
  return (req, res, next) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1:5173");
    const pathname = url.pathname;
    const isProtectedEndpoint =
      pathname === "/knowledge-graph.json" ||
      pathname === "/domain-graph.json" ||
      pathname === "/diff-overlay.json" ||
      pathname === "/meta.json" ||
      pathname === "/config.json" ||
      pathname === "/code-lessons.json" ||
      pathname === "/file-content.json" ||
      pathname === "/graph-history.json" ||
      pathname === "/graph-diff.json";

    if (!isProtectedEndpoint) {
      next();
      return;
    }

    setNoStoreHeaders(res);

    // FIX 3 — require the one-time token on all data endpoints.
    // Requests without a matching ?token= get a 403.
    if (url.searchParams.get("token") !== accessToken) {
      sendJson(res, 403, { error: "Forbidden: missing or invalid token" });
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
        const message = err instanceof Error ? err.message : String(err);
        const statusCode =
          typeof err === "object" && err !== null
          && "statusCode" in err && typeof err.statusCode === "number"
            ? err.statusCode
            : 500;
        sendJson(res, statusCode, { error: message });
      }
      return;
    }

    if (pathname === "/file-content.json") {
      const result = readSourceFile(url);
      sendJson(res, result.statusCode, result.payload);
      return;
    }

    if (pathname === "/config.json") {
      const configCandidates = sidecarFileCandidates("config.json");
      for (const candidate of configCandidates) {
        if (fs.existsSync(candidate)) {
          try {
            const raw = JSON.parse(fs.readFileSync(assertSafeProjectPath(projectRootFromGraphFile(candidate), candidate), "utf-8"));
            sendJson(res, 200, raw);
            return;
          } catch {
            sendJson(res, 500, { error: "Failed to read config file" });
            return;
          }
        }
      }
      sendJson(res, 200, { autoUpdate: false, outputLanguage: "en" });
      return;
    }

    if (pathname === "/code-lessons.json") {
      // Lessons belong to the selected project: resolve beside the graph this
      // server actually selected (single candidate, matching viewer.mjs).
      // Walking the fallback roots here served another project's sidecar for
      // matching file paths when the selected project had no lessons of its
      // own (review #6).
      const graphFile = findGraphFile("knowledge-graph.json");
      const lessonsCandidates = graphFile
        ? [path.join(path.dirname(graphFile), "code-lessons.json")]
        : [];
      for (const candidate of lessonsCandidates) {
        if (!fs.existsSync(candidate)) continue;
        try {
          const raw = fs.readFileSync(assertSafeProjectPath(projectRootFromGraphFile(candidate), candidate), "utf-8");
          res.setHeader("Content-Type", "application/json");
          res.end(raw);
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

    const fileName =
      pathname === "/diff-overlay.json"
        ? "diff-overlay.json"
        : pathname === "/meta.json"
        ? "meta.json"
        : pathname === "/domain-graph.json"
        ? "domain-graph.json"
        : "knowledge-graph.json";

    const candidates = fileName === "knowledge-graph.json"
      ? graphFileCandidates(fileName)
      : sidecarFileCandidates(fileName);

    for (const candidate of candidates) {
      if (!fs.existsSync(candidate)) continue;

      // FIX 2 — sanitise absolute file paths before sending the JSON.
      // Nodes can contain filePath values like /Users/alice/company/src/auth.ts.
      // We convert those to relative paths (src/auth.ts) so the developer's
      // home directory and company directory layout are not leaked.
      try {
        const safeCandidate = assertSafeProjectPath(projectRootFromGraphFile(candidate), candidate);
        const raw = JSON.parse(fs.readFileSync(safeCandidate, "utf-8")) as {
          nodes?: Array<Record<string, unknown>>;
          [key: string]: unknown;
        };

        // Derive the project root from the candidate path so we can
        // make file paths relative to it.
        const projectRoot = projectRootFromGraphFile(candidate);

        if (Array.isArray(raw.nodes)) {
          raw.nodes = raw.nodes.map((node) => {
            if (typeof node.filePath !== "string") return node;
            const abs = node.filePath;
            // Only relativise paths that actually sit inside projectRoot.
            // Leave external or already-relative paths untouched.
            return { ...node, filePath: sanitiseGraphFilePath(abs, projectRoot) };
          });
        }

        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify(raw));
      } catch (err) {
        // If we cannot parse or sanitise the file, refuse to serve it
        // rather than accidentally leaking raw content.
        console.error("[understand-anything] Failed to sanitise graph file:", err);
        res.statusCode = 500;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ error: "Failed to read graph file" }));
      }
      return;
    }

    // No matching file found on disk.
    res.statusCode = 404;
    if (pathname === "/knowledge-graph.json") {
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ error: "No knowledge graph found. Run /understand first." }));
    } else {
      res.end();
    }
  };
}

type DashboardViteConfig = UserConfig & {
  test: {
    environment: "node";
    include: string[];
  };
};

const config: DashboardViteConfig = {
  test: {
    environment: "node",
    include: ["src/**/__tests__/**/*.test.ts"],
  },

  // FIX 1 — bind only to localhost, not 0.0.0.0
  // This blocks access from any other device on the same LAN / WiFi.
  server: {
    host: "127.0.0.1",
    port: 5173,
    open: `/?token=${ACCESS_TOKEN}`,
  },

  resolve: {
    alias: {
      "@understand-anything/core/schema": path.resolve(__dirname, "../core/dist/schema.js"),
      "@understand-anything/core/search": path.resolve(__dirname, "../core/dist/search.js"),
      "@understand-anything/core/types": path.resolve(__dirname, "../core/dist/types.js"),
    },
  },

  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules")) return;
          if (/[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id)) {
            return "react-vendor";
          }
          if (id.includes("node_modules/@xyflow/")) return "xyflow";
          // ELK is ~1.6MB raw — split into its own chunk so it doesn't
          // bloat the main bundle. graphology is similarly large.
          if (id.includes("node_modules/elkjs/")) return "elk";
          if (id.includes("node_modules/graphology")) return "graphology";
          if (
            id.includes("node_modules/@dagrejs/") ||
            id.includes("node_modules/d3-force/")
          ) {
            return "graph-layout";
          }
          if (
            id.includes("node_modules/react-markdown/") ||
            id.includes("node_modules/hast-util-to-jsx-runtime/") ||
            /[\\/]node_modules[\\/](remark|rehype|mdast|hast|unist|micromark|decode-named-character-reference|property-information|space-separated-tokens|comma-separated-tokens|html-url-attributes|devlop|bail|ccount|character-entities|is-plain-obj|trim-lines|trough|unified|vfile|zwitch)/.test(id)
          ) {
            return "markdown";
          }
        },
      },
    },
  },

  plugins: [
    react(),
    tailwindcss(),
    {
      name: "serve-knowledge-graph",
      configureServer(server) {
        // Print the access URL once so the developer can open it.
        server.httpServer?.once("listening", () => {
          const address = server.httpServer?.address();
          const port = typeof address === "object" && address ? address.port : 5173;
          console.log(
            `\n  🔑  Dashboard URL: http://127.0.0.1:${port}/?token=${ACCESS_TOKEN}\n`
          );
        });



        server.ws.on("ua:diagnostic", (payload: unknown) => {
          console.log("[UA diagnostic]", payload);
        });

        server.middlewares.use(createDashboardDataMiddleware(ACCESS_TOKEN));
        server.middlewares.use(createDataEndpointsMiddleware(ACCESS_TOKEN));
      },
    },
  ],
};

export default defineConfig(config);
