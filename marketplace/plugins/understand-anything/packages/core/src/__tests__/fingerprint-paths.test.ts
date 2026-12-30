import { afterEach, describe, expect, it, vi } from "vitest";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildFingerprintStore } from "../fingerprint.js";

let projectRoot: string | undefined;
let externalRoot: string | undefined;

afterEach(() => {
  if (projectRoot) rmSync(projectRoot, { recursive: true, force: true });
  if (externalRoot) rmSync(externalRoot, { recursive: true, force: true });
  projectRoot = undefined;
  externalRoot = undefined;
});

describe("fingerprint source path safety", () => {
  it.skipIf(process.platform === "win32")("rejects a source file symlink before reading its external target", () => {
    const projectRootPath = mkdtempSync(join(tmpdir(), "ua-fingerprint-project-"));
    projectRoot = projectRootPath;
    externalRoot = mkdtempSync(join(tmpdir(), "ua-fingerprint-external-"));
    mkdirSync(join(projectRootPath, "src"));
    const externalFile = join(externalRoot, "outside.ts");
    writeFileSync(externalFile, "export const outside = true;");
    symlinkSync(externalFile, join(projectRootPath, "src", "linked.ts"), "file");

    expect(() => buildFingerprintStore(
      projectRootPath,
      ["src/linked.ts"],
      {} as never,
      "commit-sha",
    )).toThrow(/symbolic links are not allowed/);
  });
});
