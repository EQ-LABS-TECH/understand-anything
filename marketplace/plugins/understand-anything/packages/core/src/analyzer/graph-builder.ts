import type {
  KnowledgeGraph,
  GraphNode,
  GraphEdge,
  StructuralAnalysis,
  DefinitionInfo,
  ServiceInfo,
  EndpointInfo,
  StepInfo,
  ResourceInfo,
  SectionInfo,
} from "../types.js";
import { LanguageRegistry } from "../languages/language-registry.js";
import { classifyArchitectureNodes } from "./architecture-classifier.js";

interface FileMeta {
  summary: string;
  tags: string[];
  complexity: "simple" | "moderate" | "complex";
}

interface FileAnalysisMeta extends FileMeta {
  summaries: Record<string, string>; // function/class name -> summary
  fileSummary: string;
}

interface NonCodeFileMeta extends FileMeta {
  nodeType: GraphNode["type"];
}

interface NonCodeFileAnalysisMeta extends NonCodeFileMeta {
  definitions?: DefinitionInfo[];
  services?: ServiceInfo[];
  endpoints?: EndpointInfo[];
  steps?: StepInfo[];
  resources?: ResourceInfo[];
  sections?: SectionInfo[];
}

const KIND_TO_NODE_TYPE: Record<string, GraphNode["type"]> = {
  table: "table",
  view: "table",
  index: "table",
  message: "schema",
  type: "schema",
  enum: "schema",
  resource: "resource",
  module: "resource",
  service: "service",
  deployment: "service",
  job: "pipeline",
  stage: "pipeline",
  target: "pipeline",
  route: "endpoint",
  query: "endpoint",
  mutation: "endpoint",
  variable: "config",
  output: "config",
};

export class GraphBuilder {
  private readonly nodes: GraphNode[] = [];
  private readonly edges: GraphEdge[] = [];
  private readonly languages = new Set<string>();
  private readonly nodeIds = new Set<string>();
  private readonly edgeKeys = new Set<string>();
  private readonly projectName: string;
  private readonly gitHash: string;
  private readonly languageRegistry: LanguageRegistry;

  constructor(projectName: string, gitHash: string, languageRegistry?: LanguageRegistry) {
    this.projectName = projectName;
    this.gitHash = gitHash;
    this.languageRegistry = languageRegistry ?? LanguageRegistry.createDefault();
  }

  private detectLanguage(filePath: string): string {
    return this.languageRegistry.getForFile(filePath)?.id ?? "unknown";
  }

  private static basename(filePath: string): string {
    return filePath.split("/").pop() ?? filePath;
  }

  addFile(filePath: string, meta: FileMeta): void {
    const lang = this.detectLanguage(filePath);
    if (lang !== "unknown") {
      this.languages.add(lang);
    }

    const name = GraphBuilder.basename(filePath);

    const id = `file:${filePath}`;
    if (this.nodeIds.has(id)) return;
    this.nodeIds.add(id);
    this.nodes.push({
      id,
      type: "file",
      name,
      filePath,
      summary: meta.summary,
      tags: meta.tags,
      complexity: meta.complexity,
    });
  }

