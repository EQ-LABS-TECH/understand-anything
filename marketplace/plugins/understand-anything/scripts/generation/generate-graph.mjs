#!/usr/bin/env node
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, mkdirSync, writeFileSync } from "node:fs";
import { basename, extname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { collectWorkspacePackages, loadTsConfig, TS_EXTENSIONS, collectTsImports, resolvePythonImport, resolveTypeScriptImport } from "./import-audit-utils.mjs";

const scriptDir = fileURLToPath(new URL(".", import.meta.url));
const pluginRoot = resolve(scriptDir, "../..");
const require = createRequire(join(pluginRoot, "package.json"));
const corePath = require.resolve("@understand-anything/core");
const {
  GraphBuilder,
  LanguageRegistry,
  PluginRegistry,
  TreeSitterPlugin,
  builtinLanguageConfigs,
  createIgnoreFilter,
  resolveUaDir,
  resolveUaPath,
  assertSafeProjectPath,
  validateGraph,
} = await import(pathToFileURL(corePath).href);

function parseArgs(args) {
  const result = {};
  for (let i = 0; i < args.length; i += 1) {
    const key = args[i];
    if (!["--project-root", "--output", "--commit", "--ref"].includes(key)) {
      throw new Error(`Unknown argument: ${key}`);
    }
    if (!args[i + 1] || args[i + 1].startsWith("--")) {
      throw new Error(`Missing value for ${key}`);
    }
    result[key.slice(2)] = args[++i];
  }
  for (const key of ["project-root", "output", "commit", "ref"]) {
    if (!result[key]) throw new Error(`Missing required argument: --${key}`);
  }
  return result;
}

function git(args, cwd) {
  return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
}

function walk(directory, root, ignoreFilter, files) {
  for (const entry of readdirSync(directory, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const absolute = join(directory, entry.name);
    const relativePath = relative(root, absolute).split(sep).join("/");
    if (relativePath === ".ua" || relativePath.startsWith(".ua/")
      || relativePath === ".understand-anything" || relativePath.startsWith(".understand-anything/")) continue;
    if (ignoreFilter.isIgnored(relativePath)) continue;
    if (entry.isDirectory()) walk(absolute, root, ignoreFilter, files);
    else if (entry.isFile()) files.push({ absolute, relativePath });
  }
}

function complexity(lineCount) {
  if (lineCount > 500) return "complex";
  if (lineCount > 150) return "moderate";
  return "simple";
}

function slug(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "root";
}

const args = parseArgs(process.argv.slice(2));
const projectRoot = resolve(args["project-root"]);
const outputPath = resolve(args.output);
const uaDir = resolveUaDir(projectRoot);
const safeOutputPath = resolveUaPath(projectRoot, relative(uaDir, outputPath));
const currentCommit = git(["rev-parse", "HEAD"], projectRoot);
if (currentCommit !== args.commit) {
  throw new Error(`Requested commit ${args.commit} does not match checked-out commit ${currentCommit}`);
}
const analysisStartedAt = new Date().toISOString();

const languageRegistry = LanguageRegistry.createDefault();
const treeSitter = new TreeSitterPlugin(builtinLanguageConfigs);
await treeSitter.init();
const plugins = new PluginRegistry(languageRegistry);
plugins.register(treeSitter);
const ignoreFilter = createIgnoreFilter(projectRoot);
const candidates = [];
walk(projectRoot, projectRoot, ignoreFilter, candidates);

const sourceFiles = candidates
  .filter(file => plugins.getPluginForFile(file.relativePath) !== null)
  .sort((a, b) => a.relativePath.localeCompare(b.relativePath));

const projectName = process.env.GITHUB_REPOSITORY?.split("/").pop() || basename(projectRoot);
const builder = new GraphBuilder(projectName, currentCommit, languageRegistry);
const fileSet = new Set(sourceFiles.map(file => file.relativePath));
const analyzed = [];
const workspacePackages = collectWorkspacePackages(projectRoot);
const configCache = new Map();
const importEdgeKeys = new Set();
const importMetrics = {
  staticImports: 0,
  dynamicImports: 0,
  commonJsRequires: 0,
  reExports: 0,
  pythonImports: 0,
  internalResolved: 0,
  external: 0,
  internalUnresolved: 0,
  nonCodeResources: 0,
  generatedArtifacts: 0,
  importsEdges: 0,
};

function addResolvedImport(importerPath, imported, resolution) {
  const kindMetrics = {
    staticImport: "staticImports",
    dynamicImport: "dynamicImports",
    commonJsRequire: "commonJsRequires",
    reExport: "reExports",
    pythonImport: "pythonImports",
  };
  const classificationMetrics = {
    internalResolved: "internalResolved",
    external: "external",
    internalUnresolved: "internalUnresolved",
    nonCodeResource: "nonCodeResources",
    generatedArtifact: "generatedArtifacts",
  };
  const kindMetric = kindMetrics[imported.importKind ?? imported.kind];
  if (kindMetric) importMetrics[kindMetric] += 1;
  const classificationMetric = classificationMetrics[resolution.classification];
  if (classificationMetric) importMetrics[classificationMetric] += 1;

  if (resolution.classification !== "internalResolved" || !resolution.resolvedPath) return;
  const targetPath = resolution.resolvedPath.split(sep).join("/");
  if (!fileSet.has(targetPath)) return;
  const edgeKey = `${importerPath}\0${targetPath}`;
  if (importEdgeKeys.has(edgeKey)) return;
  importEdgeKeys.add(edgeKey);
  builder.addImportEdge(importerPath, targetPath);
  importMetrics.importsEdges += 1;
}

for (const file of sourceFiles) {
  const safeSourcePath = assertSafeProjectPath(projectRoot, file.absolute);
  const content = readFileSync(safeSourcePath, "utf8");
  const analysis = plugins.analyzeFile(file.absolute, content);
  if (!analysis) continue;
  const language = plugins.getLanguageForFile(file.relativePath) ?? "unknown";
  const lines = content.split(/\r?\n/).length;
  const summaries = {};
  for (const fn of analysis.functions) summaries[fn.qualifiedName ?? fn.name] = `Function ${fn.name} declared in ${file.relativePath}`;
  for (const cls of analysis.classes) summaries[cls.qualifiedName ?? cls.name] = `Type ${cls.name} declared in ${file.relativePath}`;

  builder.addFileWithAnalysis(file.relativePath, analysis, {
    summary: `Source file ${file.relativePath}`,
    fileSummary: `Source file ${file.relativePath}; ${analysis.functions.length} functions and ${analysis.classes.length} types`,
    summaries,
    tags: [language, "source"],
    complexity: complexity(lines),
  });
  analyzed.push({ ...file, content });

  if (TS_EXTENSIONS.has(extname(file.absolute))) {
    let config = configCache.get(file.absolute);
    if (!config) {
      config = loadTsConfig(file.absolute, projectRoot);
      configCache.set(file.absolute, config);
    }
    for (const imported of collectTsImports(content, file.absolute)) {
      const resolution = resolveTypeScriptImport(
        imported.source,
        file.absolute,
        projectRoot,
        config.options,
        fileSet,
        workspacePackages,
      );
      addResolvedImport(file.relativePath, imported, resolution);
    }
  } else if (extname(file.absolute) === ".py") {
    for (const imported of analysis.imports ?? []) {
      const resolution = resolvePythonImport(imported, file.absolute, projectRoot, fileSet);
      addResolvedImport(file.relativePath, { ...imported, importKind: "pythonImport" }, resolution);
    }
  }
}

const graph = builder.build();
graph.project.description = "Deterministic structural graph generated by the Understand Anything Core analyzer.";
graph.project.analyzedAt = analysisStartedAt;
graph.project.gitCommitHash = currentCommit;

const fileNodes = graph.nodes.filter(node => node.type === "file");
const grouped = new Map();
for (const node of fileNodes) {
  const directory = node.filePath.includes("/") ? node.filePath.split("/")[0] : "root";
  if (!grouped.has(directory)) grouped.set(directory, []);
  grouped.get(directory).push(node.id);
}
graph.layers = [...grouped.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([name, nodeIds]) => ({
  id: `layer:${slug(name)}`,
  name,
  description: `Source files under ${name}`,
  nodeIds,
}));
graph.tour = graph.layers.slice(0, 10).map((layer, index) => ({
  order: index + 1,
  title: `Explore ${layer.name}`,
  description: `Inspect the source files and structural relationships in ${layer.name}`,
  nodeIds: layer.nodeIds.slice(0, 12),
}));

const validation = validateGraph(graph);
if (!validation.success) throw new Error(`Generated graph is invalid: ${validation.fatal ?? "unknown validation error"}`);

mkdirSync(resolve(safeOutputPath, ".."), { recursive: true });
const verifiedOutputPath = resolveUaPath(projectRoot, relative(uaDir, safeOutputPath));
writeFileSync(verifiedOutputPath, JSON.stringify(graph, null, 2) + "\n", "utf8");
process.stdout.write(JSON.stringify({
  project: projectName,
  ref: args.ref,
  commit: currentCommit,
  analyzedFiles: analyzed.length,
  nodes: graph.nodes.length,
  edges: graph.edges.length,
  layers: graph.layers.length,
  tourSteps: graph.tour.length,
  imports: importMetrics,
  output: verifiedOutputPath,
}, null, 2) + "\n");
