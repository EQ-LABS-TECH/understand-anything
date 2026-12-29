import type { AnalyzerPlugin, StructuralAnalysis, DefinitionInfo, EndpointInfo } from "../../types.js";
import { findMatchingBrace } from "./brace-scanner.js";

/**
 * Parses GraphQL schema files to extract type, input, enum, interface, union, and scalar definitions.
 * Extracts Query, Mutation, and Subscription endpoints as separate endpoint entries.
 * Does not handle schema directives, fragments, or inline union members.
 */
export class GraphQLParser implements AnalyzerPlugin {
  name = "graphql-parser";
  languages = ["graphql"];

  analyzeFile(_filePath: string, content: string): StructuralAnalysis {
    const definitions = this.extractDefinitions(content);
    const endpoints = this.extractEndpoints(content);
    return {
      functions: [],
      classes: [],
      imports: [],
      exports: [],
      definitions,
      endpoints,
    };
  }

  private extractDefinitions(content: string): DefinitionInfo[] {
    const definitions: DefinitionInfo[] = [];
    const typeRegex = /^(type|input|enum|interface|union|scalar)\s+(\w+)/gm;
    const matches = [...content.matchAll(typeRegex)];
    const blockKinds = new Set(["type", "input", "enum", "interface"]);
    for (let index = 0; index < matches.length; index++) {
      const match = matches[index]!;
      const kind = match[1] ?? "";
      const name = match[2] ?? "";
      const matchIndex = match.index ?? 0;
      if (name === "Query" || name === "Mutation" || name === "Subscription") continue;
      const startLine = content.slice(0, matchIndex).split("\n").length;
      let fields: string[] = [];
      let endLine = startLine;
      if (blockKinds.has(kind)) {
        const openBrace = content.indexOf("{", matchIndex + match[0].length);
        if (openBrace !== -1) {
          const closeBrace = findMatchingBrace(content, openBrace, {
            lineCommentMarkers: ["#"],
            tripleQuotedStrings: true,
          });
          if (closeBrace !== -1) {
            fields = this.extractFields(content.slice(openBrace + 1, closeBrace));
            endLine = content.slice(0, closeBrace + 1).split("\n").length;
          }
        }
      } else if (kind === "union") {
        const nextDefinition = matches[index + 1];
        endLine = nextDefinition?.index !== undefined
          ? Math.max(startLine, content.slice(0, nextDefinition.index).split("\n").length - 1)
          : content.split("\n").length;
      }
      definitions.push({ name, kind, lineRange: [startLine, endLine], fields });
    }
    return definitions;
  }

  private extractEndpoints(content: string): EndpointInfo[] {
    const endpoints: EndpointInfo[] = [];

    // Find Query, Mutation, Subscription blocks and extract their fields
    const blockRegex = /^(type)\s+(Query|Mutation|Subscription)\s*\{/gm;
    let match;
    while ((match = blockRegex.exec(content)) !== null) {
      const method = match[2]; // Query, Mutation, Subscription
      const startIdx = match.index + match[0].length;

      const openBraceIndex = match.index + match[0].length - 1;
      const closeBraceIndex = findMatchingBrace(content, openBraceIndex, {
        lineCommentMarkers: ["#"],
        tripleQuotedStrings: true,
      });
      const blockContent = closeBraceIndex === -1
        ? content.slice(startIdx)
        : content.slice(startIdx, closeBraceIndex);
      const blockLines = blockContent.split("\n");
      const blockStartLine = content.slice(0, startIdx).split("\n").length;

      for (let j = 0; j < blockLines.length; j++) {
        const fieldMatch = blockLines[j].trim().match(/^(\w+)/);
        if (fieldMatch && fieldMatch[1]) {
          const lineNum = blockStartLine + j;
          endpoints.push({
            method,
            path: fieldMatch[1],
            lineRange: [lineNum, lineNum],
          });
        }
      }
    }

    return endpoints;
  }

  private extractFields(body: string): string[] {
    const fields: string[] = [];
    for (const line of body.split("\n")) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const fieldMatch = trimmed.match(/^([_A-Za-z][_0-9A-Za-z]*)(?=\s*(?:\(|:|=|$))/);
      if (fieldMatch) fields.push(fieldMatch[1]);
    }
    return fields;
  }
}
