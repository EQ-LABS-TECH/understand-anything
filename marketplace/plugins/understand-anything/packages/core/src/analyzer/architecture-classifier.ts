import type { ArchitectureCategory, ClassificationSource, TestContext } from "../types.js";

const CATEGORIES = new Set<ArchitectureCategory>([
  "code", "config", "docs", "infra", "data", "domain", "knowledge", "unknown",
]);

const TEST_CONTEXT_PATTERNS: Array<[TestContext, RegExp]> = [
  ["unit", /(?:^|[/\\._-])unit(?:$|[/\\._-])/i],
  ["integration", /(?:^|[/\\._-])(?:int|integration)(?:$|[/\\._-])/i],
  ["e2e", /(?:^|[/\\._-])e2e(?:$|[/\\._-])/i],
];

function normalizePath(value: string): string {
  return value.replace(/\\/g, "/").toLowerCase();
}

function inferTestContext(node: Record<string, unknown>): TestContext | undefined {
  if (typeof node.testContext === "string"
    && ["unit", "integration", "e2e", "other", "unknown"].includes(node.testContext)) {
    return node.testContext as TestContext;
  }
  const identity = [node.filePath, node.name, node.id].filter(Boolean).join("/");
  const isTest = /(?:\.test\.|\.spec\.|(?:^|[/\\])tests?(?:[/\\]|$))/i.test(identity);
  if (!isTest) return undefined;
  for (const [context, pattern] of TEST_CONTEXT_PATTERNS) {
    if (pattern.test(identity)) return context;
  }
  return "other";
}

