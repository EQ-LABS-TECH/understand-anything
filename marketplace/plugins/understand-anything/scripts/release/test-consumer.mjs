#!/usr/bin/env node
/**
 * Validate the six publishable packages from an isolated npm consumer.
 * This test never stages or publishes packages.
 */
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { createInterface } from "node:readline";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const workspaceRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const tempRoot = mkdtempSync(join(tmpdir(), "ua-consumer-smoke-"));
const packDir = join(tempRoot, "tarballs");
const consumerDir = join(tempRoot, "consumer");
const isWindows = process.platform === "win32";
const pnpmCommand = isWindows ? "pnpm.cmd" : "pnpm";
const npmCommand = isWindows ? "npm.cmd" : "npm";

const packages = [
  ["packages/tree-sitter-dart-wasm", "@understand-anything/tree-sitter-dart-wasm"],
  ["packages/tree-sitter-swift-wasm", "@understand-anything/tree-sitter-swift-wasm"],
  ["packages/core", "@understand-anything/core"],
  [".", "@understand-anything/skill"],
  ["packages/viewer", "understand-anything-viewer"],
  ["packages/mcp", "@understand-anything/mcp"],
];

function run(command, args, cwd, label) {
  const result = spawnSync(command, args, {
    cwd,
    encoding: "utf8",
    shell: isWindows,
    stdio: ["ignore", "pipe", "pipe"],
  });
  if (result.error || result.status !== 0) {
    throw new Error(
      `${label} failed (exit ${result.status ?? "unknown"}):\n` +
      `${result.stdout ?? ""}\n${result.stderr ?? ""}\n${result.error?.message ?? ""}`,
    );
  }
  return result.stdout.trim();
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function createGraph(projectRoot) {
  const dataDir = join(projectRoot, ".ua");
  mkdirSync(dataDir, { recursive: true });
  writeFileSync(join(dataDir, "knowledge-graph.json"), JSON.stringify({
    version: "1.0.0",
    kind: "codebase",
    project: {
      name: "UA Consumer Smoke",
      languages: ["javascript"],
      frameworks: ["node"],
      description: "Isolated package-consumer smoke fixture",
      analyzedAt: "2026-12-27T00:00:00.000Z",
      gitCommitHash: "0000000000000000000000000000000000000000",
    },
    nodes: [{
      id: "file:fixture.js",
      type: "file",
      name: "fixture.js",
      filePath: "fixture.js",
      summary: "Consumer smoke fixture",
      tags: ["smoke"],
      complexity: "simple",
    }],
    edges: [],
    layers: [],
    tour: [],
  }, null, 2));
  writeFileSync(join(projectRoot, "fixture.js"), "export const smoke = true;\n");
}

function waitForResponse(child, pending, id, timeoutMs = 15000) {
  return new Promise((resolvePromise, rejectPromise) => {
    const onExit = (code) => {
      if (!pending.has(id)) return;
      clearTimeout(timer);
      pending.delete(id);
      rejectPromise(new Error(`MCP process exited early (code ${code}).`));
    };
    const timer = setTimeout(() => {
      pending.delete(id);
      child.off("exit", onExit);
      rejectPromise(new Error(`Timed out waiting for MCP response id ${id}.`));
    }, timeoutMs);
    pending.set(id, (message) => {
      clearTimeout(timer);
      child.off("exit", onExit);
      resolvePromise(message);
    });
    child.once("exit", onExit);
  });
}

async function runMcpSmoke() {
  const mcpBin = join(
    consumerDir,
    "node_modules",
    "@understand-anything",
    "mcp",
    "bin",
    "understand-anything-mcp.mjs",
  );
  const viewerRuntime = join(
    consumerDir,
    "node_modules",
    "@understand-anything",
    "mcp",
    "lib",
    "viewer-runtime.mjs",
  );
  assert(readFileSync(mcpBin, "utf8").includes("serveStdio"), "Installed MCP entrypoint is missing.");
  const { resolveViewerPaths } = await import(pathToFileURL(viewerRuntime).href);
  const viewer = resolveViewerPaths({ configuredDir: "", fallbackDir: join(consumerDir, "missing-workspace-viewer") });
  assert(viewer.source === "dependency", `MCP resolved Viewer from '${viewer.source}', not the installed dependency.`);

  const child = spawn(process.execPath, [mcpBin], {
    cwd: consumerDir,
    env: { ...process.env, UNDERSTAND_ANYTHING_VIEWER_DIR: "" },
    stdio: ["pipe", "pipe", "pipe"],
  });
  const pending = new Map();
  const stderr = [];
  child.stderr.setEncoding("utf8");
  child.stderr.on("data", (chunk) => stderr.push(chunk));
  const lines = createInterface({ input: child.stdout });
  lines.on("line", (line) => {
    try {
      const message = JSON.parse(line);
      if (message.id !== undefined && pending.has(message.id)) {
        pending.get(message.id)(message);
      }
    } catch {
      // Ignore non-JSON stdout; protocol responses are still matched by id.
    }
  });

  let requestId = 0;
  const request = async (method, params) => {
    const id = ++requestId;
    const response = waitForResponse(child, pending, id);
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
    const message = await response;
    if (message.error) throw new Error(`MCP ${method} failed: ${JSON.stringify(message.error)}`);
    return message.result;
  };
  const notify = (method, params = {}) => {
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", method, params }) + "\n");
  };

  try {
    const initialized = await request("initialize", {
      protocolVersion: "2025-03-26",
      capabilities: {},
      clientInfo: { name: "ua-isolated-consumer-smoke", version: "1.0.0" },
    });
    assert(initialized?.serverInfo?.name === "understand-anything", "MCP initialize returned an unexpected server identity.");
    notify("notifications/initialized");

    const tools = await request("tools/list", {});
    const names = new Set((tools.tools ?? []).map((tool) => tool.name));
    assert(names.has("understand_status"), "Installed MCP does not expose understand_status.");
    assert(names.has("understand_dashboard"), "Installed MCP does not expose understand_dashboard.");

    const status = await request("tools/call", {
      name: "understand_status",
      arguments: { projectPath: consumerDir },
    });
    assert(!status.isError, `understand_status failed: ${JSON.stringify(status.content)}`);
    assert(
      (status.content ?? []).some((item) => item.text?.includes("UA Consumer Smoke")),
      "understand_status did not read the isolated consumer graph.",
    );
    console.log("PASS: installed MCP initialized over JSON-RPC and understand_status read the consumer graph.");

    const dashboard = await request("tools/call", {
      name: "understand_dashboard",
      arguments: { projectPath: consumerDir, port: 0 },
    });
    assert(!dashboard.isError, `understand_dashboard failed: ${JSON.stringify(dashboard.content)}`);
    const dashboardText = (dashboard.content ?? []).map((item) => item.text ?? "").join("\n");
    const dashboardUrl = dashboardText.match(/https?:\/\/127\.0\.0\.1:\d+\/\?token=[^\s]+/)?.[0];
    assert(dashboardUrl, `MCP did not return a Viewer URL. ${dashboardText}`);

    const authorizedUrl = new URL("/knowledge-graph.json", dashboardUrl);
    const token = new URL(dashboardUrl).searchParams.get("token");
    assert(token, "MCP dashboard URL did not contain an access token.");
    authorizedUrl.searchParams.set("token", token);
    const authorized = await fetch(authorizedUrl);
    assert(authorized.status === 200, `Viewer token request returned HTTP ${authorized.status}, expected 200.`);
    const graph = await authorized.json();
    assert(graph.project?.name === "UA Consumer Smoke", "Viewer returned a graph other than the isolated fixture.");

    const unauthorizedUrl = new URL(authorizedUrl);
    unauthorizedUrl.searchParams.delete("token");
    const unauthorized = await fetch(unauthorizedUrl);
    assert(unauthorized.status === 403, `Viewer request without token returned HTTP ${unauthorized.status}, expected 403.`);
    console.log("PASS: MCP launched the installed Viewer; authorized graph request returned 200 and missing-token request returned 403.");
  } catch (error) {
    const diagnostics = stderr.join("").trim();
    throw new Error(`${error.message}${diagnostics ? `\nMCP stderr:\n${diagnostics}` : ""}`);
  } finally {
    child.stdin.end();
    const exited = Promise.race([
      once(child, "exit").then(() => true),
      new Promise((resolvePromise) => setTimeout(() => resolvePromise(false), 5000)),
    ]);
    if (!(await exited)) child.kill();
    lines.close();
  }
}

try {
  mkdirSync(packDir, { recursive: true });
  mkdirSync(consumerDir, { recursive: true });
  writeFileSync(join(consumerDir, "package.json"), JSON.stringify({
    name: "ua-isolated-consumer-smoke",
    version: "1.0.0",
    private: true,
  }, null, 2));
  createGraph(consumerDir);

  const tarballs = [];
  for (const [relativeDir, expectedName] of packages) {
    const packageDir = resolve(workspaceRoot, relativeDir);
    const manifest = JSON.parse(readFileSync(join(packageDir, "package.json"), "utf8"));
    assert(manifest.name === expectedName, `Expected ${expectedName} in ${relativeDir}; found ${manifest.name}.`);
    const before = new Set(readdirSync(packDir).filter((name) => name.endsWith(".tgz")));
    console.log(`Packing ${manifest.name}@${manifest.version}...`);
    run(pnpmCommand, ["pack", "--pack-destination", packDir], packageDir, `pnpm pack ${manifest.name}`);
    const created = readdirSync(packDir).filter((name) => name.endsWith(".tgz") && !before.has(name));
    assert(created.length === 1, `Expected one tarball for ${manifest.name}; found ${created.length}.`);
    tarballs.push(join(packDir, created[0]));
  }

  console.log("Installing all six tarballs into a clean npm consumer...");
  run(
    npmCommand,
    ["install", "--no-audit", "--no-fund", "--ignore-scripts", "--no-save", "--package-lock=false", ...tarballs],
    consumerDir,
    "npm install isolated consumer",
  );

  const installed = JSON.parse(readFileSync(join(
    consumerDir, "node_modules", "@understand-anything", "mcp", "package.json",
  ), "utf8"));
  assert(installed.name === "@understand-anything/mcp", "MCP package was not installed from its tarball.");
  await runMcpSmoke();
  console.log("PASS: all six release tarballs installed and executed from an isolated consumer.");
} finally {
  rmSync(tempRoot, { recursive: true, force: true });
}
