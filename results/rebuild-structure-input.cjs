const fs = require("fs");

const inputPath = process.argv[2];
const mapPath = process.argv[3];
const outputPath = process.argv[4];

const input = JSON.parse(fs.readFileSync(inputPath, "utf8"));
const fullMap = JSON.parse(fs.readFileSync(mapPath, "utf8")).importMap;

const batchImportData = {};

for (const file of input.batchFiles) {
  const value = fullMap[file.path];

  if (!Array.isArray(value)) {
    throw new Error(`Mapa inválido para ${file.path}`);
  }

  batchImportData[file.path] = value;
}

const total = Object.values(batchImportData)
  .reduce((sum, paths) => sum + paths.length, 0);

if (input.batchFiles.length !== 30 || total !== 102) {
  throw new Error(`Validación incorrecta: archivos=${input.batchFiles.length}, relaciones=${total}`);
}

const rebuilt = {
  projectRoot: input.projectRoot,
  batchFiles: input.batchFiles,
  batchImportData
};

fs.writeFileSync(outputPath, JSON.stringify(rebuilt, null, 2), "utf8");

console.log("--- JSON RECONSTRUIDO ---");
console.log({
  archivos: rebuilt.batchFiles.length,
  claves: Object.keys(batchImportData).length,
  relaciones: total,
  arrays: Object.values(batchImportData).every(Array.isArray)
});