function inferFromEvidence(node: Record<string, unknown>): {
  category: ArchitectureCategory;
  reason: string;
  confidence: number;
} {
  const path = normalizePath(String(node.filePath ?? node.name ?? ""));
  const text = [
    node.name, node.summary, node.languageNotes,
    ...(Array.isArray(node.tags) ? node.tags : []),
  ].filter(Boolean).join(" ").toLowerCase();
  const identity = `${path} ${text}`;
  const testContext = inferTestContext(node);
  const isTest = testContext !== undefined;

  // A test's strategy and location never decide its architecture by themselves.
  // Classify it from the responsibility it validates; otherwise retain unknown.
  if (isTest) {
    if (/documentation|user guide|markdown rendering|docs validation|(?:^|\/)docs?(?:\/|$)/.test(identity)) {
      return { category: "docs", reason: "Test validates documentation behavior", confidence: 0.76 };
    }
    if (/deploy|provision|platform|infrastructure|workflow|runner|pipeline|release|environment|cluster|container|ci\/cd/.test(identity)) {
      return { category: "infra", reason: "Test validates infrastructure or delivery behavior", confidence: 0.78 };
    }
    if (/config|settings|environment variable|feature flag|configuration/.test(identity)) {
      return { category: "config", reason: "Test validates configuration behavior", confidence: 0.76 };
    }
    if (/database|migration|query|schema|table|repository|persistence|storage|dataset/.test(identity)) {
      return { category: "data", reason: "Test validates data or persistence behavior", confidence: 0.78 };
    }
    if (/domain|business|policy|checkout|payment|order|customer|pricing|rule/.test(identity)) {
      return { category: "domain", reason: "Test validates business-domain behavior", confidence: 0.76 };
    }
    if (/parser|compiler|lexer|formatter|algorithm|utility|helper|runtime|library/.test(identity)) {
      return { category: "code", reason: "Test validates implementation-level behavior", confidence: 0.72 };
    }
    return { category: "unknown", reason: "Test context is known or suspected, but its architectural responsibility is unclear", confidence: 0.2 };
  }

  if (/^(?:docs?|documentation|adr|rfcs?|guides?)\//.test(path)
    || /\.(?:md|mdx|rst|adoc)$/i.test(path)
    || /documentation|user guide|architecture decision record/.test(text)) {
    return { category: "docs", reason: "Documentation path, format, or purpose", confidence: 0.96 };
  }
  if (/(^|\/)(?:\.github\/workflows|\.circleci|\.buildkite|terraform|infrastructure|infra|deploy(?:ment)?|k8s|kubernetes|helm|ansible|iac)(\/|$)/.test(path)
    || /(?:ci\/cd|deployment pipeline|infrastructure provisioning|container orchestration|observability|platform operations)/.test(identity)) {
    return { category: "infra", reason: "Operational infrastructure or delivery responsibility", confidence: 0.92 };
  }
  if (/(^|\/)(?:config|configs|configuration|settings)(\/|$)/.test(path)
    || /(?:^|\/)(?:dockerfile|makefile|package\.json|tsconfig(?:\.[^/]+)?\.json|jsconfig\.json|\.env(?:\.|$)|[^/]+\.(?:ya?ml|toml|ini|conf|properties|jsonc))$/.test(path)
    || /configuration for|runtime settings|environment configuration/.test(text)) {
    return { category: "config", reason: "Configuration artifact or responsibility", confidence: 0.9 };
  }
  if (/(^|\/)(?:migrations?|database|db|datasets?|warehouse|storage|persistence)(\/|$)/.test(path)
    || /\.(?:sql|prisma|avsc|proto|graphqls?)$/i.test(path)
    || /database migration|table schema|data model|data pipeline|data transformation/.test(text)) {
    return { category: "data", reason: "Data structure, persistence, or transformation responsibility", confidence: 0.9 };
  }
  if (/(^|\/)(?:domain|domains|business|use-cases?|usecases|policies|workflows)(\/|$)/.test(path)
    || /business rule|domain policy|business process|use case|domain model/.test(text)) {
    return { category: "domain", reason: "Business-domain behavior or policy", confidence: 0.88 };
  }
  if (/(^|\/)(?:knowledge|wiki|notes|research|references)(\/|$)/.test(path)
    || ["article", "entity", "topic", "claim", "source"].includes(String(node.type))
    || node.knowledgeMeta !== undefined) {
    return { category: "knowledge", reason: "Semantic knowledge representation", confidence: 0.94 };
  }

  const type = String(node.type ?? "");
  if (type === "config") return { category: "config", reason: "Configuration node type", confidence: 0.82 };
  if (type === "document") return { category: "docs", reason: "Document node type", confidence: 0.82 };
  if (["table", "schema"].includes(type)) return { category: "data", reason: "Data structure node type", confidence: 0.82 };
  if (["domain", "flow", "step"].includes(type)) return { category: "domain", reason: "Domain model node type", confidence: 0.82 };
  if (["article", "entity", "topic", "claim", "source"].includes(type)) {
    return { category: "knowledge", reason: "Knowledge model node type", confidence: 0.9 };
  }
  if (["service", "resource", "pipeline"].includes(type)
    && /infra|deploy|platform|runtime|provision|cluster|container|orchestrat/.test(identity)) {
    return { category: "infra", reason: "Infrastructure resource or service", confidence: 0.76 };
  }

  if (/\.(?:[cm]?[jt]sx?|py|java|kt|kts|go|rs|cs|fs|rb|php|swift|scala|sh|bash)$/i.test(path)
    || ["function", "class", "module"].includes(type)) {
    return { category: "code", reason: "Executable source or implementation artifact", confidence: 0.88 };
  }

  return { category: "unknown", reason: "Insufficient architectural evidence", confidence: 0 };
}

export interface ArchitectureClassificationRule {
  id: string;
  category: Exclude<ArchitectureCategory, "unknown">;
  pathPattern?: string;
  namePattern?: string;
  summaryPattern?: string;
  type?: string;
  testContext?: TestContext;
  /** Allows a repository rule to override container inheritance when explicitly justified. */
  overrideContainer?: boolean;
  reason: string;
  confidence?: number;
}

function matchesRepositoryRule(
  rule: ArchitectureClassificationRule,
  node: Record<string, unknown>,
): boolean {
  if (rule.type && rule.type !== node.type) return false;
  if (rule.testContext && rule.testContext !== inferTestContext(node)) return false;
  const checks: Array<[string | undefined, string]> = [
    [rule.pathPattern, String(node.filePath ?? "")],
    [rule.namePattern, String(node.name ?? "")],
    [rule.summaryPattern, String(node.summary ?? "")],
  ];
  const activeChecks = checks.filter(([pattern]) => pattern !== undefined);
  if (activeChecks.length === 0 && !rule.type && !rule.testContext) return false;
  return activeChecks.every(([pattern, value]) => {
    try {
      return new RegExp(pattern!, "i").test(value);
    } catch {
      return false;
    }
  });
}

