import { describe, it, expect, vi, beforeEach } from "vitest";
import type { StructuralAnalysis } from "../types.js";
import {
  contentHash,
  extractFileFingerprint,
  compareFingerprints,
  analyzeChanges,
  buildFingerprintStore,
  type FileFingerprint,
  type FunctionFingerprint,
  type ClassFingerprint,
  type FingerprintStore,
} from "../fingerprint.js";

// Mock fs and path for analyzeChanges
vi.mock("node:fs", () => ({
  readFileSync: vi.fn(),
  existsSync: vi.fn(),
  lstatSync: vi.fn(() => ({ isSymbolicLink: () => false })),
  realpathSync: vi.fn((path: string) => path),
}));

import { readFileSync, existsSync } from "node:fs";

const mockedReadFileSync = vi.mocked(readFileSync);
const mockedExistsSync = vi.mocked(existsSync);

beforeEach(() => {
  vi.clearAllMocks();
});

describe("buildFingerprintStore", () => {
  it("uses content-only fingerprints when parser structure is not fully represented", () => {
    mockedExistsSync.mockReturnValue(true);
    mockedReadFileSync.mockReturnValue('{"enabled":true}');
    const registry = {
      analyzeFile: vi.fn().mockReturnValue({
        functions: [],
        classes: [],
        imports: [],
        exports: [],
        definitions: [{ name: "enabled", kind: "property" }],
      }),
      getLanguageForFile: vi.fn().mockReturnValue("json"),
    } as any;

    const store = buildFingerprintStore(
      "/project",
      ["config.json"],
      registry,
      "abc123",
      { structuralFingerprintLanguages: new Set(["typescript"]) },
    );

    expect(store.files["config.json"].hasStructuralAnalysis).toBe(false);
    expect(store.files["config.json"].contentHash).toBe(contentHash('{"enabled":true}'));
  });

  it("uses content-only fingerprints when structural analysis throws", () => {
    mockedExistsSync.mockReturnValue(true);
    mockedReadFileSync.mockReturnValue("export const value = 1;");
    const registry = {
      analyzeFile: vi.fn(() => {
        throw new Error("Tree-sitter grammar unavailable");
      }),
      getLanguageForFile: vi.fn().mockReturnValue("typescript"),
    } as any;

    const store = buildFingerprintStore(
      "/project",
      ["src/value.ts"],
      registry,
      "abc123",
      { structuralFingerprintLanguages: new Set(["typescript"]) },
    );

    expect(store.files["src/value.ts"].hasStructuralAnalysis).toBe(false);
    expect(store.files["src/value.ts"].contentHash)
      .toBe(contentHash("export const value = 1;"));
  });
});

describe("contentHash", () => {
  it("produces consistent SHA-256 hashes", () => {
    const hash1 = contentHash("hello world");
    const hash2 = contentHash("hello world");
    expect(hash1).toBe(hash2);
    expect(hash1).toMatch(/^[a-f0-9]{64}$/);
  });

  it("produces different hashes for different content", () => {
    expect(contentHash("hello")).not.toBe(contentHash("world"));
  });
});

