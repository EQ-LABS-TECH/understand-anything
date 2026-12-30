import { afterEach, describe, expect, it } from "vitest";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const here = dirname(fileURLToPath(import.meta.url));
const pluginRoot = resolve(here, "../../..");
const skillsRoot = join(pluginRoot, "skills/understand");
let projectRoot;
let externalRoot;

afterEach(() => {
  if (projectRoot) rmSync(projectRoot, { recursive: true, force: true });
  if (externalRoot) rmSync(externalRoot, { recursive: true, force: true });
  projectRoot = undefined;
  externalRoot = undefined;
});

function run(scriptName, ...args) {
  return spawnSync(process.execPath, [join(skillsRoot, scriptName), ...args], {
    cwd: pluginRoot,
    encoding: "utf8",
  });
}

function createLinkedIntermediate() {
  projectRoot = mkdtempSync(join(tmpdir(), "ua-ops-project-"));
  externalRoot = mkdtempSync(join(tmpdir(), "ua-ops-external-"));
  mkdirSync(join(projectRoot, ".ua"));
  symlinkSync(
    externalRoot,
    join(projectRoot, ".ua", "intermediate"),
    process.platform === "win32" ? "junction" : "dir",
  );
}

describe("incremental UA path boundaries", () => {
  it.each([
    ["prepare-incremental.mjs", "HEAD"],
    ["finalize-incremental.mjs"],
    ["normalize-tour.mjs"],
  ])("%s rejects a symlinked intermediate directory", (scriptName, baseCommit) => {
    createLinkedIntermediate();
    const args = [projectRoot];
    if (baseCommit) args.push(baseCommit);
    const result = run(scriptName, ...args);

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("symbolic links are not allowed");
    expect(existsSync(join(externalRoot, "incremental-plan.json"))).toBe(false);
  });

  it("validate-incremental-symbols rejects a symlinked intermediate directory", async () => {
    createLinkedIntermediate();
    const { validateIncrementalSymbols } = await import("../../../skills/understand/validate-incremental-symbols.mjs");

    await expect(validateIncrementalSymbols(projectRoot))
      .rejects.toThrow(/symbolic links are not allowed/);
  });

  it.skipIf(process.platform === "win32")("prune-code-lessons rejects a symlinked graph input", () => {
    projectRoot = mkdtempSync(join(tmpdir(), "ua-ops-project-"));
    externalRoot = mkdtempSync(join(tmpdir(), "ua-ops-external-"));
    mkdirSync(join(projectRoot, ".ua"));
    writeFileSync(join(externalRoot, "knowledge-graph.json"), '{"nodes":[]}');
    writeFileSync(join(projectRoot, ".ua", "code-lessons.json"), '{"files":{}}');
    symlinkSync(
      join(externalRoot, "knowledge-graph.json"),
      join(projectRoot, ".ua", "knowledge-graph.json"),
      "file",
    );

    const result = run("prune-code-lessons.mjs", projectRoot);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("symbolic links are not allowed");
    expect(readFileSync(join(externalRoot, "knowledge-graph.json"), "utf8")).toBe('{"nodes":[]}');
  });

  it.skipIf(process.platform === "win32")("generate-ignore rejects a symlinked .understandignore destination", () => {
    projectRoot = mkdtempSync(join(tmpdir(), "ua-ops-project-"));
    externalRoot = mkdtempSync(join(tmpdir(), "ua-ops-external-"));
    mkdirSync(join(projectRoot, ".ua"));
    const externalIgnore = join(externalRoot, ".understandignore");
    writeFileSync(externalIgnore, "preserve");
    symlinkSync(externalIgnore, join(projectRoot, ".ua", ".understandignore"), "file");

    const result = run("generate-ignore.mjs", projectRoot);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("symbolic links are not allowed");
    expect(readFileSync(externalIgnore, "utf8")).toBe("preserve");
  });
});
