import { describe, expect, it } from "vitest";
import { classifyArchitectureNodes } from "./architecture-classifier.js";

const makeNode = (id: string, type: string, filePath: string, summary = "") =>
  ({ id, type, name: id, filePath, summary, tags: [] });

describe("portable architectural classification", () => {
  it("classifies test prefixes as context, not as architectural categories", () => {
    const nodes = [
      makeNode("unit-platform", "file", "tests/unit/unit-platform-table.test.mjs", "platform consistency validation"),
      makeNode("int-db", "file", "tests/int/int-database-migration.test.mjs", "database migration validation"),
      makeNode("e2e-checkout", "file", "tests/e2e/e2e-checkout.test.mjs", "checkout business flow"),
    ];
    const result = classifyArchitectureNodes(nodes, []);
    expect(result.map((node) => node.testContext)).toEqual(["unit", "integration", "e2e"]);
    expect(result.map((node) => node.architectureCategory)).toEqual(["infra", "data", "domain"]);
  });

  it("does not infer a category from a generic test prefix alone", () => {
    const [result] = classifyArchitectureNodes([
      makeNode("unit-generic", "file", "tests/unit/unit-example.test.mjs"),
    ], []);
    expect(result.architectureCategory).toBe("unknown");
  });

  it("inherits category through contains edges for functions and classes", () => {
    const nodes = [
      makeNode("file", "file", "infrastructure/platform-check.mjs"),
      makeNode("class", "class", "infrastructure/platform-check.mjs"),
      makeNode("function", "function", "infrastructure/platform-check.mjs"),
    ];
    const result = classifyArchitectureNodes(nodes, [
      { source: "file", target: "class", type: "contains" },
      { source: "class", target: "function", type: "contains" },
    ]);
    expect(result.map((node) => node.architectureCategory)).toEqual(["infra", "infra", "infra"]);
    expect(result[2].classificationSource).toBe("inherited");
    expect(result[2].inheritedFromNodeId).toBe("class");
  });

  it("preserves explicit classifications as overrides", () => {
    const [result] = classifyArchitectureNodes([
      { ...makeNode("special", "function", "src/mixed.ts"), architectureCategory: "infra",
        classificationSource: "explicit", classificationReason: "Platform boundary" },
    ], []);
    expect(result.architectureCategory).toBe("infra");
    expect(result.classificationSource).toBe("explicit");
  });

  it("classifies semantic nodes without containers or leaves them unknown", () => {
    const [entity, unknown] = classifyArchitectureNodes([
      makeNode("entity", "entity", ""),
      makeNode("mystery", "concept", ""),
    ], []);
    expect(entity.architectureCategory).toBe("knowledge");
    expect(unknown.architectureCategory).toBe("unknown");
  });
});
