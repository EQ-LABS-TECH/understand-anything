import { describe, expect, it } from "vitest";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join, relative, resolve } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { collectWorkspacePackages, loadTsConfig, collectTsImports, fileCandidates, isAuditableSourceFile, resolvePythonImport, resolveTypeScriptImport, resolveWorkspaceExport, resolveGeneratedWorkspaceTarget } from "./import-audit-utils.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const fixtures = join(here, "fixtures", "import-audit");
const require = createRequire(join(here, "../../package.json"));
const ts = require("typescript");

describe("shared project import resolution context", () => {
  it("discovers workspace packages for both repository and plugin workspaces", () => {
    const projectRoot = resolve(here, "../../../../..");
    const packages = collectWorkspacePackages(projectRoot);
    expect(packages.has("@understand-anything/core")).toBe(true);
    expect(packages.has("@understand-anything/skill")).toBe(true);
  });

  it("loads the nearest TypeScript configuration for a source file", () => {
    const pluginRoot = resolve(here, "../..");
    const projectRoot = resolve(pluginRoot, "../../..");
    const sourceFile = join(pluginRoot, "packages", "core", "src", "index.ts");
    const config = loadTsConfig(sourceFile, projectRoot);
    expect(config.configPath).toContain("tsconfig.json");
    expect(config.options).toBeDefined();
  });
});

