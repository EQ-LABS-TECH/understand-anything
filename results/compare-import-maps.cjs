const fs = require("fs");

const original = JSON.parse(fs.readFileSync(process.argv[2], "utf8")).importMap;
const input = JSON.parse(fs.readFileSync(process.argv[3], "utf8")).batchImportData;

let originalTotal = 0;
let inputTotal = 0;

console.log("--- DIFERENCIAS POR ARCHIVO ---");

for (const [path, originalValue] of Object.entries(original)) {
  const inputValue = input[path];

  const originalCount = Array.isArray(originalValue) ? originalValue.length : -1;
  const inputCount = Array.isArray(inputValue)
    ? inputValue.length
    : typeof inputValue === "string"
      ? 1
      : inputValue && typeof inputValue === "object"
        ? Object.keys(inputValue).length
        : 0;

  if (originalCount >= 0) originalTotal += originalCount;
  inputTotal += inputCount;

  if (originalCount !== inputCount) {
    console.log(JSON.stringify({
      path,
      originalType: Array.isArray(originalValue) ? "array" : typeof originalValue,
      originalCount,
      inputType: Array.isArray(inputValue) ? "array" : typeof inputValue,
      inputCount
    }));
  }
}

console.log("--- TOTALES ---");
console.log({ originalTotal, inputTotal, difference: originalTotal - inputTotal });