  addFileWithAnalysis(
    filePath: string,
    analysis: StructuralAnalysis,
    meta: FileAnalysisMeta,
  ): void {
    const lang = this.detectLanguage(filePath);
    if (lang !== "unknown") {
      this.languages.add(lang);
    }

    const fileName = GraphBuilder.basename(filePath);
    const fileId = `file:${filePath}`;
    if (this.nodeIds.has(fileId)) return;

    // Create the file node
    this.nodeIds.add(fileId);
    this.nodes.push({
      id: fileId,
      type: "file",
      name: fileName,
      filePath,
      summary: meta.fileSummary,
      tags: meta.tags,
      complexity: meta.complexity,
    });

    // Index qualified identities before creating nodes so parent declarations
    // can appear before or after their children in the source.
    const declarationIds = new Map<string, string[]>();

    const registerDeclaration = (qualifiedName: string, id: string): void => {
      const ids = declarationIds.get(qualifiedName) ?? [];
      ids.push(id);
      declarationIds.set(qualifiedName, ids);
    };

    for (const cls of analysis.classes) {
      if (cls.qualifiedName) {
        registerDeclaration(
          cls.qualifiedName,
          `class:${filePath}:${cls.qualifiedName}`,
        );
      }
    }

    for (const fn of analysis.functions) {
      if (fn.qualifiedName) {
        registerDeclaration(
          fn.qualifiedName,
          `function:${filePath}:${fn.qualifiedName}`,
        );
      }
    }

    const getUniqueParentId = (
      qualifiedName: string | undefined,
    ): string | undefined => {
      if (!qualifiedName) return undefined;
      const candidates = declarationIds.get(qualifiedName);
      return candidates?.length === 1 ? candidates[0] : undefined;
    };

    // Preserve the historical compact ID for unique names. When a file has
    // homonymous declarations, include their lexical owner/signature/range so
    // one declaration cannot silently replace another in nodeIds.
    const fallbackFunctionCounts = new Map<string, number>();
    for (const fn of analysis.functions) {
      const baseName = fn.qualifiedName ?? fn.name;
      fallbackFunctionCounts.set(baseName, (fallbackFunctionCounts.get(baseName) ?? 0) + 1);
    }
    const fallbackFunctionIds = new WeakMap<object, string>();
    const fallbackFunctionOccurrences = new Map<string, number>();
    for (const fn of analysis.functions) {
      if (fn.qualifiedName || (fallbackFunctionCounts.get(fn.name) ?? 0) < 2) continue;
      const identity = [
        fn.owner ?? "file",
        fn.name,
        fn.params.join(","),
        `${fn.lineRange[0]}-${fn.lineRange[1]}`,
      ].join(":");
      const occurrence = (fallbackFunctionOccurrences.get(identity) ?? 0) + 1;
      fallbackFunctionOccurrences.set(identity, occurrence);
      fallbackFunctionIds.set(
        fn,
        `function:${filePath}:${identity}${occurrence > 1 ? `:${occurrence}` : ""}`,
      );
    }

    const fallbackClassCounts = new Map<string, number>();
    for (const cls of analysis.classes) {
      const baseName = cls.qualifiedName ?? cls.name;
      fallbackClassCounts.set(baseName, (fallbackClassCounts.get(baseName) ?? 0) + 1);
    }
    const fallbackClassIds = new WeakMap<object, string>();
    const fallbackClassOccurrences = new Map<string, number>();
    for (const cls of analysis.classes) {
      if (cls.qualifiedName || (fallbackClassCounts.get(cls.name) ?? 0) < 2) continue;
      const identity = [
        cls.parentQualifiedName ?? "file",
        cls.name,
        `${cls.lineRange[0]}-${cls.lineRange[1]}`,
      ].join(":");
      const occurrence = (fallbackClassOccurrences.get(identity) ?? 0) + 1;
      fallbackClassOccurrences.set(identity, occurrence);
      fallbackClassIds.set(
        cls,
        `class:${filePath}:${identity}${occurrence > 1 ? `:${occurrence}` : ""}`,
      );
    }
    // Extractors may know the declaring type by its source-level name even
    // when they cannot emit a fully qualified lexical identity (Java, C#,
    // and C++). Resolve that owner only when exactly one class matches.
    const ownerDeclarationIds = new Map<string, string[]>();
    for (const cls of analysis.classes) {
      const classId = cls.qualifiedName
        ? `class:${filePath}:${cls.qualifiedName}`
        : fallbackClassIds.get(cls) ?? `class:${filePath}:${cls.name}`;
      const ids = ownerDeclarationIds.get(cls.name) ?? [];
      ids.push(classId);
      ownerDeclarationIds.set(cls.name, ids);
    }
    const getUniqueOwnerId = (owner: string | null | undefined): string | undefined => {
      if (!owner) return undefined;
      const candidates = ownerDeclarationIds.get(owner);
      return candidates?.length === 1 ? candidates[0] : undefined;
    };

    // Create function nodes with qualified identities when available.
    for (const fn of analysis.functions) {
      const funcId = fn.qualifiedName
        ? `function:${filePath}:${fn.qualifiedName}`
        : fallbackFunctionIds.get(fn) ?? `function:${filePath}:${fn.name}`;

      if (this.nodeIds.has(funcId)) {
        console.warn(`[GraphBuilder] Duplicate node ID "${funcId}" — skipping`);
        continue;
      }

      this.nodeIds.add(funcId);
      this.nodes.push({
        id: funcId,
        type: "function",
        name: fn.name,
        filePath,
        lineRange: fn.lineRange,
        ...(fn.qualifiedName ? { qualifiedName: fn.qualifiedName } : {}),
        ...(fn.parentQualifiedName ? { parentQualifiedName: fn.parentQualifiedName } : {}),
        summary:
          meta.summaries[fn.qualifiedName ?? ""] ??
          meta.summaries[fn.name] ??
          "",
        tags: [],
        complexity: meta.complexity,
      });

      const parentId =
        getUniqueParentId(fn.parentQualifiedName) ?? getUniqueOwnerId(fn.owner);

      this.edges.push({
        source: parentId ?? fileId,
        target: funcId,
        type: "contains",
        direction: "forward",
        weight: 1,
      });
    }

    // Create class nodes with qualified identities when available.
    for (const cls of analysis.classes) {
      const classId = cls.qualifiedName
        ? `class:${filePath}:${cls.qualifiedName}`
        : fallbackClassIds.get(cls) ?? `class:${filePath}:${cls.name}`;

      if (this.nodeIds.has(classId)) {
        console.warn(`[GraphBuilder] Duplicate node ID "${classId}" — skipping`);
        continue;
      }

      this.nodeIds.add(classId);
      this.nodes.push({
        id: classId,
        type: "class",
        name: cls.name,
        filePath,
        lineRange: cls.lineRange,
        ...(cls.qualifiedName ? { qualifiedName: cls.qualifiedName } : {}),
        ...(cls.parentQualifiedName ? { parentQualifiedName: cls.parentQualifiedName } : {}),
        summary:
          meta.summaries[cls.qualifiedName ?? ""] ??
          meta.summaries[cls.name] ??
          "",
        tags: [],
        complexity: meta.complexity,
      });

      const parentId = getUniqueParentId(cls.parentQualifiedName);

      this.edges.push({
        source: parentId ?? fileId,
        target: classId,
        type: "contains",
        direction: "forward",
        weight: 1,
      });
    }
  }