describe("extractFileFingerprint", () => {
  it("never classifies changed unresolved receivers as cosmetic", () => {
    const fingerprint = (content: string) => extractFileFingerprint("a.rs", content, {
      functions: [{ name: "run", owner: null, lineRange: [1, 1], params: ["self"] }],
      classes: [], imports: [], exports: [],
    });
    const before = fingerprint("impl TraitA for A { fn run(&self) {} }");
    const after = fingerprint("impl TraitB for B { fn run(&self) {} }");
    expect(compareFingerprints(before, before).changeLevel).toBe("NONE");
    expect(compareFingerprints(before, after).changeLevel).toBe("STRUCTURAL");
    const resolved = { ...after, functions: after.functions.map(fn => ({ ...fn, owner: "B" })) };
    expect(compareFingerprints(before, resolved).changeLevel).toBe("STRUCTURAL");
    expect(compareFingerprints(resolved, before).changeLevel).toBe("STRUCTURAL");
  });

  it("classifies receiver changes as structural without a local class declaration", () => {
    const fingerprint = (owner: string | undefined, content: string) => extractFileFingerprint("a.go", content, {
      functions: [{ name: "Run", owner, lineRange: [2, 2], params: [] }],
      classes: [], imports: [], exports: [],
    });
    const original = fingerprint("A", "func (a A) Run() {}");
    const changed = fingerprint("B", "func (a B) Run() {}");
    expect(changed.functions[0].owner).toBe("B");
    expect(compareFingerprints(original, changed).changeLevel).toBe("STRUCTURAL");
    expect(compareFingerprints(fingerprint(undefined, "old evidence"), changed).changeLevel).toBe("STRUCTURAL");
    expect(compareFingerprints(changed, fingerprint("B", "body edit")).changeLevel).toBe("COSMETIC");
  });

  it("extracts function fingerprints from analysis", () => {
    const analysis: StructuralAnalysis = {
      functions: [
        { name: "main", lineRange: [1, 20], params: ["config", "options"], returnType: "void" },
        { name: "helper", lineRange: [22, 30], params: [], returnType: "string" },
      ],
      classes: [],
      imports: [],
      exports: [{ name: "main", lineNumber: 1 }],
    };

    const fp = extractFileFingerprint("src/index.ts", "const x = 1;\n".repeat(30), analysis);

    expect(fp.filePath).toBe("src/index.ts");
    expect(fp.functions).toHaveLength(2);
    expect(fp.functions[0]).toEqual({
      name: "main",
      params: ["config", "options"],
      returnType: "void",
      exported: true,
      lineCount: 20,
    });
    expect(fp.functions[1]).toEqual({
      name: "helper",
      params: [],
      returnType: "string",
      exported: false,
      lineCount: 9,
    });
  });

  it("extracts class fingerprints", () => {
    const analysis: StructuralAnalysis = {
      functions: [],
      classes: [
        { name: "MyClass", lineRange: [1, 50], methods: ["doStuff", "init"], properties: ["name"] },
      ],
      imports: [],
      exports: [{ name: "MyClass", lineNumber: 1 }],
    };

    const fp = extractFileFingerprint("src/my-class.ts", "x\n".repeat(50), analysis);

    expect(fp.classes).toHaveLength(1);
    expect(fp.classes[0]).toEqual({
      name: "MyClass",
      methods: ["doStuff", "init"],
      properties: ["name"],
      exported: true,
      lineCount: 50,
    });
  });

  it("associates exports recorded before a declaration", () => {
    const analysis: StructuralAnalysis = {
      functions: [
        { name: "decorated", lineRange: [2, 5], params: [] },
      ],
      classes: [],
      imports: [],
      exports: [{ name: "decorated", lineNumber: 1 }],
    };

    const fp = extractFileFingerprint("src/decorated.py", "x\n".repeat(5), analysis);

    expect(fp.functions[0].exported).toBe(true);
  });

  it("does not associate exports recorded after a declaration", () => {
    const analysis: StructuralAnalysis = {
      functions: [
        { name: "foo", lineRange: [1, 10], params: [] },
      ],
      classes: [],
      imports: [],
      exports: [{ name: "foo", lineNumber: 8 }],
    };

    const fp = extractFileFingerprint("src/index.ts", "x\n".repeat(10), analysis);

    expect(fp.functions[0].exported).toBe(false);
  });

  it("does not guess the target of an export after an earlier homonymous declaration", () => {
    const analysis: StructuralAnalysis = {
      functions: [
        {
          name: "run",
          qualifiedName: "module.first.run",
          lineRange: [1, 3],
          params: [],
        },
        {
          name: "run",
          qualifiedName: "module.second.run",
          lineRange: [8, 10],
          params: [],
        },
      ],
      classes: [],
      imports: [],
      exports: [{ name: "run", lineNumber: 7 }],
    };

    const fp = extractFileFingerprint("src/index.ts", "x\n".repeat(10), analysis);

    expect(fp.functions[0].exported).toBe(false);
    expect(fp.functions[1].exported).toBe(false);
  });

  it("associates a default export with a unique declaration", () => {
    const analysis: StructuralAnalysis = {
      functions: [],
      classes: [
        { name: "Widget", lineRange: [2, 8], methods: [], properties: [] },
      ],
      imports: [],
      exports: [{ name: "default", lineNumber: 2, isDefault: true }],
    };

    const fp = extractFileFingerprint("src/widget.ts", "x\n".repeat(8), analysis);

    expect(fp.classes[0].exported).toBe(true);
  });
  it("associates a default export with its unique following declaration despite an earlier declaration", () => {
    const analysis: StructuralAnalysis = {
      functions: [
        { name: "helper", lineRange: [1, 3], params: [] },
      ],
      classes: [
        { name: "Widget", lineRange: [5, 8], methods: [], properties: [] },
      ],
      imports: [],
      exports: [{ name: "default", lineNumber: 4, isDefault: true }],
    };

    const fp = extractFileFingerprint("src/widget.ts", "x\n".repeat(8), analysis);

    expect(fp.functions[0].exported).toBe(false);
    expect(fp.classes[0].exported).toBe(true);
  });

  it("does not guess a default export when multiple declarations are candidates", () => {
    const analysis: StructuralAnalysis = {
      functions: [
        { name: "first", lineRange: [2, 4], params: [] },
        { name: "second", lineRange: [6, 8], params: [] },
      ],
      classes: [],
      imports: [],
      exports: [{ name: "default", lineNumber: 1, isDefault: true }],
    };

    const fp = extractFileFingerprint("src/index.ts", "x\n".repeat(8), analysis);

    expect(fp.functions.every((fn) => !fn.exported)).toBe(true);
  });
  it("does not assign a later alias export to a future homonymous declaration", () => {
    const analysis: StructuralAnalysis = {
      functions: [
        { name: "foo", lineRange: [1, 3], params: [] },
        { name: "foo", lineRange: [8, 10], params: [] },
      ],
      classes: [],
      imports: [],
      exports: [{ name: "foo", lineNumber: 5 }],
    };

    const fp = extractFileFingerprint("src/index.ts", "x\n".repeat(10), analysis);

    expect(fp.functions[0].exported).toBe(false);
    expect(fp.functions[1].exported).toBe(false);
  });
  it("extracts import and export fingerprints", () => {
    const analysis: StructuralAnalysis = {
      functions: [],
      classes: [],
      imports: [
        { source: "./utils", specifiers: ["format", "parse"], lineNumber: 1 },
        { source: "node:fs", specifiers: ["readFileSync"], lineNumber: 2 },
      ],
      exports: [{ name: "main", lineNumber: 5 }, { name: "default", lineNumber: 10 }],
    };

    const fp = extractFileFingerprint("src/index.ts", "x\n", analysis);

    expect(fp.imports).toHaveLength(2);
    expect(fp.imports[0]).toEqual({ source: "./utils", specifiers: ["format", "parse"] });
    expect(fp.exports).toEqual(["main", "default"]);
  });

  it("computes content hash and total lines", () => {
    const content = "line1\nline2\nline3\n";
    const analysis: StructuralAnalysis = {
      functions: [],
      classes: [],
      imports: [],
      exports: [],
    };

    const fp = extractFileFingerprint("src/empty.ts", content, analysis);

    expect(fp.contentHash).toBe(contentHash(content));
    expect(fp.totalLines).toBe(4); // 3 lines + trailing newline = 4 elements
  });
});

