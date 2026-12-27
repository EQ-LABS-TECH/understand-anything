#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const MIN_PYTHON = { major: 3, minor: 10 };

export function resolvePython({
  platform = process.platform,
  spawn = spawnSync,
} = {}) {
  const candidates = platform === "win32"
    ? [
        { command: "py", prefix: ["-3"] },
        { command: "python", prefix: [] },
        { command: "python3", prefix: [] },
      ]
    : [
        { command: "python3", prefix: [] },
        { command: "python", prefix: [] },
        { command: "py", prefix: ["-3"] },
      ];

  for (const candidate of candidates) {
    const result = spawn(candidate.command, [...candidate.prefix, "--version"], {
      encoding: "utf8",
      windowsHide: true,
    });
    if (result.error || result.status !== 0) continue;
    const output = `${result.stdout ?? ""}\n${result.stderr ?? ""}`;
    const match = output.match(/Python\s+(\d+)\.(\d+)/i);
    if (!match) continue;
    const major = Number(match[1]);
    const minor = Number(match[2]);
    if (
      major < MIN_PYTHON.major ||
      (major === MIN_PYTHON.major && minor < MIN_PYTHON.minor)
    ) {
      continue;
    }
    return { ...candidate, version: `${major}.${minor}` };
  }

  return null;
}

export function runPython(
  scriptPath,
  scriptArgs = [],
  {
    platform = process.platform,
    spawn = spawnSync,
    cwd = process.cwd(),
    stdio = "inherit",
    onError = (message) => console.error(message),
  } = {},
) {
  const python = resolvePython({ platform, spawn });
  if (!python) {
    onError("Python 3.10+ was not found. Install Python 3.10 or newer (Windows: py -3 or python; Unix: python3 or python).");
    return 1;
  }

  const result = spawn(
    python.command,
    [...python.prefix, resolve(cwd, scriptPath), ...scriptArgs],
    { cwd, stdio, windowsHide: true },
  );
  if (result.error) {
    onError(`Unable to start Python: ${result.error.message}`);
    return 1;
  }
  return typeof result.status === "number" ? result.status : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [scriptPath, ...scriptArgs] = process.argv.slice(2);
  if (!scriptPath) {
    console.error("Usage: node run-python.mjs <script.py> [args...]");
    process.exitCode = 2;
  } else {
    process.exitCode = runPython(scriptPath, scriptArgs);
  }
}