  addImportEdge(fromFile: string, toFile: string): void {
    const key = JSON.stringify(["imports", fromFile, toFile]);
    if (this.edgeKeys.has(key)) return;
    this.edgeKeys.add(key);
    this.edges.push({
      source: `file:${fromFile}`,
      target: `file:${toFile}`,
      type: "imports",
      direction: "forward",
      weight: 0.7,
    });
  }

  addCallEdge(
    callerFile: string,
    callerFunc: string,
    calleeFile: string,
    calleeFunc: string,
  ): void {
    const key = JSON.stringify(["calls", callerFile, callerFunc, calleeFile, calleeFunc]);
    if (this.edgeKeys.has(key)) return;
    this.edgeKeys.add(key);
    this.edges.push({
      source: `function:${callerFile}:${callerFunc}`,
      target: `function:${calleeFile}:${calleeFunc}`,
      type: "calls",
      direction: "forward",
      weight: 0.8,
    });
  }

  addNonCodeFile(filePath: string, meta: NonCodeFileMeta): string {
    const lang = this.detectLanguage(filePath);
    if (lang !== "unknown") this.languages.add(lang);
    const name = GraphBuilder.basename(filePath);
    const id = `${meta.nodeType ?? "file"}:${filePath}`;
    if (this.nodeIds.has(id)) return id;
    this.nodeIds.add(id);
    this.nodes.push({
      id,
      type: meta.nodeType,
      name,
      filePath,
      summary: meta.summary,
      tags: meta.tags,
      complexity: meta.complexity,
    });
    return id;
  }

