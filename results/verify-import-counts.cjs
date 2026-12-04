const fs = require("fs");
const input = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const output = JSON.parse(fs.readFileSync(process.argv[3], "utf8"));
const map = input.batchImportData;

let expectedTotal = 0;
let actualTotal = 0;
let matched = 0;

console.log("--- COMPARACIÓN REAL EN NODE.JS ---");

for (const result of output.results) {
  const exists = Object.prototype.hasOwnProperty.call(map, result.path);
  const expected = exists && Array.isArray(map[result.path])
    ? map[result.path].length
    : -1;
  const actual = result.metrics.importCount ?? 0;

  if (expected >= 0) expectedTotal += expected;
  actualTotal += actual;
  if (expected === actual) matched++;

  if (expected !== actual) {
    console.log(JSON.stringify({
      path: result.path,
      keyExists: exists,
      valueType: exists ? typeof map[result.path] : "missing",
      expected,
      actual
    }));
  }
}

console.log("--- TOTALES ---");
console.log({ files: output.results.length, matched, expectedTotal, actualTotal });