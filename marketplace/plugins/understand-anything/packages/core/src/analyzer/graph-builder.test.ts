import { describe, it, expect, vi } from "vitest";
import { GraphBuilder } from "./graph-builder.js";
import type { StructuralAnalysis } from "../types.js";

describe("GraphBuilder", () => {
  it("should create file nodes from file list", () => {
    const builder = new GraphBuilder("test-project", "abc123");

    builder.addFile("src/index.ts", {
      summary: "Entry point",
      tags: ["entry"],
      complexity: "simple",
    });
    builder.addFile("src/utils.ts", {
      summary: "Utility functions",
      tags: ["utility"],
      complexity: "moderate",
    });

    const graph = builder.build();

    expect(graph.nodes).toHaveLength(2);
    expect(graph.nodes[0]).toMatchObject({
      id: "file:src/index.ts",
      type: "file",
      name: "index.ts",
      filePath: "src/index.ts",
      summary: "Entry point",
      tags: ["entry"],
      complexity: "simple",
    });
    expect(graph.nodes[1]).toMatchObject({
      id: "file:src/utils.ts",
      type: "file",
      name: "utils.ts",
      filePath: "src/utils.ts",
      summary: "Utility functions",
    });
  });

  it("assigns architecture categories during graph construction and inherits them", () => {
    const builder = new GraphBuilder("test-project", "abc123");
    builder.addFileWithAnalysis("infrastructure/platform-check.mjs", {
      functions: [{ name: "validatePlatform", lineRange: [1, 5], params: [] }],
      classes: [],
      imports: [],
      exports: [],
    }, {
      summary: "Platform validation",
      tags: [],
      complexity: "simple",
      fileSummary: "Infrastructure platform consistency check",
      summaries: { validatePlatform: "Validates platform consistency" },
    });
    builder.addFile("tests/unit/unit-platform-table.test.mjs", {
      summary: "Platform consistency validation",
      tags: ["test"],
      complexity: "simple",
    });

    const graph = builder.build();
    const platformFile = graph.nodes.find((node) => node.id === "file:infrastructure/platform-check.mjs");
    const platformFunction = graph.nodes.find((node) => node.name === "validatePlatform");
    const unitTest = graph.nodes.find((node) => node.name === "unit-platform-table.test.mjs");

    expect(platformFile?.architectureCategory).toBe("infra");
    expect(platformFunction?.architectureCategory).toBe("infra");
    expect(platformFunction?.classificationSource).toBe("inherited");
    expect(unitTest?.architectureCategory).toBe("infra");
    expect(unitTest?.testContext).toBe("unit");
  });

  it("should create function and class nodes from structural analysis", () => {
    const builder = new GraphBuilder("test-project", "abc123");
    const analysis: StructuralAnalysis = {
      functions: [
        { name: "processData", lineRange: [10, 25], params: ["input"], returnType: "string" },
        { name: "validate", lineRange: [30, 40], params: ["data"] },
      ],
      classes: [
        { name: "DataStore", lineRange: [50, 100], methods: ["get", "set"], properties: ["data"] },
      ],
      imports: [],
      exports: [],
    };

    builder.addFileWithAnalysis("src/service.ts", analysis, {
      summary: "Service module",
      tags: ["service"],
      complexity: "complex",
      fileSummary: "Handles data processing",
      summaries: {
        processData: "Processes raw input data",
        validate: "Validates data format",
        DataStore: "Manages stored data",
      },
    });

    const graph = builder.build();

    // 1 file + 2 functions + 1 class = 4 nodes
    expect(graph.nodes).toHaveLength(4);

    const fileNode = graph.nodes.find((n) => n.id === "file:src/service.ts");
    expect(fileNode).toBeDefined();
    expect(fileNode!.type).toBe("file");
    expect(fileNode!.summary).toBe("Handles data processing");

    const funcNode = graph.nodes.find((n) => n.id === "function:src/service.ts:processData");
    expect(funcNode).toBeDefined();
    expect(funcNode!.type).toBe("function");
    expect(funcNode!.name).toBe("processData");
    expect(funcNode!.lineRange).toEqual([10, 25]);
    expect(funcNode!.summary).toBe("Processes raw input data");

    const validateNode = graph.nodes.find((n) => n.id === "function:src/service.ts:validate");
    expect(validateNode).toBeDefined();
    expect(validateNode!.summary).toBe("Validates data format");

    const classNode = graph.nodes.find((n) => n.id === "class:src/service.ts:DataStore");
    expect(classNode).toBeDefined();
    expect(classNode!.type).toBe("class");
    expect(classNode!.name).toBe("DataStore");
    expect(classNode!.summary).toBe("Manages stored data");
  });

  it("should create contains edges between files and their functions/classes", () => {
    const builder = new GraphBuilder("test-project", "abc123");
    const analysis: StructuralAnalysis = {
      functions: [
        { name: "helper", lineRange: [5, 15], params: [] },
      ],
      classes: [
        { name: "Widget", lineRange: [20, 50], methods: [], properties: [] },
      ],
      imports: [],
      exports: [],
    };

    builder.addFileWithAnalysis("src/widget.ts", analysis, {
      summary: "Widget module",
      tags: [],
      complexity: "moderate",
      fileSummary: "Widget component",
      summaries: { helper: "Helper function", Widget: "Widget class" },
    });

    const graph = builder.build();

    const containsEdges = graph.edges.filter((e) => e.type === "contains");
    expect(containsEdges).toHaveLength(2);

    expect(containsEdges[0]).toMatchObject({
      source: "file:src/widget.ts",
      target: "function:src/widget.ts:helper",
      type: "contains",
      direction: "forward",
      weight: 1,
    });
    expect(containsEdges[1]).toMatchObject({
      source: "file:src/widget.ts",
      target: "class:src/widget.ts:Widget",
      type: "contains",
      direction: "forward",
      weight: 1,
    });
  });

  it("should preserve qualified identity for function nodes", () => {
    const builder = new GraphBuilder("test-project", "abc123");

    const analysis: StructuralAnalysis = {
      functions: [
        {
          name: "process",
          qualifiedName: "<module>.process",
          lineRange: [10, 20],
          params: [],
        },
      ],
      classes: [],
      imports: [],
      exports: [],
    };

    builder.addFileWithAnalysis("src/service.ts", analysis, {
      summary: "Service",
      tags: [],
      complexity: "simple",
      fileSummary: "Service module",
      summaries: {},
    });

    const graph = builder.build();
    const node = graph.nodes.find(
      (entry) => entry.id === "function:src/service.ts:<module>.process",
    );

    expect(node).toMatchObject({
      type: "function",
      name: "process",
      qualifiedName: "<module>.process",
    });
  });

  it("should preserve qualified identity for class nodes", () => {
    const builder = new GraphBuilder("test-project", "abc123");

    const analysis: StructuralAnalysis = {
      functions: [],
      classes: [
        {
          name: "Container",
          qualifiedName: "<module>.Container",
          lineRange: [10, 40],
          methods: [],
          properties: [],
        },
      ],
      imports: [],
      exports: [],
    };

    builder.addFileWithAnalysis("src/service.ts", analysis, {
      summary: "Service",
      tags: [],
      complexity: "simple",
      fileSummary: "Service module",
      summaries: {},
    });

    const graph = builder.build();
    const node = graph.nodes.find(
      (entry) => entry.id === "class:src/service.ts:<module>.Container",
    );

    expect(node).toMatchObject({
      type: "class",
      name: "Container",
      qualifiedName: "<module>.Container",
    });
  });

  it("should connect nested functions to their qualified parent", () => {
    const builder = new GraphBuilder("test-project", "abc123");

    const analysis: StructuralAnalysis = {
      functions: [
        {
          name: "outer",
          qualifiedName: "<module>.outer",
          lineRange: [1, 30],
          params: [],
        },
        {
          name: "inner",
          qualifiedName: "<module>.outer.inner",
          parentQualifiedName: "<module>.outer",
          lineRange: [5, 15],
          params: [],
        },
      ],
      classes: [],
      imports: [],
      exports: [],
    };

    builder.addFileWithAnalysis("src/service.ts", analysis, {
      summary: "Service",
      tags: [],
      complexity: "simple",
      fileSummary: "Service module",
      summaries: {},
    });

    const graph = builder.build();
    const edge = graph.edges.find(
      (entry) =>
        entry.type === "contains" &&
        entry.target === "function:src/service.ts:<module>.outer.inner",
    );

    expect(edge).toMatchObject({
      source: "function:src/service.ts:<module>.outer",
      target: "function:src/service.ts:<module>.outer.inner",
      type: "contains",
    });
  });

  it("should connect class methods to their qualified parent class", () => {
    const builder = new GraphBuilder("test-project", "abc123");

    const analysis: StructuralAnalysis = {
      functions: [
        {
          name: "run",
          qualifiedName: "<module>.Container.run",
          parentQualifiedName: "<module>.Container",
          lineRange: [15, 25],
          params: [],
        },
      ],
      classes: [
        {
          name: "Container",
          qualifiedName: "<module>.Container",
          lineRange: [10, 30],
          methods: ["run"],
          properties: [],
        },
      ],
      imports: [],
      exports: [],
    };

    builder.addFileWithAnalysis("src/service.ts", analysis, {
      summary: "Service",
      tags: [],
      complexity: "simple",
      fileSummary: "Service module",
      summaries: {},
    });

    const graph = builder.build();
    const edge = graph.edges.find(
      (entry) =>
        entry.type === "contains" &&
        entry.target === "function:src/service.ts:<module>.Container.run",
    );

    expect(edge).toMatchObject({
      source: "class:src/service.ts:<module>.Container",
      target: "function:src/service.ts:<module>.Container.run",
      type: "contains",
    });
  });
  it("should fall back to the file when a qualified parent is ambiguous", () => {
    const builder = new GraphBuilder("test-project", "abc123");

    const analysis: StructuralAnalysis = {
      functions: [
        {
          name: "Container",
          qualifiedName: "<module>.Container",
          lineRange: [1, 10],
          params: [],
        },
        {
          name: "child",
          qualifiedName: "<module>.Container.child",
          parentQualifiedName: "<module>.Container",
          lineRange: [20, 25],
          params: [],
        },
      ],
      classes: [
        {
          name: "Container",
          qualifiedName: "<module>.Container",
          lineRange: [12, 18],
          methods: [],
          properties: [],
        },
      ],
      imports: [],
      exports: [],
    };

    builder.addFileWithAnalysis("src/service.py", analysis, {
      summary: "Service",
      tags: [],
      complexity: "simple",
      fileSummary: "Service module",
      summaries: {},
    });

    const graph = builder.build();
    const childEdge = graph.edges.find(
      (edge) =>
        edge.type === "contains" &&
        edge.target === "function:src/service.py:<module>.Container.child",
    );

    expect(childEdge).toMatchObject({
      source: "file:src/service.py",
      target: "function:src/service.py:<module>.Container.child",
      type: "contains",
    });

    expect(
      graph.edges.some(
        (edge) =>
          edge.type === "contains" &&
          edge.target === "function:src/service.py:<module>.Container.child" &&
          edge.source !== "file:src/service.py",
      ),
    ).toBe(false);
  });
  it("connects methods to a unique owner class and falls back when the owner is ambiguous", () => {
    const builder = new GraphBuilder("test-project", "abc123");
    builder.addFileWithAnalysis("src/service.cpp", {
      functions: [
        { name: "start", owner: "Server", lineRange: [5, 8], params: [] },
        { name: "reset", owner: "Shared", lineRange: [20, 22], params: [] },
      ],
      classes: [
        { name: "Server", lineRange: [1, 10], methods: ["start"], properties: [] },
        { name: "Shared", lineRange: [12, 18], methods: [], properties: [] },
        { name: "Shared", lineRange: [24, 30], methods: [], properties: [] },
      ],
      imports: [],
      exports: [],
    }, {
      summary: "Service",
      tags: [],
      complexity: "simple",
      fileSummary: "Service file",
      summaries: {},
    });

    const graph = builder.build();
    const start = graph.edges.find((edge) => edge.target === "function:src/service.cpp:start");
    const reset = graph.edges.find((edge) => edge.target === "function:src/service.cpp:reset");

    expect(start?.source).toBe("class:src/service.cpp:Server");
    expect(reset?.source).toBe("file:src/service.cpp");
  });

  it("should create import edges between files", () => {
    const builder = new GraphBuilder("test-project", "abc123");

    builder.addFile("src/index.ts", {
      summary: "Entry",
      tags: [],
      complexity: "simple",
    });
    builder.addFile("src/utils.ts", {
      summary: "Utils",
      tags: [],
      complexity: "simple",
    });

    builder.addImportEdge("src/index.ts", "src/utils.ts");

    const graph = builder.build();
    const importEdges = graph.edges.filter((e) => e.type === "imports");
    expect(importEdges).toHaveLength(1);
    expect(importEdges[0]).toMatchObject({
      source: "file:src/index.ts",
      target: "file:src/utils.ts",
      type: "imports",
      direction: "forward",
    });
  });

  it("should create call edges between functions", () => {
    const builder = new GraphBuilder("test-project", "abc123");

    builder.addCallEdge("src/index.ts", "main", "src/utils.ts", "helper");

    const graph = builder.build();
    const callEdges = graph.edges.filter((e) => e.type === "calls");
    expect(callEdges).toHaveLength(1);
    expect(callEdges[0]).toMatchObject({
      source: "function:src/index.ts:main",
      target: "function:src/utils.ts:helper",
      type: "calls",
      direction: "forward",
    });
  });

  it("should set project metadata correctly", () => {
    const builder = new GraphBuilder("my-awesome-project", "deadbeef");

    builder.addFile("src/app.ts", {
      summary: "App",
      tags: [],
      complexity: "simple",
    });
    builder.addFile("src/script.py", {
      summary: "Script",
      tags: [],
      complexity: "simple",
    });

    const graph = builder.build();

    expect(graph.version).toBe("1.0.0");
    expect(graph.project.name).toBe("my-awesome-project");
    expect(graph.project.gitCommitHash).toBe("deadbeef");
    expect(graph.project.languages).toEqual(["python", "typescript"]);
    expect(graph.project.analyzedAt).toBeTruthy();
    expect(graph.layers).toEqual([]);
    expect(graph.tour).toEqual([]);
  });

  it("should detect languages from file extensions", () => {
    const builder = new GraphBuilder("polyglot", "hash123");

    builder.addFile("main.go", { summary: "", tags: [], complexity: "simple" });
    builder.addFile("lib.rs", { summary: "", tags: [], complexity: "simple" });
    builder.addFile("app.js", { summary: "", tags: [], complexity: "simple" });

    const graph = builder.build();
    expect(graph.project.languages).toEqual(["go", "javascript", "rust"]);
  });

  describe("Non-code file support", () => {
    it("adds non-code file nodes with correct types and nodeType-prefixed ID", () => {
      const builder = new GraphBuilder("test", "abc123");
      builder.addNonCodeFile("README.md", {
        nodeType: "document",
        summary: "Project documentation",
        tags: ["documentation"],
        complexity: "simple",
      });
      const graph = builder.build();
      expect(graph.nodes).toHaveLength(1);
      expect(graph.nodes[0].type).toBe("document");
      expect(graph.nodes[0].id).toBe("document:README.md");
    });

    it("adds non-code child nodes (definitions)", () => {
      const builder = new GraphBuilder("test", "abc123");
      builder.addNonCodeFileWithAnalysis("schema.sql", {
        nodeType: "file",
        summary: "Database schema",
        tags: ["database"],
        complexity: "moderate",
        definitions: [
          { name: "users", kind: "table", lineRange: [1, 20] as [number, number], fields: ["id", "name", "email"] },
        ],
      });
      const graph = builder.build();
      // File node + table child node
      expect(graph.nodes).toHaveLength(2);
      expect(graph.nodes[1].type).toBe("table");
      expect(graph.nodes[1].name).toBe("users");
      // Contains edge
      expect(graph.edges.some(e => e.type === "contains" && e.target.includes("users"))).toBe(true);
    });

    it("adds service child nodes", () => {
      const builder = new GraphBuilder("test", "abc123");
      builder.addNonCodeFileWithAnalysis("docker-compose.yml", {
        nodeType: "config",
        summary: "Docker compose config",
        tags: ["infra"],
        complexity: "moderate",
        services: [
          { name: "web", image: "node:22", ports: [3000] },
          { name: "db", image: "postgres:15", ports: [5432] },
        ],
      });
      const graph = builder.build();
      // File node + 2 service child nodes
      expect(graph.nodes).toHaveLength(3);
      expect(graph.nodes[1].type).toBe("service");
      expect(graph.nodes[1].name).toBe("web");
      expect(graph.nodes[2].type).toBe("service");
      expect(graph.nodes[2].name).toBe("db");
    });

    it("adds endpoint child nodes", () => {
      const builder = new GraphBuilder("test", "abc123");
      builder.addNonCodeFileWithAnalysis("schema.graphql", {
        nodeType: "schema",
        summary: "GraphQL schema",
        tags: ["api"],
        complexity: "moderate",
        endpoints: [
          { method: "Query", path: "users", lineRange: [5, 5] as [number, number] },
        ],
      });
      const graph = builder.build();
      expect(graph.nodes).toHaveLength(2);
      expect(graph.nodes[1].type).toBe("endpoint");
    });

    it("adds resource child nodes", () => {
      const builder = new GraphBuilder("test", "abc123");
      builder.addNonCodeFileWithAnalysis("main.tf", {
        nodeType: "resource",
        summary: "Terraform config",
        tags: ["infra"],
        complexity: "moderate",
        resources: [
          { name: "aws_s3_bucket.main", kind: "aws_s3_bucket", lineRange: [1, 10] as [number, number] },
        ],
      });
      const graph = builder.build();
      expect(graph.nodes).toHaveLength(2);
      expect(graph.nodes[1].type).toBe("resource");
      expect(graph.nodes[1].name).toBe("aws_s3_bucket.main");
    });

    it("adds step child nodes", () => {
      const builder = new GraphBuilder("test", "abc123");
      builder.addNonCodeFileWithAnalysis("Makefile", {
        nodeType: "pipeline",
        summary: "Build targets",
        tags: ["build"],
        complexity: "simple",
        steps: [
          { name: "build", lineRange: [1, 3] as [number, number] },
          { name: "test", lineRange: [5, 7] as [number, number] },
        ],
      });
      const graph = builder.build();
      expect(graph.nodes).toHaveLength(3);
      expect(graph.nodes[1].type).toBe("pipeline");
      expect(graph.nodes[1].name).toBe("build");
    });

    it("detects non-code languages from EXTENSION_LANGUAGE map", () => {
      const builder = new GraphBuilder("test", "abc123");
      builder.addFile("config.yaml", { summary: "Config", tags: [], complexity: "simple" });
      const graph = builder.build();
      expect(graph.project.languages).toContain("yaml");
    });

    it("detects new non-code extensions", () => {
      const builder = new GraphBuilder("test", "abc123");
      builder.addFile("schema.graphql", { summary: "Schema", tags: [], complexity: "simple" });
      builder.addFile("main.tf", { summary: "Terraform", tags: [], complexity: "simple" });
      builder.addFile("types.proto", { summary: "Protobuf", tags: [], complexity: "simple" });
      const graph = builder.build();
      expect(graph.project.languages).toContain("graphql");
      expect(graph.project.languages).toContain("terraform");
      expect(graph.project.languages).toContain("protobuf");
    });

    it("mapKindToNodeType falls back to concept for unknown kinds and warns", () => {
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
      const builder = new GraphBuilder("test", "abc123");
      builder.addNonCodeFileWithAnalysis("schema.sql", {
        nodeType: "file",
        summary: "Schema",
        tags: [],
        complexity: "simple",
        definitions: [
          { name: "doStuff", kind: "procedure", lineRange: [1, 10] as [number, number], fields: [] },
        ],
      });
      const graph = builder.build();
      const childNode = graph.nodes.find(n => n.name === "doStuff");
      expect(childNode).toBeDefined();
      expect(childNode!.type).toBe("concept");
      expect(warnSpy).toHaveBeenCalledWith(
        expect.stringContaining('Unknown definition kind "procedure"'),
      );
      warnSpy.mockRestore();
    });

    it("skips duplicate node IDs in addNonCodeFileWithAnalysis and warns", () => {
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
      const builder = new GraphBuilder("test", "abc123");
      builder.addNonCodeFileWithAnalysis("schema.sql", {
        nodeType: "file",
        summary: "Schema",
        tags: [],
        complexity: "simple",
        definitions: [
          { name: "users", kind: "table", lineRange: [1, 10] as [number, number], fields: ["id"] },
          { name: "users", kind: "table", lineRange: [12, 20] as [number, number], fields: ["id", "name"] },
        ],
      });
      const graph = builder.build();
      // Only the file node + one table node (duplicate skipped)
      const tableNodes = graph.nodes.filter(n => n.name === "users");
      expect(tableNodes).toHaveLength(1);
      expect(warnSpy).toHaveBeenCalledWith(
        expect.stringContaining('Duplicate node ID "table:schema.sql:users"'),
      );
      warnSpy.mockRestore();
    });

    it("disambiguates homonymous declarations when qualified names are unavailable", () => {
      const builder = new GraphBuilder("test-project", "abc123");
      builder.addFileWithAnalysis("src/service.ts", {
        functions: [
          { name: "parse", owner: "UserController", lineRange: [1, 5], params: ["id"] },
          { name: "parse", owner: "OrderController", lineRange: [10, 15], params: ["id"] },
          { name: "parse", owner: "UserController", lineRange: [20, 25], params: ["payload"] },
        ],
        classes: [
          { name: "Repository", parentQualifiedName: "domain", lineRange: [30, 50], methods: [], properties: [] },
          { name: "Repository", parentQualifiedName: "infra", lineRange: [60, 80], methods: [], properties: [] },
        ],
        imports: [],
        exports: [],
      }, {
        summary: "Service module",
        tags: [],
        complexity: "simple",
        fileSummary: "Service declarations",
        summaries: {},
      });

      const graph = builder.build();
      const functions = graph.nodes.filter((node) => node.type === "function");
      const classes = graph.nodes.filter((node) => node.type === "class");
      expect(functions).toHaveLength(3);
      expect(classes).toHaveLength(2);
      expect(new Set(functions.map((node) => node.id)).size).toBe(3);
      expect(new Set(classes.map((node) => node.id)).size).toBe(2);
      expect(functions.map((node) => node.id)).toContain(
        "function:src/service.ts:UserController:parse:id:1-5",
      );
      expect(classes.map((node) => node.id)).toContain(
        "class:src/service.ts:domain:Repository:30-50",
      );
    });

    it("uses nodeType in fileId for contains edges", () => {
      const builder = new GraphBuilder("test", "abc123");
      builder.addNonCodeFileWithAnalysis("docker-compose.yml", {
        nodeType: "config",
        summary: "Docker compose config",
        tags: [],
        complexity: "simple",
        services: [
          { name: "web", ports: [3000] },
        ],
      });
      const graph = builder.build();
      const containsEdge = graph.edges.find(e => e.type === "contains");
      expect(containsEdge).toBeDefined();
      expect(containsEdge!.source).toBe("config:docker-compose.yml");
      expect(containsEdge!.target).toBe("service:docker-compose.yml:web");
    });
  });

  it("preserves distinct import and call edges when path components contain delimiters", () => {
    const builder = new GraphBuilder("test-project", "abc123");

    builder.addImportEdge("a|file:b", "c");
    builder.addImportEdge("a", "b|file:c");
    builder.addCallEdge("a", "b|function:c", "d", "e");
    builder.addCallEdge("a", "b", "c|function:d", "e");

    const graph = builder.build();
    expect(graph.edges.filter((edge) => edge.type === "imports")).toHaveLength(2);
    expect(graph.edges.filter((edge) => edge.type === "calls")).toHaveLength(2);
  });

  it("does not insert duplicate file roots through any root insertion API", () => {
    const builder = new GraphBuilder("test-project", "abc123");
    const fileMeta = { summary: "First", tags: [], complexity: "simple" as const };

    builder.addFile("src/repeated.ts", fileMeta);
    builder.addFile("src/repeated.ts", { ...fileMeta, summary: "Second" });

    builder.addFileWithAnalysis("src/analyzed.ts", {
      functions: [{ name: "first", lineRange: [1, 2], params: [] }],
      classes: [],
      imports: [],
      exports: [],
    }, {
      ...fileMeta,
      fileSummary: "First analysis",
      summaries: {},
    });
    builder.addFileWithAnalysis("src/analyzed.ts", {
      functions: [{ name: "second", lineRange: [3, 4], params: [] }],
      classes: [],
      imports: [],
      exports: [],
    }, {
      ...fileMeta,
      fileSummary: "Second analysis",
      summaries: {},
    });

    builder.addNonCodeFile("README.md", {
      nodeType: "document",
      ...fileMeta,
    });
    builder.addNonCodeFile("README.md", {
      nodeType: "document",
      ...fileMeta,
      summary: "Second document",
    });

    builder.addNonCodeFileWithAnalysis("schema.sql", {
      nodeType: "file",
      ...fileMeta,
      services: [{ name: "first-service", ports: [] }],
    });
    builder.addNonCodeFileWithAnalysis("schema.sql", {
      nodeType: "file",
      ...fileMeta,
      services: [{ name: "second-service", ports: [] }],
    });

    const graph = builder.build();
    const rootIds = graph.nodes
      .filter((node) => ["file:src/repeated.ts", "file:src/analyzed.ts", "document:README.md", "file:schema.sql"].includes(node.id))
      .map((node) => node.id);

    expect(rootIds).toHaveLength(4);
    expect(graph.nodes.filter((node) => node.id === "function:src/analyzed.ts:first")).toHaveLength(1);
    expect(graph.nodes.some((node) => node.id === "function:src/analyzed.ts:second")).toBe(false);
    expect(graph.nodes.some((node) => node.id === "service:schema.sql:first-service")).toBe(true);
    expect(graph.nodes.some((node) => node.id === "service:schema.sql:second-service")).toBe(false);
  });

});
