import { spawnSync } from "node:child_process";

const result = spawnSync("git", ["ls-files", "-z", "--cached", "--", "*.md"], {
  encoding: "utf8",
});

if (result.error || result.status !== 0) {
  console.error(result.error?.message ?? "No se pudieron enumerar los archivos Markdown versionados.");
  process.exit(result.status ?? 1);
}

const files = result.stdout
  .split("\0")
  .filter(Boolean)
  .filter((file) => !file.split(/[\\/]/).includes("node_modules"));

if (files.length === 0) {
  console.log("Markdownlint: 0 archivos validados, 0 errores.");
  process.exit(0);
}

const pnpmCli = process.env.npm_execpath;
if (!pnpmCli) {
  console.error("Ejecuta este validador mediante 'pnpm lint:md' para localizar pnpm.");
  process.exit(1);
}

// Keep each Windows command line comfortably below the 8,191-character limit.
const maxCommandLength = 6_000;
const baseArgs = [pnpmCli, "dlx", "markdownlint-cli2@0.24.2"];
const baseLength = baseArgs.reduce((total, arg) => total + arg.length + 4, 0);
const batches = [];
let batch = [];
let batchLength = baseLength;

for (const file of files) {
  const lintArg = `:${file}`;
  // Account conservatively for Windows argument quoting and escaping.
  const argLength = lintArg.length * 2 + 4;

  if (batch.length > 0 && batchLength + argLength > maxCommandLength) {
    batches.push(batch);
    batch = [];
    batchLength = baseLength;
  }

  batch.push(lintArg);
  batchLength += argLength;
}

if (batch.length > 0) batches.push(batch);

let failed = false;
const groupSummaries = [];

for (const [index, args] of batches.entries()) {
  const lint = spawnSync(
    process.execPath,
    [...baseArgs, ...args],
    { encoding: "utf8", maxBuffer: 10 * 1024 * 1024 },
  );

  if (lint.error || lint.status !== 0) {
    if (lint.stdout) process.stdout.write(lint.stdout);
    if (lint.stderr) process.stderr.write(lint.stderr);
    console.error(
      lint.error?.message ??
        `Markdownlint encontró errores en el grupo ${index + 1}/${batches.length}.`,
    );
    groupSummaries.push(`Grupo ${index + 1}: ERROR`);
    failed = true;
  } else {
    groupSummaries.push(`Grupo ${index + 1}: ${args.length} archivos OK`);
  }
}

const errorCount = failed ? "con errores" : "0 errores";
console.log(
  `Markdownlint:\n${groupSummaries.join(" |\n")};\n${files.length} archivos validados, ${errorCount}.`,
);

if (failed) process.exit(1);
