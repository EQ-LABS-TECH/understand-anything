import { describe, it, expect } from "vitest";
import { buildResult } from "../../skills/understand/extract-structure-result.mjs";

const file = (overrides = {}) => ({
  path: "src/foo.py",
  language: "python",
  fileCategory: "code",
  ...overrides,
});

const analysis = (overrides = {}) => ({
  functions: [],
  classes: [],
  imports: [],
  exports: [],
  ...overrides,
});

describe("extract-structure buildResult", () => {
  describe("language pass-through", () => {
    it("preserves the input language on the output", () => {
      const result = buildResult(file({ language: "python" }), 10, 8, analysis(), null, {});
      expect(result.language).toBe("python");
    });

    it("preserves null when caller did not set a language", () => {
      // Documents the failure mode the SKILL.md/file-analyzer.md fix prevents:
      // if the dispatch prompt loses `language`, it propagates to the output.
      const result = buildResult(file({ language: null }), 10, 8, analysis(), null, {});
      expect(result.language).toBeNull();
    });
  });

  describe("callGraph preservation", () => {
    it("preserves callGraph when structural analysis is null", () => {
      const callGraph = [{
        caller: "run",
        callee: "self.execute",
        lineNumber: 12,
        callerQualifiedName: "<module>.Engine.run",
        callerKind: "function",
        calleeExpression: "self.execute",
        calleeKind: "attribute",
        columnNumber: 4,
        endLineNumber: 12,
        endColumnNumber: 17,
      }];

      const result = buildResult(file(), 20, 15, null, callGraph, {});

      expect(result.metrics).toEqual({});
      expect(result.callGraph).toEqual(callGraph);
      expect(result.callGraph[0]).toMatchObject({
        callerQualifiedName: "<module>.Engine.run",
        calleeExpression: "self.execute",
        columnNumber: 4,
        endColumnNumber: 17,
      });
    });
  });
  describe("importCount fallback", () => {
    // Only relative imports count toward the fallback metric — external
    // package imports would never produce edges so counting them would be
    // misleading. (`.helpers`, `..util`, `./local` all start with `.`)
    const analysisWithImports = analysis({
      imports: [
        { source: ".helpers", specifiers: [] },
        { source: "..util", specifiers: [] },
        { source: "./local", specifiers: [] },
      ],
    });

    it("uses pre-resolved imports when batchImportData has entries", () => {
      const batchImportData = { "src/foo.py": ["src/bar.py", "src/baz.py"] };
      const result = buildResult(file(), 10, 8, analysisWithImports, null, batchImportData);
      expect(result.metrics.importCount).toBe(2);
    });

    it("falls back to parser imports when batchImportData entry is an empty array", () => {
      // Regression test: empty arrays are truthy in JS, so a naive `if (importPaths)`
      // would clobber the parser's count with 0. This is the bug Python projects
      // using absolute imports (which the project scanner doesn't resolve) hit.
      const batchImportData = { "src/foo.py": [] };
      const result = buildResult(file(), 10, 8, analysisWithImports, null, batchImportData);
      expect(result.metrics.importCount).toBe(3);
    });

    it("falls back to parser imports when batchImportData has no entry for the file", () => {
      const result = buildResult(file(), 10, 8, analysisWithImports, null, {});
      expect(result.metrics.importCount).toBe(3);
    });

    it("falls back to parser imports when batchImportData is undefined", () => {
      const result = buildResult(file(), 10, 8, analysisWithImports, null, undefined);
      expect(result.metrics.importCount).toBe(3);
    });

    it("reports 0 imports when neither source has any", () => {
      const result = buildResult(file(), 10, 8, analysis(), null, { "src/foo.py": [] });
      expect(result.metrics.importCount).toBe(0);
    });

    it("excludes external package imports from the fallback count", () => {
      // Regression: pre-2.6.2 the fallback counted ALL parser imports (incl.
      // `os`, `sys`, etc.), so files where the scanner couldn't resolve
      // anything would over-report imports vs. files where it could.
      const ext = analysis({
        imports: [
          { source: "os", specifiers: [] },
          { source: "sys", specifiers: [] },
          { source: "./local", specifiers: [] },
        ],
      });
      const result = buildResult(file(), 10, 8, ext, null, {});
      expect(result.metrics.importCount).toBe(1);
    });
  });

  describe("qualified identities", () => {
    it("preserves qualified names and lexical parents", () => {
      const result = buildResult(file(), 20, 15, analysis({
        functions: [{
          name: "inner",
          lineRange: [5, 8],
          params: ["value"],
          qualifiedName: "<module>.outer.inner",
          parentQualifiedName: "<module>.outer",
        }],
        classes: [{
          name: "Service",
          lineRange: [10, 18],
          methods: ["execute"],
          properties: [],
          qualifiedName: "<module>.Service",
        }],
      }), null, {});

      expect(result.functions[0]).toMatchObject({
        qualifiedName: "<module>.outer.inner",
        parentQualifiedName: "<module>.outer",
      });
      expect(result.classes[0]).toMatchObject({
        qualifiedName: "<module>.Service",
      });
      expect(result.classes[0]).not.toHaveProperty("parentQualifiedName");
    });

    it("omits qualified identity fields when absent", () => {
      const result = buildResult(file(), 10, 8, analysis({
        functions: [{ name: "legacy", lineRange: [1, 3], params: [] }],
        classes: [{
          name: "LegacyClass",
          lineRange: [5, 9],
          methods: [],
          properties: [],
        }],
      }), null, {});

      expect(result.functions[0]).not.toHaveProperty("qualifiedName");
      expect(result.functions[0]).not.toHaveProperty("parentQualifiedName");
      expect(result.classes[0]).not.toHaveProperty("qualifiedName");
      expect(result.classes[0]).not.toHaveProperty("parentQualifiedName");
    });
  });
  describe("totalLines", () => {
    // Documents the off-by-one fix: `wc -l` reports N for a POSIX text file
    // with N lines + trailing \n; the extractor must match.
    it("matches wc -l semantics for trailing-newline files", () => {
      // Mimic what main() computes: read file, split on \n.
      // Build a synthetic 3-line file ending in \n.
      const content = "a\nb\nc\n";
      const lines = content.split("\n"); // ["a","b","c",""]
      const totalLines = content.endsWith("\n") ? Math.max(0, lines.length - 1) : lines.length;
      expect(totalLines).toBe(3);
    });

    it("counts content without trailing newline correctly", () => {
      const content = "a\nb\nc";
      const lines = content.split("\n");
      const totalLines = content.endsWith("\n") ? Math.max(0, lines.length - 1) : lines.length;
      expect(totalLines).toBe(3);
    });

  });
});