describe("compareFingerprints", () => {
  const baseFp: FileFingerprint = {
    filePath: "src/index.ts",
    contentHash: "abc123",
    functions: [
      { name: "main", params: ["config"], returnType: "void", exported: true, lineCount: 20 },
    ],
    classes: [],
    imports: [{ source: "./utils", specifiers: ["format"] }],
    exports: ["main"],
    totalLines: 30,
    hasStructuralAnalysis: true,
  };

  it("returns NONE when content hash is identical", () => {
    const result = compareFingerprints(baseFp, { ...baseFp });
    expect(result.changeLevel).toBe("NONE");
    expect(result.details).toHaveLength(0);
  });

  it("returns COSMETIC when content changed but structure is identical", () => {
    const newFp = { ...baseFp, contentHash: "different_hash" };
    const result = compareFingerprints(baseFp, newFp);
    expect(result.changeLevel).toBe("COSMETIC");
    expect(result.details).toContain("internal logic changed (no structural impact)");
  });

  it("detects new functions", () => {
    const newFp: FileFingerprint = {
      ...baseFp,
      contentHash: "different",
      functions: [
        ...baseFp.functions,
        { name: "newFunc", params: [], exported: false, lineCount: 10 },
      ],
    };
    const result = compareFingerprints(baseFp, newFp);
    expect(result.changeLevel).toBe("STRUCTURAL");
    expect(result.details).toContain("new function: newFunc");
  });

  it("detects removed functions", () => {
    const newFp: FileFingerprint = {
      ...baseFp,
      contentHash: "different",
      functions: [],
    };
    const result = compareFingerprints(baseFp, newFp);
    expect(result.changeLevel).toBe("STRUCTURAL");
    expect(result.details).toContain("removed function: main");
  });

  it("detects parameter changes", () => {
    const newFp: FileFingerprint = {
      ...baseFp,
      contentHash: "different",
      functions: [
        { name: "main", params: ["config", "options"], returnType: "void", exported: true, lineCount: 20 },
      ],
    };
    const result = compareFingerprints(baseFp, newFp);
    expect(result.changeLevel).toBe("STRUCTURAL");
    expect(result.details).toContain("params changed: main");
  });

  it("detects export status changes", () => {
    const newFp: FileFingerprint = {
      ...baseFp,
      contentHash: "different",
      functions: [
        { name: "main", params: ["config"], returnType: "void", exported: false, lineCount: 20 },
      ],
    };
    const result = compareFingerprints(baseFp, newFp);
    expect(result.changeLevel).toBe("STRUCTURAL");
    expect(result.details).toContain("export status changed: main");
  });

  it("detects significant size changes (>50%)", () => {
    const newFp: FileFingerprint = {
      ...baseFp,
      contentHash: "different",
      functions: [
        { name: "main", params: ["config"], returnType: "void", exported: true, lineCount: 60 },
      ],
    };
    const result = compareFingerprints(baseFp, newFp);
    expect(result.changeLevel).toBe("STRUCTURAL");
    expect(result.details.some((d) => d.includes("significant size change"))).toBe(true);
  });

  it("detects import changes", () => {
    const newFp: FileFingerprint = {
      ...baseFp,
      contentHash: "different",
      imports: [{ source: "./helpers", specifiers: ["doStuff"] }],
    };
    const result = compareFingerprints(baseFp, newFp);
    expect(result.changeLevel).toBe("STRUCTURAL");
    expect(result.details).toContain("imports changed");
  });

  it("detects export list changes", () => {
    const newFp: FileFingerprint = {
      ...baseFp,
      contentHash: "different",
      exports: ["main", "helper"],
    };
    const result = compareFingerprints(baseFp, newFp);
    expect(result.changeLevel).toBe("STRUCTURAL");
    expect(result.details).toContain("exports changed");
  });

  it("detects new and removed classes", () => {
    const withClass: FileFingerprint = {
      ...baseFp,
      contentHash: "different",
      classes: [{ name: "MyClass", methods: ["init"], properties: [], exported: true, lineCount: 30 }],
      hasStructuralAnalysis: true,
    };
    const result = compareFingerprints(baseFp, withClass);
    expect(result.changeLevel).toBe("STRUCTURAL");
    expect(result.details).toContain("new class: MyClass");
  });

  it("detects class method changes", () => {
    const oldFp: FileFingerprint = {
      ...baseFp,
      classes: [{ name: "Foo", methods: ["a", "b"], properties: [], exported: true, lineCount: 30 }],
      hasStructuralAnalysis: true,
    };
    const newFp: FileFingerprint = {
      ...baseFp,
      contentHash: "different",
      classes: [{ name: "Foo", methods: ["a", "c"], properties: [], exported: true, lineCount: 30 }],
      hasStructuralAnalysis: true,
    };
    const result = compareFingerprints(oldFp, newFp);
    expect(result.changeLevel).toBe("STRUCTURAL");
    expect(result.details).toContain("methods changed: Foo");
  });

  it("does NOT mutate input arrays (sort must use spread-copy)", () => {
    const oldFp: FileFingerprint = {
      ...baseFp,
      classes: [{ name: "Foo", methods: ["b", "a"], properties: ["y", "x"], exported: true, lineCount: 30 }],
      imports: [{ source: "./utils", specifiers: ["z", "a"] }],
      hasStructuralAnalysis: true,
    };
    const newFp: FileFingerprint = {
      ...baseFp,
      contentHash: "different",
      classes: [{ name: "Foo", methods: ["b", "a"], properties: ["y", "x"], exported: true, lineCount: 30 }],
      imports: [{ source: "./utils", specifiers: ["z", "a"] }],
      hasStructuralAnalysis: true,
    };

    // Snapshot original order before comparison
    const oldMethodsBefore = [...oldFp.classes[0].methods];
    const oldPropertiesBefore = [...oldFp.classes[0].properties];
    const oldSpecifiersBefore = [...oldFp.imports[0].specifiers];
    const newMethodsBefore = [...newFp.classes[0].methods];
    const newPropertiesBefore = [...newFp.classes[0].properties];
    const newSpecifiersBefore = [...newFp.imports[0].specifiers];

    compareFingerprints(oldFp, newFp);

    // Arrays must remain in their original order (not sorted in-place)
    expect(oldFp.classes[0].methods).toEqual(oldMethodsBefore);
    expect(oldFp.classes[0].properties).toEqual(oldPropertiesBefore);
    expect(oldFp.imports[0].specifiers).toEqual(oldSpecifiersBefore);
    expect(newFp.classes[0].methods).toEqual(newMethodsBefore);
    expect(newFp.classes[0].properties).toEqual(newPropertiesBefore);
    expect(newFp.imports[0].specifiers).toEqual(newSpecifiersBefore);
  });

  it("classifies as STRUCTURAL when hasStructuralAnalysis is false (no tree-sitter)", () => {
    const oldFp: FileFingerprint = {
      filePath: "config.yaml",
      contentHash: "hash_old",
      functions: [],
      classes: [],
      imports: [],
      exports: [],
      totalLines: 10,
      hasStructuralAnalysis: false,
    };
    const newFp: FileFingerprint = {
      filePath: "config.yaml",
      contentHash: "hash_new",
      functions: [],
      classes: [],
      imports: [],
      exports: [],
      totalLines: 12,
      hasStructuralAnalysis: false,
    };

    const result = compareFingerprints(oldFp, newFp);
    expect(result.changeLevel).toBe("STRUCTURAL");
    expect(result.details).toContain("no structural analysis available — conservative classification");
  });

  it("matches same-named functions by qualified identity, regardless of declaration order", () => {
    const make = (hash: string, functions: FunctionFingerprint[]): FileFingerprint => ({
      ...baseFp,
      contentHash: hash,
      functions,
    });

    const oldFp = make("old", [
      { name: "run", qualifiedName: "<module>.ServiceA.run", params: ["a"], exported: false, lineCount: 5 },
      { name: "run", qualifiedName: "<module>.ServiceB.run", params: ["b"], exported: false, lineCount: 5 },
    ]);

    const newFp = make("new", [
      { name: "run", qualifiedName: "<module>.ServiceB.run", params: ["b"], exported: false, lineCount: 5 },
      { name: "run", qualifiedName: "<module>.ServiceA.run", params: ["a"], exported: false, lineCount: 5 },
    ]);

    expect(compareFingerprints(oldFp, newFp).changeLevel).toBe("COSMETIC");
  });

  it("matches same-named classes by qualified identity", () => {
    const make = (hash: string, classes: ClassFingerprint[]): FileFingerprint => ({
      ...baseFp,
      contentHash: hash,
      classes,
    });

    const oldFp = make("old", [
      { name: "Config", qualifiedName: "<module>.ServiceA.Config", methods: ["load"], properties: ["a"], exported: false, lineCount: 10 },
      { name: "Config", qualifiedName: "<module>.ServiceB.Config", methods: ["save"], properties: ["b"], exported: false, lineCount: 10 },
    ]);

    const newFp = make("new", [
      { name: "Config", qualifiedName: "<module>.ServiceB.Config", methods: ["save"], properties: ["b"], exported: false, lineCount: 10 },
      { name: "Config", qualifiedName: "<module>.ServiceA.Config", methods: ["load"], properties: ["a"], exported: false, lineCount: 10 },
    ]);

    expect(compareFingerprints(oldFp, newFp).changeLevel).toBe("COSMETIC");
  });

  it("classifies legacy-to-qualified identity migration conservatively", () => {
    const oldFp = { ...baseFp };
    const newFp: FileFingerprint = {
      ...baseFp,
      contentHash: "new",
      functions: [
        {
          name: "main",
          qualifiedName: "<module>.main",
          params: ["config"],
          returnType: "void",
          exported: true,
          lineCount: 20,
        },
      ],
    };

    const result = compareFingerprints(oldFp, newFp);
    expect(result.changeLevel).toBe("STRUCTURAL");
    expect(result.details).toContain(
      "incompatible fingerprint identity metadata — conservative classification",
    );
  });

  it("supports matching fingerprints with the same mixed identity profile", () => {
    const oldFp: FileFingerprint = {
      ...baseFp,
      functions: [
        { name: "main", qualifiedName: "<module>.main", params: ["config"], returnType: "void", exported: true, lineCount: 20 },
        { name: "legacy", params: [], exported: false, lineCount: 4 },
      ],
    };

    const newFp: FileFingerprint = {
      ...oldFp,
      contentHash: "new",
      functions: [
        { name: "main", qualifiedName: "<module>.main", params: ["config"], returnType: "void", exported: true, lineCount: 20 },
        { name: "legacy", params: [], exported: false, lineCount: 4 },
      ],
    };

    expect(compareFingerprints(oldFp, newFp).changeLevel).toBe("COSMETIC");
  });
  describe("same-named functions on different owners", () => {
    const rustFp = (
      hash: string,
      aParams: string[],
      bParams: string[],
    ): FileFingerprint => ({
      filePath: "src/lib.rs",
      contentHash: hash,
      functions: [
        { name: "new", owner: "A", params: aParams, exported: true, lineCount: 3 },
        { name: "new", owner: "B", params: bParams, exported: true, lineCount: 3 },
      ],
      classes: [],
      imports: [],
      exports: [],
      totalLines: 10,
      hasStructuralAnalysis: true,
    });

    it("stays COSMETIC when neither method's signature changed", () => {
      const result = compareFingerprints(
        rustFp("old", ["x: i32"], ["y: String"]),
        rustFp("new", ["x: i32"], ["y: String"]),
      );
      expect(result.changeLevel).toBe("COSMETIC");
    });

    it("detects a param change that makes one method match another", () => {
      const result = compareFingerprints(
        rustFp("old", ["x: i32"], []),
        rustFp("new", ["x: i32"], ["x: i32"]),
      );
      expect(result.changeLevel).toBe("STRUCTURAL");
      expect(result.details).toEqual(["params changed: B.new"]);
    });

    it("pairs same-owner overloads in declaration order", () => {
      const overloads = (hash: string, second: string[]): FileFingerprint => ({
        ...rustFp(hash, [], []),
        functions: [
          { name: "add", owner: "Calc", params: ["a: int"], exported: true, lineCount: 3 },
          { name: "add", owner: "Calc", params: second, exported: true, lineCount: 3 },
        ],
      });
      expect(compareFingerprints(overloads("old", ["a: int", "b: int"]), overloads("new", ["a: int", "b: int"])).changeLevel)
        .toBe("COSMETIC");
      expect(compareFingerprints(overloads("old", ["a: int", "b: int"]), overloads("new", ["a: long", "b: int"])).details)
        .toEqual(["params changed: Calc.add"]);
    });
  });
});

