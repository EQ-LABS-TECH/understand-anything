import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const results = path.resolve(process.env.TEMP, "understand-anything-poc", "results");
const outputDir = path.join(results, "tp-monorepo-dashboard", ".ua");
const outputFile = path.join(outputDir, "knowledge-graph.json");

const readJson = (name) =>
  JSON.parse(fs.readFileSync(path.join(results, name), "utf8"));

const scan = readJson("tp-monorepo-scan.json");
const imports = readJson("tp-monorepo-import-map.json");
const python = readJson("tp-monorepo-python-core-output-v4-entities.json");
const structure = readJson("tp-monorepo-structure-output-callgraph-v4-coordinate-fix.json");

const schemaPath = path.resolve(
  process.cwd(),
  "packages/core/dist/schema.js"
);
const { validateGraph } = await import(pathToFileURL(schemaPath).href);

const nodes = [];
const edges = [];
const nodeIds = new Set();
const edgeIds = new Set();
const fileNodes = new Map();
const symbolsByFile = new Map();
const counters = {
  files: 0,
  functions: 0,
  classes: 0,
  imports: 0,
  contains: 0,
  exports: 0,
  calls: 0,
  unresolvedImports: 0,
  unresolvedCalls: 0,
  unresolvedExports: 0
};

const normalize = (value) =>
  String(value ?? "").replaceAll("\\", "/").replace(/^\.\/+/, "");

const addNode = (node) => {
  if (nodeIds.has(node.id)) return false;
  nodeIds.add(node.id);
  nodes.push(node);
  return true;
};

const addEdge = (source, target, type, weight = 1, description) => {
  if (!nodeIds.has(source) || !nodeIds.has(target)) return false;
  const key = `${source}|${target}|${type}`;
  if (edgeIds.has(key)) return false;
  edgeIds.add(key);
  edges.push({
    source,
    target,
    type,
    direction: "forward",
    weight,
    ...(description ? { description } : {})
  });
  return true;
};

const lineRange = (item) => {
  const start = Number(item?.startLine ?? item?.lineRange?.[0]);
  const end = Number(item?.endLine ?? item?.lineRange?.[1] ?? start);
  if (!Number.isInteger(start) || start < 1) return undefined;
  return [start, Math.max(start, Number.isInteger(end) ? end : start)];
};

const baseNode = (id, type, name, filePath, summary, tags, range) => ({
  id,
  type,
  name: String(name || filePath || id),
  filePath,
  ...(range ? { lineRange: range } : {}),
  summary,
  tags: [...new Set(tags.filter(Boolean))],
  complexity: "moderate"
});

// 1. Archivo nodes: inventario completo.
for (const file of scan.files ?? []) {
  const filePath = normalize(file.path);
  if (!filePath) continue;

  const id = `file:${filePath}`;
  const language = file.language || "unknown";
  const category = file.fileCategory || "unknown";

  if (addNode(baseNode(
    id,
    "file",
    path.posix.basename(filePath),
    filePath,
    `${filePath} — ${file.sizeLines ?? 0} líneas; categoría ${category}; lenguaje ${language}.`,
    [language, category],
    undefined
  ))) {
    fileNodes.set(filePath, id);
    counters.files++;
  }
}

// 2. Combinar análisis Python y estructural por ruta.
const analyses = new Map();

for (const item of python.results ?? []) {
  analyses.set(normalize(item.path), {
    ...item,
    functions: [...(item.functions ?? [])],
    classes: [...(item.classes ?? [])],
    exports: [...(item.exports ?? [])],
    callGraph: [...(item.callGraph ?? [])]
  });
}

