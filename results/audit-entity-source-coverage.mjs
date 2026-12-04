import fs from "node:fs";
import path from "node:path";

const [outputPath, repoRoot] = process.argv.slice(2);
const data = JSON.parse(fs.readFileSync(outputPath, "utf8"));

const stats = {
  files: 0,
  extractedClasses: 0,
  extractedFunctions: 0,
  extractedMethods: 0,
  extractedProperties: 0,
  extractedExports: 0,
  sourceClasses: 0,
  sourceFunctions: 0,
  filesWithSourceDeclarationsButNoEntities: 0,
  filesWithUnrepresentedDeclarations: 0,
};

const categories = {};
const candidates = [];

for (const file of data.results ?? []) {
  stats.files++;

  const sourcePath = path.join(repoRoot, file.path);
  const source = fs.readFileSync(sourcePath, "utf8");
  const lines = source.split(/\r?\n/);

  const classes = file.classes ?? [];
  const functions = file.functions ?? [];
  const exports = file.exports ?? [];

  const methods = classes.flatMap(c => c.methods ?? []);
  const properties = classes.flatMap(c => c.properties ?? []);

  stats.extractedClasses += classes.length;
  stats.extractedFunctions += functions.length;
  stats.extractedMethods += methods.length;
  stats.extractedProperties += properties.length;
  stats.extractedExports += exports.length;

  const sourceClasses = lines.filter(
    line => /^\s*class\s+[A-Za-z_]\w*/.test(line)
  );
  const sourceFunctions = lines.filter(
    line => /^\s*(?:async\s+)?def\s+[A-Za-z_]\w*/.test(line)
  );

  stats.sourceClasses += sourceClasses.length;
  stats.sourceFunctions += sourceFunctions.length;

  const hasAll = /^\s*__all__\s*(?::[^=\n]+)?=/m.test(source);
  const hasSqlAlchemy = /\b(?:Table|Index|ForeignKey|CheckConstraint|UniqueConstraint)\s*\(/.test(source);
  const hasTypeAlias = /^\s*[A-Za-z_]\w*\s*(?::\s*TypeAlias\s*)?=\s*(?:Literal|TypeAliasType|NewType|Annotated|Union|Optional)\s*[\[(]/m.test(source);
  const hasAssignments = /^\s*[A-Z][A-Z0-9_]*\s*(?::[^=\n]+)?=/m.test(source);
  const hasImports = /^\s*(?:from\s+\S+\s+import|import\s+\S+)/m.test(source);
  const hasDeclarations = sourceClasses.length > 0 || sourceFunctions.length > 0;

  const entityCount = classes.length + functions.length + exports.length;

  let category;
  if (hasDeclarations && entityCount === 0) {
    category = "declaraciones_no_extraidas";
    stats.filesWithSourceDeclarationsButNoEntities++;
  } else if (hasDeclarations) {
    category = "contiene_declaraciones";
  } else if (hasSqlAlchemy) {
    category = "sqlalchemy";
  } else if (hasTypeAlias) {
    category = "type_alias";
  } else if (hasAll) {
    category = "all_reexports";
  } else if (hasAssignments) {
    category = "constantes_o_asignaciones";
  } else if (hasImports) {
    category = "solo_importaciones";
  } else if (source.trim().length === 0 || /^\s*(?:#.*)?$/m.test(source)) {
    category = "vacio_o_comentarios";
  } else {
    category = "otros";
  }

  categories[category] = (categories[category] ?? 0) + 1;

  if (hasDeclarations && (
    sourceClasses.length > classes.length ||
    sourceFunctions.length > functions.length + methods.length
  )) {
    stats.filesWithUnrepresentedDeclarations++;

    candidates.push({
      path: file.path,
      sourceClasses: sourceClasses.length,
      extractedClasses: classes.length,
      sourceFunctions: sourceFunctions.length,
      extractedFunctions: functions.length,
      extractedMethods: methods.length,
      declarations: [
        ...sourceClasses,
        ...sourceFunctions,
      ].slice(0, 12).map(line => line.trim()),
    });
  }

  if (category === "declaraciones_no_extraidas") {
    candidates.push({
      path: file.path,
      reason: category,
      declarations: [...sourceClasses, ...sourceFunctions].map(line => line.trim()),
    });
  }
}

console.log(JSON.stringify({
  stats,
  categories,
  candidates: candidates.slice(0, 100),
}, null, 2));