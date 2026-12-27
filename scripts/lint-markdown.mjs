import { spawnSync } from "node:child_process";
import { buildNodeScriptInvocation } from "./lib/node-script-invocation.mjs";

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
  .filter((file) => !file.split(/[\\\\/]/).includes("node_modules"));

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

const diagnosticPattern = /^(.+?):\d+(?::\d+)? (?:error|warning) \S+/;
const groupResults = [];
const filesWithErrors = new Set();
let totalIncidences = 0;
let validatedFiles = 0;
let pendingFiles = 0;
let failed = false;

for (const [index, args] of batches.entries()) {
  const invocation = buildNodeScriptInvocation(pnpmCli, ["dlx", "markdownlint-cli2@0.24.2", ...args]);
  const lint = spawnSync(invocation.command, invocation.args, {
    encoding: "utf8",
    maxBuffer: 10 * 1024 * 1024,
    shell: false,
  });

  const output = [lint.stdout, lint.stderr].filter(Boolean).join("\n");
  const diagnosticsByFile = new Map();

  for (const line of output.split(/\r?\n/)) {
    const match = line.match(diagnosticPattern);
    if (!match) continue;

    const file = match[1];
    if (!diagnosticsByFile.has(file)) diagnosticsByFile.set(file, []);
    diagnosticsByFile.get(file).push(line);
  }

  const incidenceCount = [...diagnosticsByFile.values()]
    .reduce((total, diagnostics) => total + diagnostics.length, 0);
  const completed = !lint.error && lint.status !== null;
  const groupFailed = !completed || lint.status !== 0;

  if (completed) validatedFiles += args.length;
  else pendingFiles += args.length;

  for (const file of diagnosticsByFile.keys()) filesWithErrors.add(file);
  totalIncidences += incidenceCount;
  failed ||= groupFailed;

  groupResults.push({
    number: index + 1,
    fileCount: args.length,
    completed,
    diagnosticsByFile,
    incidenceCount,
    failed: groupFailed,
    executionError: lint.error?.message,
    unparsedOutput: groupFailed && incidenceCount === 0 ? output.trim() : "",
  });
}

for (const group of groupResults) {
  console.log(`Grupo ${group.number}/${batches.length}:`);
  console.log(`  Archivos seleccionados: ${group.fileCount}`);
  console.log(`  Archivos validados: ${group.completed ? group.fileCount : 0}`);
  console.log(`  Archivos pendientes: ${group.completed ? 0 : group.fileCount}`);
  console.log(`  Archivos con incidencias: ${group.diagnosticsByFile.size}`);
  console.log(`  Incidencias: ${group.incidenceCount}`);
  console.log(`  Estado: ${group.failed ? "ERROR" : "OK"}`);

  if (group.executionError) {
    console.error(`  Error de ejecución: ${group.executionError}`);
  }

  if (group.diagnosticsByFile.size > 0) {
    console.log("  Detalle por archivo:");
    for (const [file, diagnostics] of group.diagnosticsByFile) {
      console.log(`    ${file}`);
      for (const diagnostic of diagnostics) console.log(`      ${diagnostic}`);
    }
  } else if (group.unparsedOutput) {
    console.error("  Salida del validador:");
    console.error(group.unparsedOutput);
  }
}

console.log("TOTAL:");
console.log(`  Archivos seleccionados: ${files.length}`);
console.log(`  Archivos validados: ${validatedFiles}`);
console.log(`  Archivos pendientes: ${pendingFiles}`);
console.log(`  Archivos con incidencias: ${filesWithErrors.size}`);
console.log(`  Incidencias: ${totalIncidences}`);
console.log(`  Archivos validados sin incidencias: ${validatedFiles - filesWithErrors.size}`);
console.log(`  Estado: ${failed ? "ERROR" : "OK"}`);

if (failed) process.exit(1);