for (const item of structure.results ?? []) {
  const filePath = normalize(item.path);
  const current = analyses.get(filePath) ?? {
    ...item,
    functions: [],
    classes: [],
    exports: [],
    callGraph: []
  };

  const classKeys = new Set(
    current.classes.map((x) => `${x.name}:${x.startLine ?? x.lineRange?.[0] ?? ""}`)
  );

  for (const cls of item.classes ?? []) {
    const key = `${cls.name}:${cls.startLine ?? cls.lineRange?.[0] ?? ""}`;
    if (!classKeys.has(key)) current.classes.push(cls);
  }

  const exportKeys = new Set(
    current.exports.map((x) => `${x.name}:${x.line ?? x.lineNumber ?? ""}`)
  );

  for (const exp of item.exports ?? []) {
    const key = `${exp.name}:${exp.line ?? exp.lineNumber ?? ""}`;
    if (!exportKeys.has(key)) current.exports.push(exp);
  }

  current.callGraph.push(...(item.callGraph ?? []));
  analyses.set(filePath, current);
}

// 3. Nodos de funciones y clases.
for (const [filePath, analysis] of analyses) {
  const fileId = fileNodes.get(filePath);
  if (!fileId) continue;

  const symbols = [];
  const functionLookup = new Map();
  const classLookup = new Map();

  for (const fn of analysis.functions ?? []) {
    const name = fn.name;
    if (!name) continue;

    const range = lineRange(fn);
    const qualifiedName = fn.qualifiedName || name;
    const id = `function:${filePath}#${qualifiedName}@${range?.[0] ?? 0}`;

    if (!addNode(baseNode(
      id,
      "function",
      name,
      filePath,
      `Función ${qualifiedName} en ${filePath}.`,
      ["function", analysis.language || "unknown"],
      range
    ))) continue;

    const symbol = { id, name, qualifiedName, range, type: "function" };
    symbols.push(symbol);
    counters.functions++;
    addEdge(fileId, id, "contains", 1, "La función está definida en este archivo.");
    functionLookup.set(qualifiedName, [...(functionLookup.get(qualifiedName) ?? []), symbol]);
    functionLookup.set(name, [...(functionLookup.get(name) ?? []), symbol]);
  }

  for (const cls of analysis.classes ?? []) {
    const name = cls.name;
    if (!name) continue;

    const range = lineRange(cls);
    const qualifiedName = cls.qualifiedName || name;
    const id = `class:${filePath}#${qualifiedName}@${range?.[0] ?? 0}`;

    if (!addNode(baseNode(
      id,
      "class",
      name,
      filePath,
      `Clase ${qualifiedName} en ${filePath}.`,
      ["class", analysis.language || "unknown"],
      range
    ))) continue;

    const symbol = { id, name, qualifiedName, range, type: "class" };
    symbols.push(symbol);
    counters.classes++;
    addEdge(fileId, id, "contains", 1, "La clase está definida en este archivo.");
    classLookup.set(name, [...(classLookup.get(name) ?? []), symbol]);
    classLookup.set(qualifiedName, [...(classLookup.get(qualifiedName) ?? []), symbol]);
  }

  symbolsByFile.set(filePath, { symbols, functionLookup, classLookup, analysis });
}

// 4. Relaciones imports del mapa global.
for (const [sourceRaw, targets] of Object.entries(imports.importMap ?? {})) {
  const source = fileNodes.get(normalize(sourceRaw));
  if (!source) {
    counters.unresolvedImports += Array.isArray(targets) ? targets.length : 0;
    continue;
  }

  for (const targetRaw of targets ?? []) {
    const target = fileNodes.get(normalize(targetRaw));
    if (!target) {
      counters.unresolvedImports++;
      continue;
    }

    if (addEdge(source, target, "imports", 1, "Dependencia detectada por el mapa de imports.")) {
      counters.imports++;
    }
  }
}

