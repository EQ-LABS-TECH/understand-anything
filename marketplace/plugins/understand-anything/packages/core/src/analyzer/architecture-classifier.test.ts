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
    const [result, untypedContext] = classifyArchitectureNodes([
      makeNode("unit-generic", "file", "tests/unit/unit-example.test.mjs"),
      makeNode("plain-test", "file", "tests/plain.test.mjs"),
    ], []);
    expect(result.architectureCategory).toBe("unknown");
    expect(result.testContext).toBe("unit");
    expect(untypedContext.architectureCategory).toBe("unknown");
    expect(untypedContext.testContext).toBe("other");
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

  it("marks ambiguous multi-container inheritance as unknown", () => {
    const nodes = [
      makeNode("infra-parent", "file", "infrastructure/platform.ts"),
      makeNode("domain-parent", "file", "domain/policies.ts"),
      makeNode("shared-child", "class", "src/shared.ts"),
    ];
    const result = classifyArchitectureNodes(nodes, [
      { source: "infra-parent", target: "shared-child", type: "contains" },
      { source: "domain-parent", target: "shared-child", type: "contains" },
    ]);
    expect(result[2].architectureCategory).toBe("unknown");
    expect(result[2].classificationReason).toContain("conflicting");
  });

  it("preserves explicit classifications as overrides", () => {
    const [result] = classifyArchitectureNodes([
      { ...makeNode("special", "function", "src/mixed.ts"), architectureCategory: "infra",
        classificationSource: "explicit", classificationReason: "Platform boundary" },
    ], []);
    expect(result.architectureCategory).toBe("infra");
    expect(result.classificationSource).toBe("explicit");
  });

  it("allows a justified explicit child override over container inheritance", () => {
    const nodes = [
      makeNode("infra-file", "file", "infrastructure/platform.ts"),
      { ...makeNode("domain-symbol", "function", "infrastructure/platform.ts"),
        architectureCategory: "domain", classificationSource: "explicit",
        classificationOverride: true, classificationReason: "Implements a domain policy" },
    ];
    const result = classifyArchitectureNodes(nodes, [
      { source: "infra-file", target: "domain-symbol", type: "contains" },
    ]);
    expect(result[0].architectureCategory).toBe("infra");
    expect(result[1].architectureCategory).toBe("domain");
    expect(result[1].classificationSource).toBe("explicit");
  });

  it("supports repository-specific rules without changing the shared taxonomy", () => {
    const [result] = classifyArchitectureNodes([
      makeNode("special-check", "file", "specs/platform-check.mjs"),
    ], [], {
      repositoryRules: [{
        id: "repo-platform-tests",
        category: "infra",
        pathPattern: "^specs/platform-check",
        reason: "Repository-specific platform validation convention",
        confidence: 0.97,
      }],
    });
    expect(result.architectureCategory).toBe("infra");
    expect(result.classificationSource).toBe("repository_rule");
    expect(result.classificationRuleId).toBe("repo-platform-tests");
  });

  it("allows an explicit repository rule to override container inheritance", () => {
    const nodes = [
      makeNode("infra-file", "file", "infrastructure/mixed.ts"),
      makeNode("domain-handler", "function", "infrastructure/mixed.ts"),
    ];
    const result = classifyArchitectureNodes(nodes, [
      { source: "infra-file", target: "domain-handler", type: "contains" },
    ], {
      repositoryRules: [{
        id: "domain-handler-override",
        category: "domain",
        type: "function",
        namePattern: "domain-handler",
        overrideContainer: true,
        reason: "This symbol implements an independent domain policy",
      }],
    });
    expect(result[1].architectureCategory).toBe("domain");
    expect(result[1].classificationSource).toBe("repository_rule");
  });

  it("re-evaluates persisted repository rules without overriding stronger semantic evidence", () => {
    const [result] = classifyArchitectureNodes([
      {
        ...makeNode("business-handler", "file", "src/handler.ts", "Implements a business rule and domain policy"),
        architectureCategory: "infra",
        classificationSource: "repository_rule",
        classificationConfidence: 0.97,
        classificationRuleId: "stale-infrastructure-rule",
        classificationOverride: true,
      },
    ], [], {
      repositoryRules: [{
        id: "broad-infrastructure-path",
        category: "infra",
        pathPattern: "^src/",
        reason: "Repository convention for infrastructure files",
      }],
    });
    expect(result.architectureCategory).toBe("domain");
    expect(result.classificationSource).toBe("semantic");
    expect(result.classificationRuleId).toBeUndefined();
    expect(result.classificationOverride).toBeUndefined();
  });

  it("does not let an override-container repository rule overrule semantic evidence", () => {
    const nodes = [
      makeNode("infra-file", "file", "infrastructure/business.ts"),
      makeNode("business-handler", "function", "infrastructure/business.ts", "Implements a business rule and domain policy"),
    ];
    const result = classifyArchitectureNodes(nodes, [
      { source: "infra-file", target: "business-handler", type: "contains" },
    ], {
      repositoryRules: [{
        id: "broad-domain-override",
        category: "infra",
        type: "function",
        namePattern: "business-handler",
        overrideContainer: true,
        reason: "Repository-specific override",
      }],
    });
    expect(result[1].architectureCategory).toBe("domain");
    expect(result[1].classificationSource).toBe("semantic");
    expect(result[1].classificationOverride).toBeUndefined();
  });

  it("prefers semantic responsibility over a conflicting repository path rule", () => {
    const [result] = classifyArchitectureNodes([
      makeNode("business-handler", "file", "src/handler.ts", "Implements a business rule and domain policy"),
    ], [], {
      repositoryRules: [{
        id: "broad-infrastructure-path",
        category: "infra",
        pathPattern: "^src/",
        reason: "Repository convention for infrastructure files",
      }],
    });
    expect(result.architectureCategory).toBe("domain");
    expect(result.classificationSource).toBe("semantic");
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
