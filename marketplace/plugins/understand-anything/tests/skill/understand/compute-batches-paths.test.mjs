import { afterEach, describe, expect, it } from "vitest";
import { existsSync, mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const here = dirname(fileURLToPath(import.meta.url));
const pluginRoot = resolve(here, "../../..");
const scriptPath = resolve(pluginRoot, "skills/understand/compute-batches.mjs");
let projectRoot;
let externalRoot;

afterEach(() => {
  if (projectRoot) rmSync(projectRoot, { recursive: true, force: true });
  if (externalRoot) rmSync(externalRoot, { recursive: true, force: true });
  projectRoot = undefined;
  externalRoot = undefined;
});

describe("compute-batches UA path boundary", () => {
  it("rejects a symlinked intermediate directory before reading or writing outside the project", () => {
    projectRoot = mkdtempSync(join(tmpdir(), "ua-compute-batches-project-"));
    externalRoot = mkdtempSync(join(tmpdir(), "ua-compute-batches-external-"));
    mkdirSync(join(projectRoot, ".ua"));
    writeFileSync(join(externalRoot, "scan-result.json"), JSON.stringify({ files: [], importMap: {} }));
    symlinkSync(
      externalRoot,
      join(projectRoot, ".ua", "intermediate"),
      process.platform === "win32" ? "junction" : "dir",
    );

    const result = spawnSync(process.execPath, [scriptPath, projectRoot], {
      cwd: pluginRoot,
      encoding: "utf8",
    });

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("symbolic links are not allowed");
    expect(existsSync(join(externalRoot, "batches.json"))).toBe(false);
  });
});
