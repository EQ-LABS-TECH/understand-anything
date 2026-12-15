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
  console.log("No hay archivos Markdown versionados para validar.");
  process.exit(0);
}

const pnpmCli = process.env.npm_execpath;
if (!pnpmCli) {
  console.error("Ejecuta este validador mediante 'pnpm lint:md' para localizar pnpm.");
  process.exit(1);
}

const batchSize = 20;
for (let start = 0; start < files.length; start += batchSize) {
  const batch = files.slice(start, start + batchSize);
  console.log(`\nMarkdownlint: archivos ${start + 1}-${start + batch.length} de ${files.length}`);

  const lint = spawnSync(
    process.execPath,
    [pnpmCli, "dlx", "markdownlint-cli2@0.24.2", ...batch.map((file) => `:${file}`)],
    { stdio: "inherit" },
  );

  if (lint.error || lint.status !== 0) {
    console.error(lint.error?.message ?? `Markdownlint falló en el lote ${start + 1}-${start + batch.length}.`);
    process.exit(lint.status ?? 1);
  }
}

console.log(`\nMarkdownlint completado: ${files.length} archivos validados.`);
