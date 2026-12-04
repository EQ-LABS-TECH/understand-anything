const fs = require("fs");
const input = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));

let total = 0;
let strings = 0;
let emptyObjects = 0;

for (const key of Object.keys(input.batchImportData)) {
  const value = input.batchImportData[key];

  if (Array.isArray(value)) {
    // Conservar.
  } else if (typeof value === "string") {
    input.batchImportData[key] = [value];
    strings++;
  } else if (
    value !== null &&
    typeof value === "object" &&
    Object.keys(value).length === 0
  ) {
    input.batchImportData[key] = [];
    emptyObjects++;
  } else {
    throw new Error(`Tipo inesperado en ${key}: ${JSON.stringify(value)}`);
  }

  total += input.batchImportData[key].length;
}

if (total !== 104) {
  throw new Error(`Se esperaban 104 relaciones; se encontraron ${total}`);
}

fs.writeFileSync(process.argv[3], JSON.stringify(input, null, 2), "utf8");

console.log("--- NORMALIZACIÓN ---");
console.log({
  archivos: input.batchFiles.length,
  claves: Object.keys(input.batchImportData).length,
  relaciones: total,
  cadenasConvertidas: strings,
  objetosVacíosConvertidos: emptyObjects
});