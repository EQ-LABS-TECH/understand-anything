const fs = require("fs");
const original = JSON.parse(fs.readFileSync(process.argv[2], "utf8")).importMap;
const input = JSON.parse(fs.readFileSync(process.argv[3], "utf8"));

const paths = [
  "apps/api/src/trading_platform/shared/kernel/types.py",
  "apps/api/src/trading_platform/shared/transactions/temporal.py"
];

for (const path of paths) {
  console.log("\n--- " + path + " ---");
  console.log("ORIGINAL:", JSON.stringify(original[path]));
  console.log("INPUT:", JSON.stringify(input.batchImportData[path]));
}

let pilotTotal = 0;
for (const file of input.batchFiles) {
  pilotTotal += (original[file.path] || []).length;
}
console.log("\nRELACIONES ORIGINALES DEL PILOTO:", pilotTotal);