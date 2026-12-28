import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { KnowledgeGraphSchema } from "@understand-anything/core/schema";

const DEFAULT_CONFIG = {
  autoUpdate: false,
  outputLanguage: "en",
};

async function readJson(filePath, { optional = false } = {}) {
  try {
    return JSON.parse(await readFile(filePath, "utf8"));
  } catch (error) {
    if (optional && error.code === "ENOENT") return undefined;
    if (error instanceof SyntaxError) {
      throw new Error(`Invalid JSON in ${filePath}: ${error.message}`);
    }
    throw error;
  }
}

async function writeJson(filePath, value) {
  await writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

function assertObject(value, filePath) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`${filePath} must contain a JSON object`);
  }
}

function validateOptionalAssets(distDir) {
  return Promise.all(
    ["domain-graph.json", "diff-overlay.json"].map(async (fileName) => {
      const filePath = path.join(distDir, fileName);
      const value = await readJson(filePath, { optional: true });
      if (value === undefined) {
        console.log(`[demo-data] Optional asset not present: ${fileName}`);
        return;
      }

      if (fileName === "domain-graph.json") {
        const result = KnowledgeGraphSchema.safeParse(value);
        if (!result.success) {
          throw new Error(
            `Invalid ${fileName}: ${result.error.issues
              .map((issue) => `${issue.path.join(".") || "<root>"}: ${issue.message}`)
              .join("; ")}`,
          );
        }
      } else {
        assertObject(value, fileName);
        for (const key of ["changedNodeIds", "affectedNodeIds"]) {
          if (!Array.isArray(value[key]) || !value[key].every((id) => typeof id === "string" && id.trim().length > 0)) {
            throw new Error(`${fileName} must contain an array of string IDs: ${key}`);
          }
        }
      }
      console.log(`[demo-data] Included optional asset: ${fileName}`);
    }),
  );
}

/**
 * Prepare the static demo payload after Vite has copied public assets to dist.
 * Optional domain/diff files are never fabricated: they are included only when
 * the corresponding generated JSON is present in the dashboard public directory.
 */
export async function prepareDemoData(distDir) {
  const graphPath = path.join(distDir, "knowledge-graph.json");
  const graph = await readJson(graphPath);
  const graphResult = KnowledgeGraphSchema.safeParse(graph);
  if (!graphResult.success) {
    throw new Error(
      `Invalid knowledge-graph.json: ${graphResult.error.issues
        .map((issue) => `${issue.path.join(".") || "<root>"}: ${issue.message}`)
        .join("; ")}`,
    );
  }

  const existingMeta = await readJson(path.join(distDir, "meta.json"), {
    optional: true,
  });
  if (existingMeta !== undefined) assertObject(existingMeta, "meta.json");

  const fileCount = new Set(
    graph.nodes
      .filter((node) => node && node.type === "file" && typeof node.filePath === "string")
      .map((node) => node.filePath),
  ).size;

  const meta = {
    ...existingMeta,
    lastAnalyzedAt: graph.project.analyzedAt,
    gitCommitHash: graph.project.gitCommitHash,
    version: graph.version,
    analyzedFiles: fileCount,
  };
  await writeJson(path.join(distDir, "meta.json"), meta);

  const existingConfig = await readJson(path.join(distDir, "config.json"), {
    optional: true,
  });
  if (existingConfig !== undefined) assertObject(existingConfig, "config.json");
  await writeJson(path.join(distDir, "config.json"), {
    ...DEFAULT_CONFIG,
    ...existingConfig,
  });

  await validateOptionalAssets(distDir);
  console.log(
    `[demo-data] Prepared metadata and config for ${graph.project.name ?? "demo"} (${fileCount} file nodes)`,
  );
}

const invokedPath = process.argv[1]
  ? path.resolve(process.argv[1])
  : "";
if (invokedPath === fileURLToPath(import.meta.url)) {
  const distDir = path.resolve(process.argv[2] ?? "dist");
  prepareDemoData(distDir).catch((error) => {
    console.error(`[demo-data] ${error.message}`);
    process.exitCode = 1;
  });
}
