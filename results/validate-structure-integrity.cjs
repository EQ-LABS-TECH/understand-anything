const fs = require("fs");

const output = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const results = output.results;

const issues = {
  invalidClassRanges: [],
  invalidFunctionRanges: [],
  invalidExportLines: [],
  invalidCallGraphLines: [],
  duplicateClasses: [],
  duplicateFunctions: [],
  duplicateExports: [],
  metricMismatches: [],
  emptyFiles: []
};

for (const r of results) {
  const classes = r.classes ?? [];
  const functions = r.functions ?? [];
  const exports = r.exports ?? [];
  const calls = r.callGraph ?? [];
  const totalLines = r.totalLines;

  if (!classes.length && !functions.length && !exports.length) {
    issues.emptyFiles.push(r.path);
  }

  for (const c of classes) {
    if (
      !Number.isInteger(c.startLine) ||
      !Number.isInteger(c.endLine) ||
      c.startLine < 1 ||
      c.endLine < c.startLine ||
      c.endLine > totalLines
    ) {
      issues.invalidClassRanges.push({ path: r.path, entity: c });
    }
  }

  for (const f of functions) {
    if (
      !Number.isInteger(f.startLine) ||
      !Number.isInteger(f.endLine) ||
      f.startLine < 1 ||
      f.endLine < f.startLine ||
      f.endLine > totalLines
    ) {
      issues.invalidFunctionRanges.push({ path: r.path, entity: f });
    }
  }

  for (const e of exports) {
    if (
      !Number.isInteger(e.line) ||
      e.line < 1 ||
      e.line > totalLines
    ) {
      issues.invalidExportLines.push({ path: r.path, entity: e });
    }
  }

  for (const call of calls) {
    if (
      !Number.isInteger(call.lineNumber) ||
      call.lineNumber < 1 ||
      call.lineNumber > totalLines ||
      typeof call.caller !== "string" ||
      !call.caller ||
      typeof call.callee !== "string" ||
      !call.callee
    ) {
      issues.invalidCallGraphLines.push({ path: r.path, call });
    }
  }

  const checkDuplicates = (items, key, target) => {
    const seen = new Set();

    for (const item of items) {
      const signature = `${item[key]}:${item.startLine ?? item.line ?? ""}`;

      if (seen.has(signature)) {
        issues[target].push({ path: r.path, entity: item });
      }

      seen.add(signature);
    }
  };

  checkDuplicates(classes, "name", "duplicateClasses");
  checkDuplicates(functions, "name", "duplicateFunctions");
  checkDuplicates(exports, "name", "duplicateExports");

  const expectedMetrics = {
    classCount: classes.length,
    functionCount: functions.length,
    exportCount: exports.length
  };

  for (const [metric, expected] of Object.entries(expectedMetrics)) {
    if (r.metrics?.[metric] !== expected) {
      issues.metricMismatches.push({
        path: r.path,
        metric,
        expected,
        actual: r.metrics?.[metric]
      });
    }
  }
}

console.log("--- RESUMEN DE INTEGRIDAD ---");

for (const [key, value] of Object.entries(issues)) {
  console.log(`${key}: ${value.length}`);
}

console.log("\n--- DETALLE DE INCIDENCIAS ---");

for (const [key, value] of Object.entries(issues)) {
  if (value.length) {
    console.log(`\n${key}`);
    console.log(JSON.stringify(value, null, 2));
  }
}