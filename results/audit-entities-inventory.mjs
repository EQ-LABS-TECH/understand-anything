import fs from "node:fs";

const data = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const results = data.results ?? [];

const totals = {
  files: results.length,
  classes: 0,
  functions: 0,
  exports: 0,
  filesWithoutEntities: 0,
  filesWithoutClasses: 0,
  filesWithoutFunctions: 0,
  filesWithoutExports: 0,
};

const samples = {};
const emptyFiles = [];

for (const file of results) {
  const classes = Array.isArray(file.classes) ? file.classes : [];
  const functions = Array.isArray(file.functions) ? file.functions : [];
  const exports = Array.isArray(file.exports) ? file.exports : [];

  totals.classes += classes.length;
  totals.functions += functions.length;
  totals.exports += exports.length;

  if (!classes.length) totals.filesWithoutClasses++;
  if (!functions.length) totals.filesWithoutFunctions++;
  if (!exports.length) totals.filesWithoutExports++;

  if (!classes.length && !functions.length && !exports.length) {
    totals.filesWithoutEntities++;
    emptyFiles.push(file.path);
  }

  for (const [name, items] of Object.entries({
    classes, functions, exports,
  })) {
    if (!samples[name] && items.length) {
      samples[name] = items.slice(0, 3);
    }
  }
}

console.log(JSON.stringify({
  totals,
  entitySamples: samples,
  filesWithoutEntities: emptyFiles,
  firstFile: results[0] ?? null,
}, null, 2));