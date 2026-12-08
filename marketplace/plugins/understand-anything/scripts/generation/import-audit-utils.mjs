import { createRequire } from "node:module";
import { existsSync } from "node:fs";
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

export { TS_EXTENSIONS, pathInside, fileCandidates, resolveTypeScriptImport, collectTsImports, resolvePythonImport };
