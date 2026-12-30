import { createRequire } from "node:module";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { assertNoSymlinkComponents } from "../../hooks/ua-data-path.mjs";
import { dirname, extname, isAbsolute, join, relative, resolve, sep } from "node:path";

const require = createRequire(import.meta.url);
const ts = require("typescript");

const TS_EXTENSIONS = new Set([".ts", ".tsx", ".mts", ".cts", ".js", ".jsx", ".mjs", ".cjs"]);
const RESOLUTION_EXTENSIONS = [
  ".ts", ".tsx", ".mts", ".cts", ".js", ".jsx", ".mjs", ".cjs",
  ".json", ".py",
];

function pathInside(root, path) {
  const rel = relative(root, path);
  return rel === "" || (!rel.startsWith("..") && !isAbsolute(rel));
}

function isAuditableSourceFile(filePath, hasLanguagePlugin) {
  return TS_EXTENSIONS.has(extname(filePath)) || hasLanguagePlugin;
}

function normalizedRelative(root, path) {
  return relative(root, path).split(sep).join("/");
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

function packageNameForSource(source) {
  if (source.startsWith(".") || source.startsWith("/") || source.startsWith("node:")) return null;
  const parts = source.split("/");
  return source.startsWith("@") ? parts.slice(0, 2).join("/") : parts[0];
}

function selectExportTarget(value) {
  if (typeof value === "string") return value;
  if (!value || typeof value !== "object") return null;
  for (const condition of ["types", "import", "node", "default", "require"]) {
    const target = selectExportTarget(value[condition]);
    if (target) return target;
  }
  return null;
}

function sourceCandidatesForTarget(packageRoot, target) {
  const absolute = resolve(packageRoot, target);
  const candidates = [...fileCandidates(absolute)];

  // Workspace package exports usually point to generated dist files. Map only
  // conventional dist -> src layouts, and only accept a source file that exists.
  const packageRelative = relative(packageRoot, absolute);
  const parts = packageRelative.split(sep);
  if (parts[0] === "dist") {
    const sourceRelative = join("src", ...parts.slice(1));
    const sourceBase = resolve(packageRoot, sourceRelative);
    const declarationFile = sourceBase.endsWith(".d.ts");
    const extension = declarationFile ? ".d.ts" : extname(sourceBase);
    const stem = declarationFile ? sourceBase.slice(0, -5) : sourceBase.slice(0, -extension.length);
    const sourceExtensions = declarationFile || extension === ".js" || extension === ".mjs"
      ? [".ts", ".tsx", ".mts", ".js", ".jsx", ".mjs"]
      : [extension];
    for (const sourceExtension of sourceExtensions) candidates.push(stem + sourceExtension);
    if (!extension || extension === ".js" || extension === ".mjs") {
      candidates.push(join(sourceBase.replace(/\.(?:js|mjs)$/, ""), "index.ts"));
    }
  }
  return [...new Set(candidates)];
}

function resolveWorkspaceExport(source, projectRoot, workspacePackages, fileSet) {
  const packageName = packageNameForSource(source);
  const pkg = packageName ? workspacePackages.get(packageName) : null;
  if (!pkg) return null;

  const subpath = source.slice(packageName.length);
  const exportKey = subpath ? `.${subpath}` : ".";
  const exports = pkg.manifest.exports;
  let target = exports && Object.hasOwn(exports, exportKey)
    ? selectExportTarget(exports[exportKey])
    : null;

  if (!target && !subpath) {
    target = selectExportTarget(pkg.manifest.types)
      ?? selectExportTarget(pkg.manifest.typings)
      ?? selectExportTarget(pkg.manifest.module)
      ?? selectExportTarget(pkg.manifest.main);
  }
  if (!target || isAbsolute(target)) {
    return { classification: "internalUnresolved", resolvedPath: null, cause: "workspace_package_unresolved" };
  }

  // Package manifests commonly use "dist/index.d.ts" rather than "./dist/index.d.ts".
  // Normalize the target and reject paths that escape the workspace package root.
  const absoluteTarget = resolve(pkg.root, target);
  if (!pathInside(pkg.root, absoluteTarget)) {
    return { classification: "internalUnresolved", resolvedPath: null, cause: "workspace_package_unresolved" };
  }
  const normalizedTarget = `./${relative(pkg.root, absoluteTarget).split(sep).join("/")}`;
  const found = sourceCandidatesForTarget(pkg.root, normalizedTarget)
    .find(candidate => existsSync(candidate) && pathInside(projectRoot, candidate)
      && fileSet.has(normalizedRelative(projectRoot, candidate)));
  if (found) {
    return { classification: "internalResolved", resolvedPath: normalizedRelative(projectRoot, found), cause: null };
  }
  return { classification: "internalUnresolved", resolvedPath: null, cause: "workspace_package_unresolved" };
}

function resolveGeneratedWorkspaceTarget(resolvedPath, projectRoot, workspacePackages, fileSet) {
  for (const pkg of workspacePackages.values()) {
    if (!pathInside(pkg.root, resolvedPath)) continue;
    const packageRelative = relative(pkg.root, resolvedPath).split(sep).join("/");
    const found = sourceCandidatesForTarget(pkg.root, `./${packageRelative}`)
      .find(candidate => existsSync(candidate) && pathInside(projectRoot, candidate)
        && fileSet.has(normalizedRelative(projectRoot, candidate)));
    if (found) {
      return { classification: "internalResolved", resolvedPath: normalizedRelative(projectRoot, found), cause: null };
    }
  }
  return null;
}

function resolveTypeScriptImport(source, importer, projectRoot, options, fileSet, workspacePackages) {
  const result = ts.resolveModuleName(source, importer, options, ts.sys).resolvedModule;
  let resolvedPath = result?.resolvedFileName ? resolve(result.resolvedFileName) : null;

  // TypeScript can resolve package declarations through pnpm's node_modules
  // symlinks. These are dependencies, not files belonging to the source graph.
  if (resolvedPath && /(^|[\\/])node_modules([\\/]|$)/i.test(resolvedPath)) {
    return { classification: "external", resolvedPath: null, cause: "external_package" };
  }

  if (resolvedPath && pathInside(projectRoot, resolvedPath)) {
    const relativePath = normalizedRelative(projectRoot, resolvedPath);
    if (fileSet.has(relativePath)) return { classification: "internalResolved", resolvedPath: relativePath, cause: null };

    const workspaceResolution = resolveWorkspaceExport(source, projectRoot, workspacePackages, fileSet);
    if (workspaceResolution) return workspaceResolution;
    const generatedSource = resolveGeneratedWorkspaceTarget(resolvedPath, projectRoot, workspacePackages, fileSet);
    if (generatedSource) return generatedSource;

    if (/\.(?:css|scss|sass|less|svg|png|jpe?g|gif|webp)$/i.test(resolvedPath)) {
      return { classification: "nonCodeResource", resolvedPath: relativePath, cause: "non_code_resource" };
    }
    if (/(^|[\\/])dist([\\/]|$)/i.test(resolvedPath)) {
      return { classification: "generatedArtifact", resolvedPath: relativePath, cause: "generated_artifact_excluded" };
    }
    return { classification: "internalUnresolved", resolvedPath: relativePath, cause: "resolved_target_not_in_inventory" };
  }

  const workspaceResolution = resolveWorkspaceExport(source, projectRoot, workspacePackages, fileSet);
  if (workspaceResolution) return workspaceResolution;

  if (source.startsWith(".") || source.startsWith("/")) {
    const base = source.startsWith("/") ? resolve(projectRoot, "." + source) : resolve(dirname(importer), source);
    if (pathInside(projectRoot, base) && existsSync(base)
      && /\.(?:css|scss|sass|less|svg|png|jpe?g|gif|webp)$/i.test(base)) {
      return {
        classification: "nonCodeResource",
        resolvedPath: normalizedRelative(projectRoot, base),
        cause: "non_code_resource",
      };
    }
    const localCandidate = fileCandidates(base).find(candidate =>
      existsSync(candidate) && pathInside(projectRoot, candidate)
        && fileSet.has(normalizedRelative(projectRoot, candidate)));
    if (localCandidate) {
      return {
        classification: "internalResolved",
        resolvedPath: normalizedRelative(projectRoot, localCandidate),
        cause: null,
      };
    }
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
    } else if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference)
      && node.moduleReference.expression && ts.isStringLiteralLike(node.moduleReference.expression)) {
      add(node.moduleReference.expression.text, node, "commonJsImportEquals");
    } else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)
      && ts.isStringLiteral(node.argument.literal)) {
      add(node.argument.literal.text, node, "typeImport");
    } else if (ts.isCallExpression(node) && node.arguments.length > 0 && ts.isStringLiteralLike(node.arguments[0])) {
      if (node.expression.kind === ts.SyntaxKind.ImportKeyword) add(node.arguments[0].text, node, "dynamicImport");
      else if (ts.isIdentifier(node.expression) && node.expression.text === "require") add(node.arguments[0].text, node, "commonJsRequire");
      else if (ts.isPropertyAccessExpression(node.expression)
        && ts.isIdentifier(node.expression.expression) && ts.isIdentifier(node.expression.name)) {
        const owner = node.expression.expression.text;
        const method = node.expression.name.text;
        if (owner === "require" && method === "resolve") add(node.arguments[0].text, node, "commonJsResolve");
        else if (owner === "module" && method === "require") add(node.arguments[0].text, node, "commonJsModuleRequire");
      }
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
    const relativePath = normalizedRelative(projectRoot, found);
    if (fileSet.has(relativePath)) return { classification: "internalResolved", resolvedPath: relativePath, cause: null };
    return { classification: "internalUnresolved", resolvedPath: relativePath, cause: "resolved_target_not_in_inventory" };
  }
  if (relativeLevel > 0) return { classification: "internalUnresolved", resolvedPath: null, cause: "unresolved_local" };
  const topLevel = moduleName.split(".")[0];
  const localCandidate = resolve(projectRoot, topLevel);
  if (existsSync(localCandidate)) return { classification: "internalUnresolved", resolvedPath: null, cause: "unresolved_local" };
  return { classification: "external", resolvedPath: null, cause: "external_package" };
}


