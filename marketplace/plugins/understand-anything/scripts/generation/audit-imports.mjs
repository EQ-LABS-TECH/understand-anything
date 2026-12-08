#!/usr/bin/env node
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import {
  existsSync, readFileSync, readdirSync, mkdirSync, writeFileSync,
} from "node:fs";
import { basename, dirname, extname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const pluginRoot = resolve(scriptDir, "../..");
const require = createRequire(join(pluginRoot, "package.json"));
const ts = require("typescript");
const corePath = require.resolve("@understand-anything/core");
const { LanguageRegistry, PluginRegistry, TreeSitterPlugin, builtinLanguageConfigs, createIgnoreFilter } =
  await import(pathToFileURL(corePath).href);

const SOURCE_EXTENSIONS = new Set([
  ".ts", ".tsx", ".mts", ".cts", ".js", ".jsx", ".mjs", ".cjs", ".py",
]);
const TS_EXTENSIONS = new Set([".ts", ".tsx", ".mts", ".cts", ".js", ".jsx", ".mjs", ".cjs"]);
const RESOLUTION_EXTENSIONS = [
  ".ts", ".tsx", ".mts", ".cts", ".js", ".jsx", ".mjs", ".cjs",
  ".json", ".py",
];

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const key = argv[i];
    if (!["--project-root", "--output", "--commit", "--ref"].includes(key)) {
      throw new Error(\`Unknown argument: \${key}\`);
    }
    if (!argv[i + 1] || argv[i + 1].startsWith("--")) throw new Error(\`Missing value for \${key}\`);
    args[key.slice(2)] = argv[++i];
  }
  for (const key of ["project-root", "output", "commit", "ref"]) {
    if (!args[key]) throw new Error(\`Missing required argument: --\${key}\`);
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

function pathInside(root, path) {
  const rel = relative(root, path);
  return rel === "" || (!rel.startsWith("..") && !isAbsolute(rel));
}

function fileCandidates(basePath) {
  const candidates = [];
  if (extname(basePath)) candidates.push(basePath);
  else {
    for (const extension of RESOLUTION_EXTENSIONS) candidates.push(basePath + extension);
    for (const extension of RESOLUTION_EXTENSIONS) candidates.push(join(basePath, "index" + extension));
  }
  return candidates;
}

function resolveTypeScriptImport(source, importer, projectRoot, options, fileSet, workspacePackages) {
  const result = ts.resolveModuleName(source, importer, options, ts.sys).resolvedModule;
  let resolvedPath = result?.resolvedFileName ? resolve(result.resolvedFileName) : null;

  if (!resolvedPath && (source.startsWith(".") || source.startsWith("/"))) {
    const base = source.startsWith("/") ? resolve(projectRoot, "." + source) : resolve(dirname(importer), source);
    resolvedPath = fileCandidates(base).find(candidate => existsSync(candidate)) ?? null;
  }

  if (resolvedPath && pathInside(projectRoot, resolvedPath)) {
    const relativePath = relative(projectRoot, resolvedPath).split(sep).join("/");
    if (fileSet.has(relativePath)) return { classification: "internalResolved", resolvedPath: relativePath, cause: null };
    return { classification: "internalUnresolved", resolvedPath: relativePath, cause: "resolved_target_not_in_inventory" };
  }

  const workspaceName = source.startsWith("@")
    ? source.split("/").slice(0, 2).join("/")
    : source.split("/")[0];
  if (workspacePackages.has(workspaceName)) {
    const pkg = workspacePackages.get(workspaceName);
    const packageTarget = pkg.manifest.exports?.["."]?.import
      ?? pkg.manifest.exports?.["."]?.default
      ?? pkg.manifest.exports?.["."]
      ?? pkg.manifest.module
      ?? pkg.manifest.main
      ?? pkg.manifest.types;
    if (typeof packageTarget === "string") {
      const candidate = resolve(pkg.root, packageTarget);
      const found = fileCandidates(candidate).find(path => existsSync(path));
      if (found && pathInside(projectRoot, found)) {
        const relativePath = relative(projectRoot, found).split(sep).join("/");
        if (fileSet.has(relativePath)) return { classification: "internalResolved", resolvedPath: relativePath, cause: null };
      }
    }
    return { classification: "internalUnresolved", resolvedPath: null, cause: "workspace_package_unresolved" };
  }

  if (source.startsWith(".") || source.startsWith("/")) {
    const base = source.startsWith("/") ? resolve(projectRoot, "." + source) : resolve(dirname(importer), source);
    const directoryIndex = !extname(base) && RESOLUTION_EXTENSIONS.some(extension => existsSync(join(base, "index" + extension)));
    const missingExtension = !extname(base) && RESOLUTION_EXTENSIONS.some(extension => existsSync(base + extension));
    return {
      classification: "internalUnresolved",
      resolvedPath: null,
      cause: directoryIndex ? "directory_index_not_in_inventory"
        : missingExtension ? "extension_candidate_not_in_inventory" : "unresolved_local",
    };
  }
  return { classification: "external", resolvedPath: null, cause: "external_package" };
}

function collectTsImports(sourceText, filePath) {
  const kind = filePath.endsWith(".tsx") || filePath.endsWith(".jsx") ? ts.ScriptKind.TSX
    : filePath.endsWith(".js") || filePath.endsWith(".mjs") || filePath.endsWith(".cjs") ? ts.ScriptKind.JS
      : ts.ScriptKind.TS;
  const sourceFile = ts.createSourceFile(filePath, sourceText, ts.ScriptTarget.Latest, true, kind);
  const imports = [];
  const add = (source, node, importKind) => {
    if (typeof source !== "string") return;
    const { line } = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile));
    imports.push({ source, line: line + 1, importKind });
  };
  const visit = node => {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      add(node.moduleSpecifier.text, node, "staticImport");
    } else if (ts.isExportDeclaration(node) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
      add(node.moduleSpecifier.text, node, "reExport");
    } else if (ts.isCallExpression(node) && node.arguments.length > 0 && ts.isStringLiteralLike(node.arguments[0])) {
      if (node.expression.kind === ts.SyntaxKind.ImportKeyword) add(node.arguments[0].text, node, "dynamicImport");
      else if (ts.isIdentifier(node.expression) && node.expression.text === "require") add(node.arguments[0].text, node, "commonJsRequire");
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return imports;
}

function resolvePythonImport(record, importer, projectRoot, fileSet) {
  const source = record.source;
  const importerDir = dirname(importer);
  const relativeLevel = (source.match(/^\.+/)?.[0].length ?? 0);
  let moduleName = source.replace(/^\.+/, "");
  let base;
  if (relativeLevel > 0) {
    base = importerDir;
    for (let i = 1; i < relativeLevel; i += 1) base = dirname(base);
  } else {
    base = projectRoot;
  }
  const modulePath = moduleName ? moduleName.split(".").join("/") : "";
  const targetBase = resolve(base, modulePath);
  const candidates = moduleName
    ? [targetBase + ".py", join(targetBase, "__init__.py")]
    : [join(targetBase, "__init__.py")];
  let found = candidates.find(candidate => existsSync(candidate));
  if (!found && record.specifiers?.length && record.specifiers[0] !== "*") {
    const submoduleBase = resolve(targetBase, record.specifiers[0]);
    found = [submoduleBase + ".py", join(submoduleBase, "__init__.py")].find(candidate => existsSync(candidate));
  }
  if (found && pathInside(projectRoot, found)) {
    const relativePath = relative(projectRoot, found).split(sep).join("/");
    if (fileSet.has(relativePath)) return { classification: "internalResolved", resolvedPath: relativePath, cause: null };
    return { classification: "internalUnresolved", resolvedPath: relativePath, cause: "resolved_target_not_in_inventory" };
  }
  if (relativeLevel > 0) return { classification: "internalUnresolved", resolvedPath: null, cause: "unresolved_local" };
  const topLevel = moduleName.split(".")[0];
  const localCandidate = resolve(projectRoot, topLevel);
  if (existsSync(localCandidate)) return { classification: "internalUnresolved", resolvedPath: null, cause: "unresolved_local" };
  return { classification: "external", resolvedPath: null, cause: "external_package" };
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const projectRoot = resolve(args["project-root"]);
  const outputPath = resolve(args.output);
  const commit = git(["rev-parse", "HEAD"], projectRoot);
  if (commit !== args.commit) throw new Error(\`Requested commit \${args.commit} does not match checked-out commit \${commit}\`);

  const registry = LanguageRegistry.createDefault();
  const treeSitter = new TreeSitterPlugin(builtinLanguageConfigs);
  return treeSitter.init().then(() => {
    const plugins = new PluginRegistry(registry);
    plugins.register(treeSitter);
    const ignoreFilter = createIgnoreFilter(projectRoot);
    const candidates = [];
    walk(projectRoot, projectRoot, ignoreFilter, candidates);
    const sourceFiles = candidates.filter(file => plugins.getPluginForFile(file.relativePath) !== null)
      .sort((a, b) => a.relativePath.localeCompare(b.relativePath));
    const fileSet = new Set(sourceFiles.map(file => file.relativePath));
    const workspacePackages = collectWorkspacePackages(projectRoot);
    const records = [];
    const configCache = new Map();

    for (const file of sourceFiles) {
      const content = readFileSync(file.absolute, "utf8");
      if (TS_EXTENSIONS.has(extname(file.absolute))) {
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
    };
    const report = {
      schemaVersion: 1,
      generatedAt: new Date().toISOString(),
      projectRoot,
      ref: args.ref,
      commit,
      inventory: { sourceFiles: sourceFiles.length, filesWithImportExtraction: records.length > 0 ? [...new Set(records.map(record => record.file))].length : 0, workspacePackages: [...workspacePackages.keys()].sort() },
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
