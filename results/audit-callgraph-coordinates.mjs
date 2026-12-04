import fs from "node:fs";
import path from "node:path";

const [outputPath, repoRoot] = process.argv.slice(2);
const data = JSON.parse(fs.readFileSync(outputPath, "utf8"));
const results = data.results ?? [];

const stats = {
  files: results.length,
  entries: 0,
  sourceFilesMissing: 0,
  invalidRanges: 0,
  emptyCallRanges: 0,
  calleeNotFoundInCall: 0,
  missingMetadata: 0,
  exactDuplicates: 0,
};

const errors = [];
const duplicateKeys = new Set();

for (const file of results) {
  const sourcePath = path.join(repoRoot, file.path);
  if (!fs.existsSync(sourcePath)) {
    stats.sourceFilesMissing++;
    errors.push({ path: file.path, error: "source_missing" });
    continue;
  }

  const source = fs.readFileSync(sourcePath);
  const lineStarts = [0];

  for (let i = 0; i < source.length; i++) {
    if (source[i] === 10) lineStarts.push(i + 1);
  }

  const calls = file.callGraph ?? [];

  for (const call of calls) {
    stats.entries++;

    const required = [
      "callerQualifiedName", "callerKind", "calleeExpression",
      "calleeKind", "columnNumber", "endLineNumber", "endColumnNumber",
    ];

    if (required.some(key => call[key] === undefined || call[key] === null)) {
      stats.missingMetadata++;
    }

    const startLine = call.lineNumber;
    const endLine = call.endLineNumber;
    const startCol = call.columnNumber;
    const endCol = call.endColumnNumber;

    const validLines =
      Number.isInteger(startLine) && Number.isInteger(endLine) &&
      startLine >= 1 && endLine >= startLine &&
      endLine <= lineStarts.length;

    if (!validLines || !Number.isInteger(startCol) ||
        !Number.isInteger(endCol) || startCol < 0 || endCol < 0) {
      stats.invalidRanges++;
      continue;
    }

    const startLineStart = lineStarts[startLine - 1];
    const endLineStart = lineStarts[endLine - 1];

    const startLineEnd = source.indexOf(10, startLineStart);
    const endLineEnd = source.indexOf(10, endLineStart);

    const startLimit = startLineEnd === -1 ? source.length : startLineEnd;
    const endLimit = endLineEnd === -1 ? source.length : endLineEnd;

    if (startCol > startLimit - startLineStart ||
        endCol > endLimit - endLineStart) {
      stats.invalidRanges++;
      continue;
    }

    const startOffset = startLineStart + startCol;
    const endOffset = endLineStart + endCol;

    if (endOffset <= startOffset) {
      stats.emptyCallRanges++;
      continue;
    }

    const callText = source.subarray(startOffset, endOffset);

    if (!callText.includes(Buffer.from(call.calleeExpression, "utf8"))) {
      stats.calleeNotFoundInCall++;
      if (errors.length < 20) {
        errors.push({
          path: file.path,
          line: startLine,
          column: startCol,
          callee: call.calleeExpression,
          extracted: callText.toString("utf8").slice(0, 160),
        });
      }
    }

    const key = JSON.stringify(call);
    if (duplicateKeys.has(`${file.path}:${key}`)) {
      stats.exactDuplicates++;
    }
    duplicateKeys.add(`${file.path}:${key}`);
  }
}

console.log(JSON.stringify({
  stats,
  errors: errors.slice(0, 20),
}, null, 2));