describe("import audit fixtures", () => {
  it("detects static imports, re-exports, dynamic imports and CommonJS requires", () => {
    const file = join(fixtures, "typescript", "main.ts");
    const source = readFileSync(file, "utf8");
    const imports = collectTsImports(source, file);
    expect(imports.map(item => item.importKind)).toEqual([
      "staticImport", "reExport", "dynamicImport", "commonJsRequire",
    ]);
    expect(imports.map(item => item.line)).toEqual([1, 2, 3, 4]);
  });

  it("resolves Python relative imports against the package directory", () => {
    const root = join(fixtures, "python");
    const importer = join(root, "app", "main.py");
    const result = resolvePythonImport(
      { source: ".helpers", specifiers: ["thing"] },
      importer,
      root,
      new Set(["app/__init__.py", "app/main.py", "app/helpers.py"]),
    );
    expect(result).toEqual({
      classification: "internalResolved",
      resolvedPath: "app/helpers.py",
      cause: null,
    });
  });

  it("checks explicit extensions and directory index candidates", () => {
    const basePath = join("/repo", "src", "module");
    expect(fileCandidates(basePath)).toContain(basePath + ".ts");
    expect(fileCandidates(basePath)).toContain(join(basePath, "index.ts"));
  });

  it("includes CommonJS source files in the audit inventory", () => {
    const legacyFile = join(fixtures, "typescript", "legacy.cjs");
    expect(isAuditableSourceFile(legacyFile, false)).toBe(true);
  });

  it("resolves extensionless CommonJS requires to tracked .cjs files", () => {
    const importer = join(fixtures, "typescript", "main.ts");
    const projectRoot = resolve(here, "../../../../..");
    const legacyFile = join(fixtures, "typescript", "legacy.cjs");
    const legacyPath = relative(projectRoot, legacyFile).replaceAll("\\", "/");
    const result = resolveTypeScriptImport(
      "./legacy",
      importer,
      projectRoot,
      { moduleResolution: ts.ModuleResolutionKind.Bundler, allowJs: true },
      new Set([legacyPath]),
      new Map(),
    );
    expect(result).toEqual({
      classification: "internalResolved",
      resolvedPath: legacyPath,
      cause: null,
    });
  });

  it("classifies existing CSS imports as non-code resources", () => {
    const pluginRoot = resolve(here, "../..");
    const projectRoot = resolve(pluginRoot, "../../..");
    const importer = join(pluginRoot, "packages", "dashboard", "src", "main.tsx");
    const result = resolveTypeScriptImport(
      "./index.css",
      importer,
      projectRoot,
      { moduleResolution: ts.ModuleResolutionKind.Bundler },
      new Set(),
      new Map(),
    );
    expect(result).toEqual({
      classification: "nonCodeResource",
      resolvedPath: "marketplace/plugins/understand-anything/packages/dashboard/src/index.css",
      cause: "non_code_resource",
    });
  });

  it("maps workspace package exports from dist declarations to tracked source files", () => {
    const pluginRoot = resolve(here, "../..");
    const projectRoot = resolve(pluginRoot, "../../..");
    const coreRoot = join(pluginRoot, "packages", "core");
    const manifest = JSON.parse(readFileSync(join(coreRoot, "package.json"), "utf8"));
    const packages = new Map([["@understand-anything/core", { root: coreRoot, manifest }]]);
    const sourcePath = "marketplace/plugins/understand-anything/packages/core/src/types.ts";
    const result = resolveWorkspaceExport("@understand-anything/core/types", projectRoot, packages, new Set([sourcePath]));
    expect(result).toEqual({ classification: "internalResolved", resolvedPath: sourcePath, cause: null });
  });

  it("resolves the plugin root package types entry to its source file", () => {
    const pluginRoot = resolve(here, "../..");
    const projectRoot = resolve(pluginRoot, "../../..");
    const manifest = JSON.parse(readFileSync(join(pluginRoot, "package.json"), "utf8"));
    const packages = new Map([["@understand-anything/skill", { root: pluginRoot, manifest }]]);
    const sourcePath = relative(projectRoot, join(pluginRoot, "src", "index.ts")).replaceAll("\\", "/");
    const result = resolveWorkspaceExport("@understand-anything/skill", projectRoot, packages, new Set([sourcePath]));
    expect(result).toEqual({ classification: "internalResolved", resolvedPath: sourcePath, cause: null });
  });

  it("maps explicit workspace dist imports to source files when a source counterpart exists", () => {
    const pluginRoot = resolve(here, "../..");
    const projectRoot = resolve(pluginRoot, "../../..");
    const coreRoot = join(pluginRoot, "packages", "core");
    const manifest = JSON.parse(readFileSync(join(coreRoot, "package.json"), "utf8"));
    const packages = new Map([["@understand-anything/core", { root: coreRoot, manifest }]]);
    const sourcePath = "marketplace/plugins/understand-anything/packages/core/src/index.ts";
    const result = resolveGeneratedWorkspaceTarget(
      join(coreRoot, "dist", "index.js"),
      projectRoot,
      packages,
      new Set([sourcePath]),
    );
    expect(result).toEqual({ classification: "internalResolved", resolvedPath: sourcePath, cause: null });
  });
  it("collects import-equals, type imports, require.resolve and module.require", () => {
    const source = [
      'import legacy = require("./legacy");',
      'type User = import("./types").User;',
      'const schema = require.resolve("./schemas/user.json");',
      'const adapter = module.require("./adapter");',
    ].join("\n");
    const imports = collectTsImports(source, "fixture.ts");
    expect(imports.map(item => [item.source, item.importKind])).toEqual([
      ["./legacy", "commonJsImportEquals"],
      ["./types", "typeImport"],
      ["./schemas/user.json", "commonJsResolve"],
      ["./adapter", "commonJsModuleRequire"],
    ]);
  });

  it("loads jsconfig.json for JavaScript projects when no tsconfig.json applies", () => {
    const root = mkdtempSync(join(tmpdir(), "ua-jsconfig-"));
    try {
      mkdirSync(join(root, "src"), { recursive: true });
      writeFileSync(join(root, "jsconfig.json"), JSON.stringify({
        compilerOptions: { baseUrl: ".", paths: { "@/*": ["src/*"] } },
      }));
      const source = join(root, "src", "main.js");
      writeFileSync(source, "export const value = 1;");

      const config = loadTsConfig(source, root);
      expect(config.configPath).toBe(join(root, "jsconfig.json"));
      expect(resolve(config.options.baseUrl)).toBe(root);
      expect(config.options.paths["@/*"]).toEqual(["src/*"]);
      expect(config.options.allowJs).toBe(true);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

describe("audit-imports path safety", () => {

  it("rejects a symlinked workspace packages directory before traversal", () => {
    const projectRoot = mkdtempSync(join(tmpdir(), "ua-import-audit-project-"));
    const externalRoot = mkdtempSync(join(tmpdir(), "ua-import-audit-external-"));
    try {
      const workspaceRoot = join(projectRoot, "marketplace", "plugins", "understand-anything");
      mkdirSync(workspaceRoot, { recursive: true });
      writeFileSync(join(workspaceRoot, "package.json"), JSON.stringify({ name: "workspace" }));
      writeFileSync(join(workspaceRoot, "pnpm-workspace.yaml"), "packages: [packages/*]");
      symlinkSync(externalRoot, join(workspaceRoot, "packages"), process.platform === "win32" ? "junction" : "dir");

      expect(() => collectWorkspacePackages(projectRoot))
        .toThrow(/symbolic links are not allowed/);
    } finally {
      rmSync(projectRoot, { recursive: true, force: true });
      rmSync(externalRoot, { recursive: true, force: true });
    }
  });

  it.skipIf(process.platform === "win32")("rejects a symlinked output path before writing the report", () => {
    const projectRoot = mkdtempSync(join(tmpdir(), "ua-import-audit-project-"));
    const externalRoot = mkdtempSync(join(tmpdir(), "ua-import-audit-external-"));
    try {
      const externalReport = join(externalRoot, "report.json");
      const outputPath = join(projectRoot, "report.json");
      writeFileSync(externalReport, "preserve");
      symlinkSync(externalReport, outputPath, "file");

      const result = spawnSync(process.execPath, [
        join(here, "audit-imports.mjs"),
        "--project-root", projectRoot,
        "--output", outputPath,
        "--commit", "test-commit",
        "--ref", "test-ref",
      ], { cwd: projectRoot, encoding: "utf8" });

      expect(result.status).not.toBe(0);
      expect(result.stderr).toContain("symbolic links are not allowed");
      expect(readFileSync(externalReport, "utf8")).toBe("preserve");
    } finally {
      rmSync(projectRoot, { recursive: true, force: true });
      rmSync(externalRoot, { recursive: true, force: true });
    }
  });

  it.skipIf(process.platform === "win32")("rejects symlinked workspace manifests before reading them", () => {
    const projectRoot = mkdtempSync(join(tmpdir(), "ua-import-audit-project-"));
    const externalRoot = mkdtempSync(join(tmpdir(), "ua-import-audit-external-"));
    try {
      const workspaceRoot = join(projectRoot, "marketplace", "plugins", "understand-anything");
      mkdirSync(workspaceRoot, { recursive: true });
      writeFileSync(join(projectRoot, "pnpm-workspace.yaml"), "packages: []");
      writeFileSync(join(externalRoot, "package.json"), JSON.stringify({ name: "external" }));
      symlinkSync(join(externalRoot, "package.json"), join(workspaceRoot, "package.json"), "file");

      expect(() => collectWorkspacePackages(projectRoot))
        .toThrow(/symbolic links are not allowed/);
    } finally {
      rmSync(projectRoot, { recursive: true, force: true });
      rmSync(externalRoot, { recursive: true, force: true });
    }
  });
});

});
