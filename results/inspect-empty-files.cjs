const fs = require("fs");
const path = require("path");

const input = JSON.parse(
  fs.readFileSync(process.argv[2], "utf8")
);

const output = JSON.parse(
  fs.readFileSync(process.argv[3], "utf8")
);

const targets = [
  "apps/api/src/trading_platform/integrations/brokers/alpaca_paper/__init__.py",
  "apps/api/src/trading_platform/integrations/brokers/ibkr_paper/__init__.py",
  "apps/api/src/trading_platform/shared/transactions/security.py",
  "apps/api/src/trading_platform/shared/kernel/currencies.py"
];

for (const relativePath of targets) {
  const absolutePath = path.join(input.projectRoot, relativePath);
  const result = output.results.find(r => r.path === relativePath);

  console.log(`\n========== ${relativePath} ==========`);

  if (!fs.existsSync(absolutePath)) {
    console.log("ERROR: archivo fuente no encontrado");
    continue;
  }

  const lines = fs.readFileSync(absolutePath, "utf8").split(/\r?\n/);

  console.log(`Líneas fuente: ${lines.length}`);
  console.log("--- CONTENIDO FUENTE ---");

  lines.forEach((line, index) => {
    console.log(`${String(index + 1).padStart(4)} | ${line}`);
  });

  console.log("--- RESULTADO DEL EXTRACTOR ---");
  console.log(JSON.stringify({
    classes: result?.classes,
    functions: result?.functions,
    exports: result?.exports,
    metrics: result?.metrics
  }, null, 2));
}