function readJson(path) {
  try { return JSON.parse(readFileSync(assertNoSymlinkComponents(path), "utf8")); } catch (error) {
    if (/symbolic links are not allowed|escapes the project/.test(error.message)) throw error;
    return null;
  }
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
    const safePackagesDir = assertNoSymlinkComponents(packagesDir);
    if (!existsSync(safePackagesDir)) continue;
    for (const entry of readdirSync(safePackagesDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (!entry.isDirectory()) continue;
      const manifestPath = join(safePackagesDir, entry.name, "package.json");
      const manifest = readJson(manifestPath);
      if (manifest?.name) packages.set(manifest.name, { root: dirname(manifestPath), manifest });
    }
  }
  return packages;
}

function loadTsConfig(filePath, projectRoot) {
  let current = dirname(filePath);
  while (current.startsWith(projectRoot)) {
    const configPath = ["tsconfig.json", "jsconfig.json"].map(name => join(current, name)).find(existsSync);
    if (configPath) {
      const safeConfigPath = assertNoSymlinkComponents(configPath);
      const config = ts.readConfigFile(safeConfigPath, ts.sys.readFile);
      if (!config.error) {
        const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, dirname(configPath), undefined, configPath);
        return { options: { allowJs: true, ...parsed.options }, configPath };
      }
    }
    const parent = dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return { options: { moduleResolution: ts.ModuleResolutionKind.Bundler, allowJs: true }, configPath: null };
}

export {
  collectWorkspacePackages, loadTsConfig, TS_EXTENSIONS, pathInside, isAuditableSourceFile, fileCandidates, resolveTypeScriptImport,
  collectTsImports, resolvePythonImport, resolveWorkspaceExport, resolveGeneratedWorkspaceTarget,
};
