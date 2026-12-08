import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { collectTsImports, fileCandidates, resolvePythonImport } from "./import-audit-utils.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const fixtures = join(here, "fixtures", "import-audit");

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
});
