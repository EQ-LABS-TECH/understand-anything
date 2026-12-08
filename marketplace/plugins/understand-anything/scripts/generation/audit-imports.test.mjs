import { describe, expect, it } from "vitest";
import { collectTsImports, fileCandidates } from "./audit-imports.mjs";

describe("import audit helpers", () => {
  it("detects static imports, re-exports, dynamic imports and CommonJS requires", () => {
    const source = [
      'import value from "./value";',
      'export { item } from "./barrel";',
      'const lazy = import("./lazy");',
      'const legacy = require("./legacy");',
    ].join("\\n");
    const imports = collectTsImports(source, "fixture.ts");
    expect(imports.map(item => item.importKind)).toEqual([
      "staticImport", "reExport", "dynamicImport", "commonJsRequire",
    ]);
    expect(imports.map(item => item.line)).toEqual([1, 2, 3, 4]);
  });

  it("checks explicit extensions and directory index candidates", () => {
    expect(fileCandidates("/repo/src/module")).toContain("/repo/src/module.ts");
    expect(fileCandidates("/repo/src/module")).toContain("/repo/src/module/index.ts");
  });
});
