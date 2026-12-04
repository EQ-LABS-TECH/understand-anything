const fs = require("fs");

const output = JSON.parse(
  fs.readFileSync(process.argv[2], "utf8")
);

const results = output.results;

console.log("--- DISTRIBUCIÓN ESTRUCTURAL ---");

const totals = {
  files: results.length,
  classes: 0,
  functions: 0,
  exports: 0,
  callGraphNodes: 0,
  filesWithoutEntities: 0
};

const samples = {};

for (const result of results) {
  const classes = result.classes ?? [];
  const functions = result.functions ?? [];
  const exports = result.exports ?? [];
  const callGraph = result.callGraph ?? [];

  totals.classes += classes.length;
  totals.functions += functions.length;
  totals.exports += exports.length;
  totals.callGraphNodes += callGraph.length;

  if (
    classes.length === 0 &&
    functions.length === 0 &&
    exports.length === 0
  ) {
    totals.filesWithoutEntities++;
  }

  for (const [name, collection] of Object.entries({
    classes,
    functions,
    exports,
    callGraph
  })) {
    if (collection.length && !samples[name]) {
      samples[name] = {
        path: result.path,
        keys: Object.keys(collection[0]),
        example: collection[0]
      };
    }
  }
}

console.log(JSON.stringify(totals, null, 2));

console.log("\n--- ESQUEMA Y EJEMPLOS ---");
console.log(JSON.stringify(samples, null, 2));

console.log("\n--- MÉTRICAS POR ARCHIVO ---");
for (const result of results) {
  console.log(JSON.stringify({
    path: result.path,
    lines: result.totalLines,
    classes: result.classes?.length ?? 0,
    functions: result.functions?.length ?? 0,
    exports: result.exports?.length ?? 0,
    callGraph: result.callGraph?.length ?? 0,
    metrics: result.metrics
  }));
}