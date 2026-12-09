import Fuse, { type IFuseOptions } from "fuse.js";
import type { GraphNode } from "./types.js";

export interface SearchResult {
  nodeId: string;
  score: number; // 0 = perfect match, 1 = worst match
}

export interface SearchOptions {
  types?: GraphNode["type"][];
  limit?: number;
}

const FUSE_OPTIONS: IFuseOptions<GraphNode> = {
  keys: [
    { name: "name", weight: 0.4 },
    { name: "tags", weight: 0.3 },
    { name: "summary", weight: 0.2 },
    { name: "languageNotes", weight: 0.1 },
  ],
  threshold: 0.4,
  includeScore: true,
  ignoreLocation: true,
  useExtendedSearch: true,
};

function basename(value: string): string {
  return value.replace(/\\/g, "/").split("/").pop() ?? value;
}

function withoutExtension(value: string): string {
  return value.replace(/\.[^./]+$/, "");
}

export class SearchEngine {
  private fuse: Fuse<GraphNode>;
  private nodes: GraphNode[];

  constructor(nodes: GraphNode[]) {
    this.nodes = nodes;
    this.fuse = new Fuse(nodes, FUSE_OPTIONS);
  }

  search(query: string, options?: SearchOptions): SearchResult[] {
    const trimmed = query.trim();
    if (!trimmed) return [];

    const limit = options?.limit ?? 50;

    // Fuzzy search uses OR between terms: "auth contrl" can match either token.
    const extendedQuery = trimmed.split(/\s+/).join(" | ");
    const rawResults = this.fuse.search(extendedQuery);

    let filtered = rawResults;
    if (options?.types && options.types.length > 0) {
      const allowedTypes = new Set(options.types);
      filtered = filtered.filter((r) => allowedTypes.has(r.item.type));
    }

    return filtered.slice(0, limit).map((r) => ({
      nodeId: r.item.id,
      score: r.score ?? 0,
    }));
  }

  /**
   * Literal, case-insensitive match against a node's name, qualified name,
   * stable id, or source-file basename. File/module basenames match with or
   * without their extension. Unlike fuzzy search, this never returns partial
   * matches. Duplicate names are preserved and sorted by file location.
   */
  searchExact(query: string, options?: SearchOptions): SearchResult[] {
    const trimmed = query.trim().toLocaleLowerCase();
    if (!trimmed) return [];

    const allowedTypes = options?.types?.length
      ? new Set(options.types)
      : null;

    return this.nodes
      .filter((node) => {
        if (allowedTypes && !allowedTypes.has(node.type)) return false;

        const name = node.name.toLocaleLowerCase();
        const matchesName = name === trimmed;
        const isFileLikeNode = node.type === "file" || node.type === "module";
        const sourceFileName = isFileLikeNode && node.filePath
          ? basename(node.filePath).toLocaleLowerCase()
          : "";
        const idTail = isFileLikeNode
          ? basename(node.id.toLocaleLowerCase().replace(/^[^:]+:/, ""))
          : "";

        const matchesFileName = isFileLikeNode
          && [name, sourceFileName, idTail]
            .filter(Boolean)
            .some((candidate) =>
              candidate === trimmed || withoutExtension(candidate) === trimmed,
            );

        return matchesName
          || matchesFileName
          || node.qualifiedName?.toLocaleLowerCase() === trimmed
          || node.id.toLocaleLowerCase() === trimmed;
      })
      .sort((a, b) =>
        (a.filePath ?? "").localeCompare(b.filePath ?? "")
        || a.id.localeCompare(b.id),
      )
      .slice(0, options?.limit ?? this.nodes.length)
      .map((node) => ({ nodeId: node.id, score: 0 }));
  }

  updateNodes(nodes: GraphNode[]): void {
    this.nodes = nodes;
    this.fuse = new Fuse(nodes, FUSE_OPTIONS);
  }
}