describe("analyzeChanges", () => {
  const mockRegistry = {
    analyzeFile: vi.fn(),
  } as any;

  const existingStore: FingerprintStore = {
    version: "1.0.0",
    gitCommitHash: "abc123",
    generatedAt: "2026-01-01T00:00:00.000Z",
    files: {
      "src/index.ts": {
        filePath: "src/index.ts",
        contentHash: "hash_a",
        functions: [{ name: "main", params: [], exported: true, lineCount: 20 }],
        classes: [],
        imports: [],
        exports: ["main"],
        totalLines: 30,
        hasStructuralAnalysis: true,
      },
      "src/utils.ts": {
        filePath: "src/utils.ts",
        contentHash: "hash_b",
        functions: [],
        classes: [],
        imports: [],
        exports: [],
        totalLines: 10,
        hasStructuralAnalysis: true,
      },
    },
  };

  it("classifies new files as STRUCTURAL", () => {
    mockedExistsSync.mockReturnValue(true);
    mockedReadFileSync.mockReturnValue("new content");
    mockRegistry.analyzeFile.mockReturnValue({
      functions: [],
      classes: [],
      imports: [],
      exports: [],
    });

    const result = analyzeChanges("/project", ["src/new-file.ts"], existingStore, mockRegistry);

    expect(result.newFiles).toContain("src/new-file.ts");
    expect(result.fileChanges[0].changeLevel).toBe("STRUCTURAL");
  });

  it("classifies changed files as STRUCTURAL when Tree-sitter analysis throws", () => {
    mockedExistsSync.mockReturnValue(true);
    mockedReadFileSync.mockReturnValue("export const value = 2;");
    mockRegistry.analyzeFile.mockImplementation(() => {
      throw new Error("Tree-sitter parse contains syntax errors");
    });

    const result = analyzeChanges(
      "/project",
      ["src/utils.ts"],
      existingStore,
      mockRegistry,
    );

    expect(result.structurallyChangedFiles).toContain("src/utils.ts");
    expect(result.cosmeticOnlyFiles).not.toContain("src/utils.ts");
    expect(result.fileChanges[0].details).toContain(
      "no structural analysis available — conservative classification",
    );
  });

  it("classifies deleted files as STRUCTURAL", () => {
    mockedExistsSync.mockReturnValue(false);

    const result = analyzeChanges("/project", ["src/utils.ts"], existingStore, mockRegistry);

    expect(result.deletedFiles).toContain("src/utils.ts");
    expect(result.fileChanges[0].changeLevel).toBe("STRUCTURAL");
  });

  it("classifies unchanged content as NONE", () => {
    mockedExistsSync.mockReturnValue(true);
    // Return content that produces the same hash
    const content = "test content";
    const hash = contentHash(content);

    const store: FingerprintStore = {
      ...existingStore,
      files: {
        "src/index.ts": {
          ...existingStore.files["src/index.ts"],
          contentHash: hash,
        },
      },
    };

    mockedReadFileSync.mockReturnValue(content);
    mockRegistry.analyzeFile.mockReturnValue({
      functions: [{ name: "main", lineRange: [1, 20], params: [] }],
      classes: [],
      imports: [],
      exports: [{ name: "main", lineNumber: 1 }],
    });

    const result = analyzeChanges("/project", ["src/index.ts"], store, mockRegistry);

    expect(result.unchangedFiles).toContain("src/index.ts");
  });

  it("ignores deleted files not in the store", () => {
    mockedExistsSync.mockReturnValue(false);

    const result = analyzeChanges("/project", ["src/unknown.ts"], existingStore, mockRegistry);

    expect(result.deletedFiles).toHaveLength(0);
    expect(result.fileChanges).toHaveLength(0);
  });
});
