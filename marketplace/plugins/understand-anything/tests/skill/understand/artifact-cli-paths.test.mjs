import { afterEach, describe, expect, it } from "vitest";
import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const here = dirname(fileURLToPath(import.meta.url));
const pluginRoot = resolve(here, "../../..");
let projectRoot;
let externalRoot;

afterEach(() => {
  if (projectRoot) rmSync(projectRoot, { recursive: true, force: true });
  if (externalRoot) rmSync(externalRoot, { recursive: true, force: true });
  projectRoot = undefined;
  externalRoot = undefined;
});

function createLinkedIntermediate() {
  projectRoot = mkdtempSync(join(tmpdir(), "ua-artifact-project-"));
  externalRoot = mkdtempSync(join(tmpdir(), "ua-artifact-external-"));
  mkdirSync(join(projectRoot, ".ua"));
  symlinkSync(
    externalRoot,
    join(projectRoot, ".ua", "tmp"),
    process.platform === "win32" ? "junction" : "dir",
  );
}

describe("UA artifact CLI path boundaries", () => {
  it("scan-project rejects a symlinked output directory", () => {
    createLinkedIntermediate();
    const outputPath = join(projectRoot, ".ua", "tmp", "scan.json");
    const result = spawnSync(process.execPath, [
      join(pluginRoot, "skills/understand/scan-project.mjs"),
      projectRoot,
      outputPath,
      "--exclude-analysis-data",
    ], { cwd: pluginRoot, encoding: "utf8" });

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("symbolic links are not allowed");
    expect(existsSync(join(externalRoot, "scan.json"))).toBe(false);
  });

  it.each([
    ["extract-import-map.mjs", { projectRoot: "PROJECT_ROOT", files: [] }],
    ["extract-structure.mjs", { projectRoot: "PROJECT_ROOT", batchFiles: [], batchImportData: {} }],
  ])("%s rejects a symlinked input directory before reading it", (scriptName, input) => {
    createLinkedIntermediate();
    const inputPath = join(projectRoot, ".ua", "tmp", "input.json");
    const outputPath = join(projectRoot, ".ua", "tmp", "output.json");
    writeFileSync(
      join(externalRoot, "input.json"),
      JSON.stringify({ ...input, projectRoot }),
      "utf8",
    );

    const result = spawnSync(process.execPath, [
      join(pluginRoot, "skills/understand", scriptName),
      inputPath,
      outputPath,
    ], { cwd: pluginRoot, encoding: "utf8" });

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("symbolic links are not allowed");
    expect(existsSync(join(externalRoot, "output.json"))).toBe(false);
  });
});
