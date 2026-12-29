export interface BraceScannerOptions {
  lineCommentMarkers?: readonly string[];
  blockComments?: boolean;
  singleQuotedStrings?: boolean;
  tripleQuotedStrings?: boolean;
  heredoc?: boolean;
}

export function findMatchingBrace(
  source: string,
  openBraceIndex: number,
  options: BraceScannerOptions = {},
): number {
  if (source[openBraceIndex] !== "{") return -1;
  let depth = 0;
  let quote: '"' | "'" | '"""' | null = null;
  let escaped = false;
  let lineComment = false;
  let blockComment = false;
  let heredocTerminator: string | null = null;
  let heredocAllowsIndent = false;
  let lineStart = 0;

  for (let i = openBraceIndex; i < source.length; i++) {
    const char = source[i];
    if (heredocTerminator) {
      if (i === lineStart) {
        const lineEnd = source.indexOf("\n", i);
        const line = source.slice(i, lineEnd === -1 ? source.length : lineEnd).replace(/\r$/, "");
        const candidate = heredocAllowsIndent ? line.trim() : line.trimEnd();
        if (candidate === heredocTerminator) {
          heredocTerminator = null;
          if (lineEnd === -1) return -1;
          i = lineEnd;
          lineStart = lineEnd + 1;
          continue;
        }
      }
      if (char === "\n") lineStart = i + 1;
      continue;
    }
    if (lineComment) {
      if (char === "\n") {
        lineComment = false;
        lineStart = i + 1;
      }
      continue;
    }
    if (blockComment) {
      if (source.startsWith("*/", i)) {
        blockComment = false;
        i++;
        continue;
      }
      if (char === "\n") lineStart = i + 1;
      continue;
    }
    if (quote) {
      if (escaped) {
        escaped = false;
        continue;
      }
      if (char === "\\") {
        escaped = true;
        continue;
      }
      if (quote === '"""') {
        if (source.startsWith('"""', i) && source[i - 1] !== "\\") {
          quote = null;
          i += 2;
          continue;
        }
      } else if (char === quote) {
        quote = null;
        continue;
      }
      if (char === "\n") lineStart = i + 1;
      continue;
    }
    if (options.tripleQuotedStrings && source.startsWith('"""', i)) {
      quote = '"""';
      i += 2;
      continue;
    }
    if (char === '"' || (options.singleQuotedStrings && char === "'")) {
      quote = char;
      continue;
    }
    if (options.blockComments && source.startsWith("/*", i)) {
      blockComment = true;
      i++;
      continue;
    }
    const marker = options.lineCommentMarkers?.find((candidate) => source.startsWith(candidate, i));
    if (marker) {
      lineComment = true;
      i += marker.length - 1;
      continue;
    }
    if (options.heredoc && source.startsWith("<<", i)) {
      const match = source.slice(i).match(/^<<(-?)\s*([A-Za-z_][A-Za-z0-9_]*)/);
      if (match) {
        heredocTerminator = match[2];
        heredocAllowsIndent = match[1] === "-";
        i += match[0].length - 1;
        continue;
      }
    }
    if (char === "{") depth++;
    else if (char === "}") {
      depth--;
      if (depth === 0) return i;
    }
    if (char === "\n") lineStart = i + 1;
  }
  return -1;
}
