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

const lint = spawnSync(
  process.execPath,
  [pnpmCli, "dlx", "markdownlint-cli2@0.24.2", ...files.map((file) => `:${file}`)],
  { encoding: "utf8", maxBuffer: 10 * 1024 * 1024 },
);

if (lint.error || lint.status !== 0) {
  if (lint.stdout) process.stdout.write(lint.stdout);
  if (lint.stderr) process.stderr.write(lint.stderr);
  console.error(lint.error?.message ?? "Markdownlint encontró errores.");
  process.exit(lint.status ?? 1);
}

console.log(`Markdownlint: ${files.length} archivos validados, 0 errores.`);
