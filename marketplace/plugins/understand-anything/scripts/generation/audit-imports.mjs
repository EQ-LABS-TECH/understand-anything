#!/usr/bin/env node
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import {
  existsSync, readFileSync, readdirSync, mkdirSync, writeFileSync,
} from "node:fs";
import { dirname, extname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { TS_EXTENSIONS, collectTsImports, fileCandidates, isAuditableSourceFile, resolvePythonImport, resolveTypeScriptImport } from "./import-audit-utils.mjs";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const pluginRoot = resolve(scriptDir, "../..");
const require = createRequire(join(pluginRoot, "package.json"));
const ts = require("typescript");
const corePath = require.resolve("@understand-anything/core");
const { LanguageRegistry, PluginRegistry, TreeSitterPlugin, builtinLanguageConfigs, createIgnoreFilter } =
  await import(pathToFileURL(corePath).href);


function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const key = argv[i];
    if (!["--project-root", "--output", "--commit", "--ref"].includes(key)) {
      throw new Error(`Unknown argument: ${key}`);
    }
    if (!argv[i + 1] || argv[i + 1].startsWith("--")) throw new Error(`Missing value for ${key}`);
    args[key.slice(2)] = argv[++i];
  }
  for (const key of ["project-root", "output", "commit", "ref"]) {
    if (!args[key]) throw new Error(`Missing required argument: --${key}`);
  }
  return args;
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

function readJson(path) {
  try { return JSON.parse(readFileSync(path, "utf8")); } catch { return null; }
}

function collectWorkspacePackages(root) {
  const packages = new Map();
  const workspaceRoot = join(root, "marketplace", "plugins", "understand-anything");
  const packageDirs = [root, workspaceRoot];
  const workspaceManifest = readJson(join(workspaceRoot, "package.json"));
  if (workspaceManifest?.name) packages.set(workspaceManifest.name, { root: workspaceRoot, manifest: workspaceManifest });
  for (const parentDir of packageDirs) {
    const workspaceFile = join(parentDir, "pnpm-workspace.yaml");
    if (!existsSync(workspaceFile)) continue;
    const packagesDir = join(parentDir, "packages");
    if (!existsSync(packagesDir)) continue;
    for (const entry of readdirSync(packagesDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (!entry.isDirectory()) continue;
      const manifestPath = join(packagesDir, entry.name, "package.json");
      const manifest = readJson(manifestPath);
      if (manifest?.name) packages.set(manifest.name, { root: dirname(manifestPath), manifest });
    }
  }
  return packages;
}

function loadTsConfig(filePath, projectRoot) {
  let current = dirname(filePath);
  while (current.startsWith(projectRoot)) {
    const configPath = join(current, "tsconfig.json");
    if (existsSync(configPath)) {
      const config = ts.readConfigFile(configPath, ts.sys.readFile);
      if (!config.error) {
        const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, dirname(configPath), undefined, configPath);
        return { options: parsed.options, configPath };
      }
    }
    const parent = dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return { options: { moduleResolution: ts.ModuleResolutionKind.Bundler, allowJs: true }, configPath: null };
}


function main() {
  const args = parseArgs(process.argv.slice(2));
  const projectRoot = resolve(args["project-root"]);
  const outputPath = resolve(args.output);
  const commit = git(["rev-parse", "HEAD"], projectRoot);
  if (commit !== args.commit) throw new Error(`Requested commit ${args.commit} does not match checked-out commit ${commit}`);

  const registry = LanguageRegistry.createDefault();
  const treeSitter = new TreeSitterPlugin(builtinLanguageConfigs);
  return treeSitter.init().then(() => {
    const plugins = new PluginRegistry(registry);
    plugins.register(treeSitter);
    const ignoreFilter = createIgnoreFilter(projectRoot);
    const candidates = [];
    walk(projectRoot, projectRoot, ignoreFilter, candidates);
    const sourceFiles = candidates.filter(file =>
      isAuditableSourceFile(file.absolute, plugins.getPluginForFile(file.relativePath) !== null))
      .sort((a, b) => a.relativePath.localeCompare(b.relativePath));
    const fileSet = new Set(sourceFiles.map(file => file.relativePath));
    const workspacePackages = collectWorkspacePackages(projectRoot);
    const records = [];
    const auditedFiles = new Set();
    const configCache = new Map();

    for (const file of sourceFiles) {
      const content = readFileSync(file.absolute, "utf8");
      if (TS_EXTENSIONS.has(extname(file.absolute))) {
        auditedFiles.add(file.relativePath);
        let config = configCache.get(file.absolute);
        if (!config) {
          config = loadTsConfig(file.absolute, projectRoot);
          configCache.set(file.absolute, config);
        }
        for (const imported of collectTsImports(content, file.absolute)) {
          const resolution = resolveTypeScriptImport(imported.source, file.absolute, projectRoot, config.options, fileSet, workspacePackages);
          records.push({ file: file.relativePath, line: imported.line, source: imported.source, kind: imported.importKind, ...resolution });
        }
      } else if (extname(file.absolute) === ".py") {
        auditedFiles.add(file.relativePath);
        const analysis = plugins.analyzeFile(file.absolute, content);
        for (const imported of analysis?.imports ?? []) {
          const resolution = resolvePythonImport(imported, file.absolute, projectRoot, fileSet);
          records.push({ file: file.relativePath, line: imported.lineNumber, source: imported.source, kind: "pythonImport", ...resolution });
        }
      }
    }

    records.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line || a.source.localeCompare(b.source) || a.kind.localeCompare(b.kind));
    const counts = {
      staticImports: records.filter(x => x.kind === "staticImport").length,
      dynamicImports: records.filter(x => x.kind === "dynamicImport").length,
      commonJsRequires: records.filter(x => x.kind === "commonJsRequire").length,
      reExports: records.filter(x => x.kind === "reExport").length,
      pythonImports: records.filter(x => x.kind === "pythonImport").length,
      internalResolved: records.filter(x => x.classification === "internalResolved").length,
      external: records.filter(x => x.classification === "external").length,
      internalUnresolved: records.filter(x => x.classification === "internalUnresolved").length,
      nonCodeResources: records.filter(x => x.classification === "nonCodeResource").length,
      generatedArtifacts: records.filter(x => x.classification === "generatedArtifact").length,
    };
    const report = {
      schemaVersion: 1,
      generatedAt: new Date().toISOString(),
      projectRoot,
      ref: args.ref,
      commit,
      inventory: { sourceFiles: sourceFiles.length, filesWithImportExtraction: auditedFiles.size, workspacePackages: [...workspacePackages.keys()].sort() },
      counts,
      unresolvedCauses: Object.fromEntries([...new Set(records.filter(x => x.cause).map(x => x.cause))].sort()
        .map(cause => [cause, records.filter(x => x.cause === cause).length])),
      imports: records,
    };
    mkdirSync(dirname(outputPath), { recursive: true });
    writeFileSync(outputPath, JSON.stringify(report, null, 2) + "\n", "utf8");
    process.stdout.write(JSON.stringify({ output: outputPath, commit, ...counts }, null, 2) + "\n");
  });
}

export { collectTsImports, resolvePythonImport, resolveTypeScriptImport, fileCandidates };
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
