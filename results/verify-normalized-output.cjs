const fs = require("fs");

const input = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const map = JSON.parse(fs.readFileSync(process.argv[3], "utf8")).importMap;
const output = JSON.parse(fs.readFileSync(process.argv[4], "utf8"));

console.log("--- ESTADO DEL EXTRACTOR ---");
console.log({
  scriptCompleted: output.scriptCompleted,
  filesAnalyzed: output.filesAnalyzed,
  results: output.results?.length,
  topLevelKeys: Object.keys(output)
});

if (!Array.isArray(output.results)) {
  throw new Error("La salida no contiene un array results");
}

const byPath = new Map(output.results.map(result => [result.path, result]));
let expectedTotal = 0;
let actualTotal = 0;
let matched = 0;
const mismatches = [];

for (const file of input.batchFiles) {
  const expected = map[file.path].length;
  const result = byPath.get(file.path);
  const actual = result?.metrics?.importCount;

  expectedTotal += expected;
  if (typeof actual === "number") actualTotal += actual;

  if (actual === expected) {
    matched++;
  } else {
    mismatches.push({ path: file.path, expected, actual });
  }
}

console.log("\n--- COMPARACIÓN ---");
console.log({
  archivosEsperados: input.batchFiles.length,
  archivosEncontrados: byPath.size,
  archivosCoincidentes: matched,
  relacionesEsperadas: expectedTotal,
  relacionesObtenidas: actualTotal,
  discrepancias: mismatches.length
});

if (mismatches.length) {
  console.log("\n--- DETALLE DE DISCREPANCIAS ---");
  console.log(JSON.stringify(mismatches, null, 2));
}