import { afterEach, describe, expect, it } from "vitest";
import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const here = dirname(fileURLToPath(import.meta.url));
const pluginRoot = resolve(here, "..");
const scriptPath = join(here, "ua-data-path.mjs");
let projectRoot;
let externalRoot;

afterEach(() => {
  if (projectRoot) rmSync(projectRoot, { recursive: true, force: true });
  if (externalRoot) rmSync(externalRoot, { recursive: true, force: true });
  projectRoot = undefined;
  externalRoot = undefined;
});

function run(action, ...parts) {
  return spawnSync(process.execPath, [scriptPath, action, projectRoot, ...parts], {
    cwd: pluginRoot,
    encoding: "utf8",
  });
}

describe("UA data path CLI", () => {
  it("creates only validated directories below the UA root", () => {
    projectRoot = mkdtempSync(join(tmpdir(), "ua-path-cli-project-"));
    const result = run("mkdir", "intermediate", "tmp");
    expect(result.status).toBe(0);
    expect(existsSync(join(projectRoot, ".ua", "intermediate", "tmp"))).toBe(true);
  });

  it.each([".ua", ".understand-anything"])("rejects a linked %s root before creating directories", (name) => {
    projectRoot = mkdtempSync(join(tmpdir(), "ua-path-cli-project-"));
    externalRoot = mkdtempSync(join(tmpdir(), "ua-path-cli-external-"));
    symlinkSync(externalRoot, join(projectRoot, name), process.platform === "win32" ? "junction" : "dir");

    const result = run("mkdir", "intermediate");
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("symbolic links are not allowed");
    expect(existsSync(join(externalRoot, "intermediate"))).toBe(false);
  });

  it("refuses to remove a linked intermediate directory", () => {
    projectRoot = mkdtempSync(join(tmpdir(), "ua-path-cli-project-"));
    externalRoot = mkdtempSync(join(tmpdir(), "ua-path-cli-external-"));
    mkdirSync(join(projectRoot, ".ua"));
    writeFileSync(join(externalRoot, "preserve.txt"), "preserve");
    symlinkSync(externalRoot, join(projectRoot, ".ua", "intermediate"), process.platform === "win32" ? "junction" : "dir");

    const result = run("remove", "intermediate");
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("symbolic links are not allowed");
    expect(existsSync(join(externalRoot, "preserve.txt"))).toBe(true);
  });
  it("refuses to remove the UA data root", () => {
    projectRoot = mkdtempSync(join(tmpdir(), "ua-path-cli-project-"));
    mkdirSync(join(projectRoot, ".ua"));
    const result = run("remove", ".");
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("Refusing to remove the UA data root");
    expect(existsSync(join(projectRoot, ".ua"))).toBe(true);
  });

});
