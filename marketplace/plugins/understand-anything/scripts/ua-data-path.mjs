#!/usr/bin/env node
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { mkdirSync, rmSync } from "node:fs";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const pluginRoot = resolve(scriptDir, "..");
const require = createRequire(join(pluginRoot, "package.json"));
let core;
try {
  core = await import(pathToFileURL(require.resolve("@understand-anything/core")).href);
} catch {
  core = await import(pathToFileURL(resolve(pluginRoot, "packages/core/dist/index.js")).href);
}

const { resolveUaDir, resolveUaPath } = core;
const [action, projectRoot, ...parts] = process.argv.slice(2);

if (!["resolve", "mkdir", "remove"].includes(action) || !projectRoot) {
  process.stderr.write(
    "Usage: node ua-data-path.mjs <resolve|mkdir|remove> <project-root> [UA-relative-path-segment ...]\n",
  );
  process.exit(2);
}
if (action !== "resolve" && parts.length === 0) {
  process.stderr.write("Error: mkdir/remove require a path below the UA directory\n");
  process.exit(2);
}

try {
  const dataDir = resolveUaDir(projectRoot);
  const target = parts.length === 0
    ? dataDir
    : resolveUaPath(projectRoot, ...parts);

  if (action === "remove" && target === dataDir) {
    throw new Error("Refusing to remove the UA data root");
  }

  if (action === "mkdir") {
    mkdirSync(target, { recursive: true });
    const verified = resolveUaPath(projectRoot, ...parts);
    process.stdout.write(verified + "\n");
  } else if (action === "remove") {
    rmSync(target, { recursive: true, force: true });
  } else {
    process.stdout.write(target + "\n");
  }
} catch (error) {
  process.stderr.write(`ua-data-path.mjs: ${error.message}\n`);
  process.exit(1);
}
