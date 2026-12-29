import type { AnalyzerPlugin, StructuralAnalysis, SectionInfo } from "../../types.js";
import { parseDocument } from "yaml";

/**
 * Parses YAML configuration files to extract top-level key sections.
 * Uses the `yaml` library for parsing with a regex fallback for malformed input.
 * Only extracts top-level keys; does not descend into nested structures.
 *
 * The `languages` array also lists YAML-flavored special formats
 * (`docker-compose`, `kubernetes`, `github-actions`, `openapi`) so files
 * the language-registry tags with those ids don't fall through to the
 * "no parser matched" branch and lose all structural extraction.
 */
export class YAMLConfigParser implements AnalyzerPlugin {
  name = "yaml-config-parser";
  languages = [
    "yaml",
    "kubernetes",
    "docker-compose",
    "github-actions",
    "openapi",
  ];

  analyzeFile(_filePath: string, content: string): StructuralAnalysis {
    const sections = this.extractSections(content);
    return {
      functions: [],
      classes: [],
      imports: [],
      exports: [],
      sections,
    };
  }

  private extractSections(content: string): SectionInfo[] {
    const sections: SectionInfo[] = [];
    try {
      const yamlDocument = parseDocument(content);
      if (yamlDocument.errors.length > 0) throw yamlDocument.errors[0];
      const doc = yamlDocument.toJS();
      if (doc && typeof doc === "object" && !Array.isArray(doc)) {
        const lines = content.split(/\r?\n/);
        for (const key of Object.keys(doc)) {
          const escaped = this.escapeRegex(key);
          const lineIdx = lines.findIndex((line) =>
            line.match(new RegExp(`^["']?${escaped}["']?\\s*:`)),
          );
          if (lineIdx !== -1) sections.push({ name: key, level: 1, lineRange: [lineIdx + 1, lineIdx + 1] });
        }
        for (let i = 0; i < sections.length; i++) {
          const next = sections[i + 1];
          sections[i].lineRange[1] = next ? next.lineRange[0] - 1 : lines.length;
        }
      } else if (Array.isArray(doc)) {
        const lines = content.split(/\r?\n/);
        const rootItems = (yamlDocument.contents as {
          items?: Array<{ range?: [number, number, number] | null }>;
        } | null)?.items ?? [];
        const fallbackStarts = lines
          .map((line, index) => /^-(?:\s|$)/.test(line) ? index : -1)
          .filter((index) => index !== -1);
        for (let i = 0; i < doc.length; i++) {
          const entry = doc[i] as Record<string, unknown> | unknown;
          let name = `[${i}]`;
          if (entry && typeof entry === "object") {
            const value = entry as Record<string, unknown>;
            if (typeof value.name === "string") name = value.name;
            else if (typeof value.id === "string") name = value.id;
            else if (typeof value.kind === "string") name = value.kind;
          }
          const range = rootItems[i]?.range;
          const fallbackStart = fallbackStarts[i] ?? 0;
          const fallbackEnd = fallbackStarts[i + 1] !== undefined
            ? fallbackStarts[i + 1]!
            : lines.length - 1;
          const startLine = range ? this.getLineNumber(content, range[0]) : fallbackStart + 1;
          const endLine = range
            ? this.getEndLineNumber(content, range[2])
            : fallbackEnd + 1;
          sections.push({ name, level: 1, lineRange: [startLine, endLine] });
        }
      }
    } catch (err) {
      console.warn(`[yaml-parser] YAML parse failed, falling back to regex extraction: ${err instanceof Error ? err.message : String(err)}`);
      const lines = content.split(/\r?\n/);
      for (let i = 0; i < lines.length; i++) {
        const match = lines[i].match(/^(\w[\w-]*)\s*:/);
        if (match) sections.push({ name: match[1], level: 1, lineRange: [i + 1, i + 1] });
      }
      for (let i = 0; i < sections.length; i++) {
        const next = sections[i + 1];
        sections[i].lineRange[1] = next ? next.lineRange[0] - 1 : lines.length;
      }
    }
    return sections;
  }

  private getLineNumber(content: string, offset: number): number {
    return content.slice(0, offset).split(/\r\n|\r|\n/).length;
  }

  private getEndLineNumber(content: string, endOffsetExclusive: number): number {
    const prefix = content.slice(0, endOffsetExclusive).replace(/(?:\r\n|\r|\n)+$/, "");
    return prefix.split(/\r\n|\r|\n/).length;
  }

  private escapeRegex(str: string): string {
    return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }
}