  addNonCodeFileWithAnalysis(filePath: string, meta: NonCodeFileAnalysisMeta): void {
    const fileId = `${meta.nodeType ?? "file"}:${filePath}`;
    if (this.nodeIds.has(fileId)) return;
    this.addNonCodeFile(filePath, meta);

    // Create child nodes for definitions (tables, schemas, etc.)
    for (const def of meta.definitions ?? []) {
      this.addChildNode({
        id: `${def.kind}:${filePath}:${def.name}`,
        type: this.mapKindToNodeType(def.kind),
        name: def.name,
        filePath,
        lineRange: def.lineRange,
        summary: `${def.kind}: ${def.name} (${def.fields.length} fields)`,
        tags: [],
        complexity: meta.complexity,
      }, fileId);
    }

    // Create child nodes for services
    for (const svc of meta.services ?? []) {
      this.addChildNode({
        id: `service:${filePath}:${svc.name}`,
        type: "service",
        name: svc.name,
        filePath,
        summary: `Service ${svc.name}${svc.image ? ` (image: ${svc.image})` : ""}`,
        tags: [],
        complexity: meta.complexity,
      }, fileId);
    }

    // Create child nodes for endpoints
    for (const ep of meta.endpoints ?? []) {
      const name = `${ep.method ?? ""} ${ep.path}`.trim();
      this.addChildNode({
        id: `endpoint:${filePath}:${ep.path}`,
        type: "endpoint",
        name,
        filePath,
        lineRange: ep.lineRange,
        summary: `Endpoint: ${name}`,
        tags: [],
        complexity: meta.complexity,
      }, fileId);
    }

    // Create child nodes for steps (pipeline/makefile targets)
    for (const step of meta.steps ?? []) {
      this.addChildNode({
        id: `step:${filePath}:${step.name}`,
        type: "pipeline",
        name: step.name,
        filePath,
        lineRange: step.lineRange,
        summary: `Step: ${step.name}`,
        tags: [],
        complexity: meta.complexity,
      }, fileId);
    }

    // Create child nodes for resources (Terraform, etc.)
    for (const res of meta.resources ?? []) {
      this.addChildNode({
        id: `resource:${filePath}:${res.name}`,
        type: "resource",
        name: res.name,
        filePath,
        lineRange: res.lineRange,
        summary: `Resource: ${res.name} (${res.kind})`,
        tags: [],
        complexity: meta.complexity,
      }, fileId);
    }
  }

  private addChildNode(node: GraphNode, parentId: string): void {
    if (this.nodeIds.has(node.id)) {
      console.warn(`[GraphBuilder] Duplicate node ID "${node.id}" — skipping`);
      return;
    }
    this.nodeIds.add(node.id);
    this.nodes.push(node);
    this.edges.push({ source: parentId, target: node.id, type: "contains", direction: "forward", weight: 1 });
  }

  private mapKindToNodeType(kind: string): GraphNode["type"] {
    const mapped = KIND_TO_NODE_TYPE[kind];
    if (!mapped) {
      console.warn(`[GraphBuilder] Unknown definition kind "${kind}" — falling back to "concept" node type`);
    }
    return mapped ?? "concept";
  }

  build(): KnowledgeGraph {
    return {
      version: "1.0.0",
      project: {
        name: this.projectName,
        languages: [...this.languages].sort((a, b) => a.localeCompare(b)),
        frameworks: [],
        description: "",
        analyzedAt: new Date().toISOString(),
        gitCommitHash: this.gitHash,
      },
      nodes: classifyArchitectureNodes([...this.nodes], [...this.edges]),
      edges: [...this.edges],
      layers: [],
      tour: [],
    };
  }
}