// 5. Relaciones exports cuando el símbolo coincide con una definición.
for (const [filePath, data] of symbolsByFile) {
  const fileId = fileNodes.get(filePath);

  for (const exp of data.analysis.exports ?? []) {
    const candidates = data.symbols.filter((symbol) => symbol.name === exp.name);

    if (candidates.length !== 1) {
      counters.unresolvedExports++;
      continue;
    }

    if (addEdge(fileId, candidates[0].id, "exports", 1, "Símbolo exportado por el archivo.")) {
      counters.exports++;
    }
  }
}

// 6. Relaciones calls solo con resolución única dentro del mismo archivo.
for (const [filePath, data] of symbolsByFile) {
  const { symbols, functionLookup, analysis } = data;

  for (const call of analysis.callGraph ?? []) {
    const callerName = call.callerQualifiedName || call.caller;
    const callerCandidates = functionLookup.get(callerName) ?? [];

    const callerUnique = [...new Map(
      callerCandidates.map((x) => [x.id, x])
    ).values()];

    const expression = String(call.calleeExpression || call.callee || "");
    const calleeName = expression.split(".").at(-1);
    const targetCandidates = functionLookup.get(calleeName) ?? [];

    const targetUnique = [...new Map(
      targetCandidates.map((x) => [x.id, x])
    ).values()];

    if (callerUnique.length !== 1 || targetUnique.length !== 1) {
      counters.unresolvedCalls++;
      continue;
    }

    const caller = callerUnique[0];
    const target = targetUnique[0];

    if (addEdge(
      caller.id,
      target.id,
      "calls",
      0.7,
      `Llamada detectada en la línea ${call.lineNumber ?? "desconocida"}.`
    )) {
      counters.calls++;
    }
  }
}

// 7. Metadatos y validación nativa.
const languages = [...new Set(
  (scan.files ?? [])
    .map((x) => x.language)
    .filter((x) => x && !["unknown", "config"].includes(x.toLowerCase()))
)].sort();

const graph = {
  version: "1.0.0",
  kind: "codebase",
  project: {
    name: "TP-MONOREPO",
    languages,
    frameworks: [],
    description: "Grafo de arquitectura generado a partir del inventario, mapa de imports y análisis estructurales del repositorio TP-MONOREPO.",
    analyzedAt: new Date().toISOString(),
    gitCommitHash: "9f975b4accef09fba418752a027c5af271fd8d61"
  },
  nodes,
  edges,
  layers: [],
  tour: []
};

const validation = validateGraph(graph);

console.log("=== VALIDACIÓN NATIVA ===");
console.log("Success:", validation.success);
console.log("Validation keys:", Object.keys(validation).join(", "));
console.log("Issues:", validation.issues?.length ?? 0);
console.log("Fatal:", validation.fatal ?? "ninguno");

if (!validation.success) {
  for (const issue of (validation.issues ?? []).slice(0, 20)) {
    console.log(issue.message);
  }
  process.exit(1);
}

const dropped = (validation.issues ?? []).filter((x) => x.level === "dropped");
if (dropped.length) {
  console.log("Elementos descartados por validación:", dropped.length);
  for (const issue of dropped.slice(0, 10)) console.log(issue.message);
  process.exit(1);
}

fs.mkdirSync(outputDir, { recursive: true });
fs.writeFileSync(outputFile, JSON.stringify(graph, null, 2), "utf8");

console.log("\n=== GRAFO GENERADO ===");
console.log("Archivo:", outputFile);
console.log("Nodos:", nodes.length);
console.log("Aristas:", edges.length);
console.log("Archivos:", counters.files);
console.log("Funciones:", counters.functions);
console.log("Clases:", counters.classes);
console.log("Imports:", counters.imports);
console.log("Contains:", counters.contains);
console.log("Exports:", counters.exports);
console.log("Calls:", counters.calls);
console.log("Imports sin resolver:", counters.unresolvedImports);
console.log("Calls sin resolver:", counters.unresolvedCalls);
console.log("Exports sin resolver:", counters.unresolvedExports);
console.log("Tamaño KB:", (fs.statSync(outputFile).size / 1024).toFixed(1));