function applyRepositoryRule(
  node: Record<string, unknown>,
  rule: ArchitectureClassificationRule,
): Record<string, unknown> {
  return {
    ...node,
    architectureCategory: rule.category,
    classificationSource: "repository_rule" satisfies ClassificationSource,
    classificationConfidence: typeof rule.confidence === "number" && Number.isFinite(rule.confidence)
      ? Math.max(0, Math.min(1, rule.confidence)) : 0.95,
    classificationReason: rule.reason,
    classificationRuleId: rule.id,
    ...(inferTestContext(node) ? { testContext: inferTestContext(node) } : {}),
  };
}

export interface ArchitectureClassificationOptions {
  /** Explicit per-node classifications are trusted only when they use a supported value. */
  preserveExplicit?: boolean;
  /** Repository-specific rules extend evidence recognition without changing the shared taxonomy. */
  repositoryRules?: ArchitectureClassificationRule[];
}

/**
 * Assigns portable architectural metadata. Classification is responsibility-based;
 * test naming conventions only identify test context and never determine category.
 */
export function classifyArchitectureNodes<T extends object>(
  nodes: T[],
  edges: Array<{ source: string; target: string; type: string }>,
  options: ArchitectureClassificationOptions = {},
): Array<T & {
  architectureCategory: ArchitectureCategory;
  classificationSource: ClassificationSource;
  classificationConfidence: number;
  classificationReason: string;
  classificationRuleId?: string;
  classificationOverride?: boolean;
  testContext?: TestContext;
  inheritedFromNodeId?: string;
}> {
  const preserveExplicit = options.preserveExplicit ?? true;
  const repositoryRules = options.repositoryRules ?? [];
  // GraphNode is a closed interface; use a local record view for metadata-driven
  // classification without requiring an index signature on every graph node.
  const records = nodes.map((node) => node as T & Record<string, unknown>);
  const byId = new Map(records.map((node) => [String(node.id), node]));
  const parentsByChild = new Map<string, string[]>();
  for (const edge of edges) {
    if (edge.type === "contains" && byId.has(edge.source) && byId.has(edge.target)) {
      const parents = parentsByChild.get(edge.target) ?? [];
      parents.push(edge.source);
      parentsByChild.set(edge.target, parents);
    }
  }

  const classified = new Map<string, Record<string, unknown>>();
  const classify = (
    node: T & Record<string, unknown>,
    visiting = new Set<string>(),
  ): Record<string, unknown> => {
    const id = String(node.id);
    const cached = classified.get(id);
    if (cached) return cached;
    if (visiting.has(id)) {
      const fallback = { ...node, architectureCategory: "unknown", classificationSource: "unknown",
        classificationConfidence: 0, classificationReason: "Containment cycle prevents safe inheritance" };
      classified.set(id, fallback);
      return fallback;
    }
    const nextVisiting = new Set(visiting).add(id);
    const explicit = node.architectureCategory;
    const explicitSource = node.classificationSource;
    // Repository-rule output is derived metadata, not an explicit user override.
    // Re-evaluate it on every pass so newer semantic evidence can take precedence.
    if (explicitSource === "repository_rule") {
      node = { ...node, classificationRuleId: undefined, classificationOverride: undefined };
    }
    const isAuthoritativeExplicit = explicitSource !== "repository_rule"
      && (node.classificationOverride === true
        || explicitSource === undefined
        || explicitSource === "explicit");
    if (preserveExplicit && isAuthoritativeExplicit
      && typeof explicit === "string" && CATEGORIES.has(explicit as ArchitectureCategory)
      && (explicit !== "unknown" || explicitSource === "explicit"
        || node.classificationOverride === true)) {
      const result = {
        ...node,
        architectureCategory: explicit,
        classificationSource: node.classificationOverride === true ? "explicit" : (explicitSource ?? "explicit"),
        classificationConfidence: typeof node.classificationConfidence === "number"
          && Number.isFinite(node.classificationConfidence)
          ? Math.max(0, Math.min(1, node.classificationConfidence)) : 1,
        classificationReason: typeof node.classificationReason === "string"
          ? node.classificationReason : "Explicit classification supplied by graph producer",
        ...(inferTestContext(node) ? { testContext: inferTestContext(node) } : {}),
      };
      classified.set(id, result);
      return result;
    }

    const inferred = inferFromEvidence(node);
    // A symbol shares its file path with its containing artifact. Do not treat
    // that path as proof of the symbol's own responsibility: use its semantic
    // name, summary, and tags first, then inherit from its containing node.
    const isSymbol = ["function", "class"].includes(String(node.type));
    const semanticInference = isSymbol
      ? inferFromEvidence({ ...node, filePath: "" })
      : inferred;
    // File extensions and generic symbol types are weak fallback signals, not
    // semantic proof of architectural responsibility.
    const hasSemanticEvidence = semanticInference.category !== "unknown"
      && semanticInference.reason !== "Executable source or implementation artifact";

    const overrideRule = repositoryRules.find(
      (rule) => rule.overrideContainer && matchesRepositoryRule(rule, node),
    );
    if (overrideRule && !hasSemanticEvidence) {
      const result = applyRepositoryRule(node, overrideRule);
      classified.set(id, result);
      return result;
    }

    if (hasSemanticEvidence) {
      const result = {
        ...node,
        classificationRuleId: undefined,
        classificationOverride: undefined,
        architectureCategory: semanticInference.category,
        classificationSource: "semantic" satisfies ClassificationSource,
        classificationConfidence: semanticInference.confidence,
        classificationReason: semanticInference.reason,
        ...(inferTestContext(node) ? { testContext: inferTestContext(node) } : {}),
      };
      classified.set(id, result);
      return result;
    }

    const parentIds = parentsByChild.get(id) ?? [];
    if (parentIds.length > 0) {
      const parentResults = parentIds
        .map((parentId) => byId.get(parentId))
        .filter((parent): parent is T & Record<string, unknown> => parent !== undefined)
        .map((parent) => ({ parentId: String(parent.id), result: classify(parent, nextVisiting) }));
      const inheritedCategories = new Set(
        parentResults
          .map(({ result }) => result.architectureCategory as ArchitectureCategory)
          .filter((category) => category !== "unknown"),
      );
      if (inheritedCategories.size > 1) {
        const result = {
          ...node,
          architectureCategory: "unknown",
          classificationSource: "unknown" satisfies ClassificationSource,
          classificationConfidence: 0,
          classificationReason: "Containing nodes have conflicting architectural classifications",
          ...(inferTestContext(node) ? { testContext: inferTestContext(node) } : {}),
        };
        classified.set(id, result);
        return result;
      }
      const inheritedCategory = [...inheritedCategories][0];
      const inheritedFrom = parentResults.find(
        ({ result }) => result.architectureCategory === inheritedCategory,
      );
      if (inheritedCategory && inheritedFrom) {
        const result = {
          ...node,
          architectureCategory: inheritedCategory,
          classificationSource: "inherited" satisfies ClassificationSource,
          classificationConfidence: Math.min(0.9, Number(inheritedFrom.result.classificationConfidence ?? 0.8)),
          classificationReason: `Inherited from containing node ${inheritedFrom.parentId}`,
          inheritedFromNodeId: inheritedFrom.parentId,
          ...(inferTestContext(node) ? { testContext: inferTestContext(node) } : {}),
        };
        classified.set(id, result);
        return result;
      }
    }

    // Repository conventions are fallback evidence; they cannot override a
    // category already established by the node's semantic responsibility.
    const repositoryRule = repositoryRules.find((rule) => matchesRepositoryRule(rule, node));
    if (repositoryRule) {
      const result = applyRepositoryRule(node, repositoryRule);
      classified.set(id, result);
      return result;
    }

    const result = {
      ...node,
      architectureCategory: inferred.category,
      classificationSource: inferred.category === "unknown" ? "unknown" : "semantic",
      classificationConfidence: inferred.confidence,
      classificationReason: inferred.reason,
      ...(inferTestContext(node) ? { testContext: inferTestContext(node) } : {}),
    };
    classified.set(id, result);
    return result;
  };

  return records.map((node) => classify(node) as T & {
    architectureCategory: ArchitectureCategory;
    classificationSource: ClassificationSource;
    classificationConfidence: number;
    classificationReason: string;
    classificationRuleId?: string;
    classificationOverride?: boolean;
    testContext?: TestContext;
    inheritedFromNodeId?: string;
  });
}
