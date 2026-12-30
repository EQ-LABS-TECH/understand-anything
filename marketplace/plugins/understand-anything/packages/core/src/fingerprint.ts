import { createHash } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { realpathSync } from "node:fs";
import { assertSafeProjectPath } from "./persistence/index.js";
import type { StructuralAnalysis } from "./types.js";
import type { PluginRegistry } from "./plugins/registry.js";

// ---- Fingerprint types ----

export interface FunctionFingerprint {
  name: string;
  qualifiedName?: string;
  parentQualifiedName?: string;
  owner?: string | null;
  params: string[];
  returnType?: string;
  exported: boolean;
  lineCount: number;
}

export interface ClassFingerprint {
  name: string;
  qualifiedName?: string;
  parentQualifiedName?: string;
  methods: string[];
  properties: string[];
  exported: boolean;
  lineCount: number;
}

export interface ImportFingerprint {
  source: string;
  specifiers: string[];
}

export interface FileFingerprint {
  filePath: string;
  contentHash: string;
  functions: FunctionFingerprint[];
  classes: ClassFingerprint[];
  imports: ImportFingerprint[];
  exports: string[];
  totalLines: number;
  hasStructuralAnalysis: boolean;
}

export interface FingerprintStore {
  version: "1.0.0";
  gitCommitHash: string;
  generatedAt: string;
  files: Record<string, FileFingerprint>;
}

export interface FingerprintBuildOptions {
  /**
   * Languages whose StructuralAnalysis fields are fully represented by
   * FileFingerprint. Other languages receive content-only fingerprints so a
   * content change is classified conservatively instead of as cosmetic.
   */
  structuralFingerprintLanguages?: ReadonlySet<string>;
}

export type ChangeLevel = "NONE" | "COSMETIC" | "STRUCTURAL";

export interface FileChangeResult {
  filePath: string;
  changeLevel: ChangeLevel;
  details: string[];
}

export interface ChangeAnalysis {
  fileChanges: FileChangeResult[];
  newFiles: string[];
  deletedFiles: string[];
  structurallyChangedFiles: string[];
  cosmeticOnlyFiles: string[];
  unchangedFiles: string[];
}

// ---- Core functions ----

/**
 * Compute SHA-256 content hash for a file's content.
 */
export function contentHash(content: string): string {
  return createHash("sha256").update(content).digest("hex");
}

/**
 * Extract a structural fingerprint from a file using its tree-sitter analysis.
 * The fingerprint captures only the elements that affect the knowledge graph
 * (function/class/import/export signatures), not implementation details.
 */
function getExportedDeclarations(analysis: StructuralAnalysis): Set<object> {
  const declarations = [
    ...analysis.functions.map((declaration) => ({
      declaration,
      name: declaration.name,
      startLine: declaration.lineRange[0],
    })),
    ...analysis.classes.map((declaration) => ({
      declaration,
      name: declaration.name,
      startLine: declaration.lineRange[0],
    })),
  ];

  const exported = new Set<object>();

  for (const entry of analysis.exports) {
    const isDefaultExport = entry.isDefault === true && entry.name === "default";
    const matchingDeclarations = declarations.filter(
      (candidate) =>
        isDefaultExport || candidate.name === entry.name,
    );

    // Una exportación posterior a una declaración local puede ser un alias.
    // Sin identidad local explícita, no se atribuye a otra declaración futura.
    if (
      !isDefaultExport &&
      matchingDeclarations.some(
        (candidate) => candidate.startLine < entry.lineNumber,
      )
    ) {
      continue;
    }

    const candidates = matchingDeclarations
      .filter((candidate) => candidate.startLine >= entry.lineNumber)
      .map((candidate) => ({
        ...candidate,
        distance: candidate.startLine - entry.lineNumber,
      }))
      .sort((a, b) => a.distance - b.distance);

    if (candidates.length === 0) continue;

    // A default export has no reliable declaration name in this metadata.
    // Associate it only when exactly one declaration can be its target.
    if (isDefaultExport) {
      if (candidates.length === 1) {
        exported.add(candidates[0].declaration);
      }
      continue;
    }

    const nearestDistance = candidates[0].distance;
    const nearest = candidates.filter(
      (candidate) => candidate.distance === nearestDistance,
    );

    if (nearest.length === 1) {
      exported.add(nearest[0].declaration);
    }
  }

  return exported;
}
export function extractFileFingerprint(
  filePath: string,
  content: string,
  analysis: StructuralAnalysis,
): FileFingerprint {
  const hash = contentHash(content);
  const exportedDeclarations = getExportedDeclarations(analysis);


  const functions: FunctionFingerprint[] = analysis.functions.map((fn) => ({
    name: fn.name,
    ...(fn.qualifiedName !== undefined ? { qualifiedName: fn.qualifiedName } : {}),
    ...(fn.parentQualifiedName !== undefined ? { parentQualifiedName: fn.parentQualifiedName } : {}),
    ...(fn.owner !== undefined ? { owner: fn.owner } : {}),
    params: [...fn.params],
    returnType: fn.returnType,
    exported: exportedDeclarations.has(fn),
    lineCount: fn.lineRange[1] - fn.lineRange[0] + 1,
  }));

  const classes: ClassFingerprint[] = analysis.classes.map((cls) => ({
    name: cls.name,
    ...(cls.qualifiedName !== undefined ? { qualifiedName: cls.qualifiedName } : {}),
    ...(cls.parentQualifiedName !== undefined ? { parentQualifiedName: cls.parentQualifiedName } : {}),
    methods: [...cls.methods],
    properties: [...cls.properties],
    exported: exportedDeclarations.has(cls),
    lineCount: cls.lineRange[1] - cls.lineRange[0] + 1,
  }));

  const imports: ImportFingerprint[] = analysis.imports.map((imp) => ({
    source: imp.source,
    specifiers: [...imp.specifiers],
  }));

  const exports = analysis.exports.map((e) => e.name);

  const totalLines = content.split("\n").length;

  return {
    filePath,
    contentHash: hash,
    functions,
    classes,
    imports,
    exports,
    totalLines,
    hasStructuralAnalysis: true,
  };
}

/**
 * Compare two file fingerprints and determine the change level.
 *
 * - NONE: content hash identical (file unchanged)
 * - COSMETIC: content differs but structural signatures match (internal logic only)
 * - STRUCTURAL: signature-level changes detected
 */
export function compareFingerprints(
  oldFp: FileFingerprint,
  newFp: FileFingerprint,
): FileChangeResult {
  const details: string[] = [];

  // Fast path: identical content
  if (oldFp.contentHash === newFp.contentHash) {
    return { filePath: newFp.filePath, changeLevel: "NONE", details: [] };
  }

  // Conservative path: if either fingerprint lacks structural analysis,
  // we cannot verify structure didn't change — classify as STRUCTURAL.
  if (!oldFp.hasStructuralAnalysis || !newFp.hasStructuralAnalysis) {
    return {
      filePath: newFp.filePath,
      changeLevel: "STRUCTURAL",
      details: ["no structural analysis available — conservative classification"],
    };
  }

  // A null receiver is incomplete evidence, not a stable identity. Any content
  // change must reach the source validator even if other signatures match.
  if ([...oldFp.functions, ...newFp.functions].some(fn => fn.owner === null)) {
    return {
      filePath: newFp.filePath,
      changeLevel: "STRUCTURAL",
      details: ["unresolved function ownership — conservative classification"],
    };
  }

  // Compare function signatures.
// Qualified names distinguish nested functions and same-named methods.
const hasLegacyFunctionIdentity = (functions: FunctionFingerprint[]) =>
  functions.some(fn => !fn.qualifiedName);

const hasQualifiedFunctionIdentity = (functions: FunctionFingerprint[]) =>
  functions.some(fn => !!fn.qualifiedName);

const hasLegacyClassIdentity = (classes: ClassFingerprint[]) =>
  classes.some(cls => !cls.qualifiedName);

const hasQualifiedClassIdentity = (classes: ClassFingerprint[]) =>
  classes.some(cls => !!cls.qualifiedName);

// When both sides contain declarations but use incompatible identity
// schemes, do not guess correspondences between old and new fingerprints.
const identityProfile = <T>(
  items: T[],
  hasQualified: (items: T[]) => boolean,
  hasLegacy: (items: T[]) => boolean,
): string => JSON.stringify([hasQualified(items), hasLegacy(items)]);

const incompatibleFunctionIdentity =
  oldFp.functions.length > 0 &&
  newFp.functions.length > 0 &&
  identityProfile(oldFp.functions, hasQualifiedFunctionIdentity, hasLegacyFunctionIdentity) !==
    identityProfile(newFp.functions, hasQualifiedFunctionIdentity, hasLegacyFunctionIdentity);

const incompatibleClassIdentity =
  oldFp.classes.length > 0 &&
  newFp.classes.length > 0 &&
  identityProfile(oldFp.classes, hasQualifiedClassIdentity, hasLegacyClassIdentity) !==
    identityProfile(newFp.classes, hasQualifiedClassIdentity, hasLegacyClassIdentity);
if (incompatibleFunctionIdentity || incompatibleClassIdentity) {
  return {
    filePath: newFp.filePath,
    changeLevel: "STRUCTURAL",
    details: ["incompatible fingerprint identity metadata — conservative classification"],
  };
}

// Receiver changes remain significant. Qualified names distinguish
// declarations, while owner retains its original extractor-specific meaning.
const ownership = (functions: FunctionFingerprint[]) => functions
  .map(fn => JSON.stringify([fn.qualifiedName ?? fn.name, fn.owner]))
  .sort();

if (JSON.stringify(ownership(oldFp.functions)) !== JSON.stringify(ownership(newFp.functions))) {
  details.push("function ownership changed");
}

const oldFuncs = groupFunctions(oldFp.functions);
const newFuncs = groupFunctions(newFp.functions);

for (const [key, fns] of newFuncs) {
  if (!oldFuncs.has(key)) {
    details.push(`new function: ${functionLabel(fns[0])}`);
  }
}

for (const [key, fns] of oldFuncs) {
  if (!newFuncs.has(key)) {
    details.push(`removed function: ${functionLabel(fns[0])}`);
  }
}

for (const [key, newGroup] of newFuncs) {
  const oldGroup = oldFuncs.get(key);
  if (!oldGroup) continue;

  const pairs = Math.min(oldGroup.length, newGroup.length);

  for (let i = 0; i < pairs; i++) {
    const oldFn = oldGroup[i];
    const newFn = newGroup[i];
    const label = functionLabel(newFn);

    if (JSON.stringify(oldFn.params) !== JSON.stringify(newFn.params)) {
      details.push(`params changed: ${label}`);
    }
    if (oldFn.returnType !== newFn.returnType) {
      details.push(`return type changed: ${label}`);
    }
    if (oldFn.exported !== newFn.exported) {
      details.push(`export status changed: ${label}`);
    }
    if (oldFn.lineCount > 0) {
      const ratio = newFn.lineCount / oldFn.lineCount;
      if (ratio > 1.5 || ratio < 0.5) {
        details.push(`significant size change: ${label} (${oldFn.lineCount} → ${newFn.lineCount} lines)`);
      }
    }
  }

  if (oldGroup.length !== newGroup.length) {
    const label = functionLabel(newGroup[0]);
    details.push(
      `function overload count changed: ${label} (${oldGroup.length} → ${newGroup.length})`,
    );
  }
}

// Classes use qualified identity when available. Legacy fingerprints retain
// name-based matching, and repeated declarations preserve declaration order.
const oldClasses = groupClasses(oldFp.classes);
const newClasses = groupClasses(newFp.classes);

for (const [key, group] of newClasses) {
  if (!oldClasses.has(key)) {
    details.push(`new class: ${classLabel(group[0])}`);
  }
}

for (const [key, group] of oldClasses) {
  if (!newClasses.has(key)) {
    details.push(`removed class: ${classLabel(group[0])}`);
  }
}

for (const [key, newGroup] of newClasses) {
  const oldGroup = oldClasses.get(key);
  if (!oldGroup) continue;

  const pairs = Math.min(oldGroup.length, newGroup.length);

  for (let i = 0; i < pairs; i++) {
    const oldCls = oldGroup[i];
    const newCls = newGroup[i];
    const label = classLabel(newCls);

    if (JSON.stringify([...oldCls.methods].sort()) !== JSON.stringify([...newCls.methods].sort())) {
      details.push(`methods changed: ${label}`);
    }
    if (JSON.stringify([...oldCls.properties].sort()) !== JSON.stringify([...newCls.properties].sort())) {
      details.push(`properties changed: ${label}`);
    }
    if (oldCls.exported !== newCls.exported) {
      details.push(`export status changed: ${label}`);
    }
  }

  if (oldGroup.length !== newGroup.length) {
    details.push(
      `class declaration count changed: ${classLabel(newGroup[0])} (${oldGroup.length} → ${newGroup.length})`,
    );
  }
}
  // Compare imports
  const oldImports = oldFp.imports.map((i) => `${i.source}:${[...i.specifiers].sort().join(",")}`).sort();
  const newImports = newFp.imports.map((i) => `${i.source}:${[...i.specifiers].sort().join(",")}`).sort();

  if (JSON.stringify(oldImports) !== JSON.stringify(newImports)) {
    details.push("imports changed");
  }

  // Compare exports
  const oldExports = [...oldFp.exports].sort();
  const newExports = [...newFp.exports].sort();

  if (JSON.stringify(oldExports) !== JSON.stringify(newExports)) {
    details.push("exports changed");
  }

  if (details.length > 0) {
    return { filePath: newFp.filePath, changeLevel: "STRUCTURAL", details };
  }

  // Content changed but structure is identical
  return {
    filePath: newFp.filePath,
    changeLevel: "COSMETIC",
    details: ["internal logic changed (no structural impact)"],
  };
}

/** Group functions by qualified identity, falling back to legacy (owner, name). */
function groupFunctions(
  functions: FunctionFingerprint[],
): Map<string, FunctionFingerprint[]> {
  const groups = new Map<string, FunctionFingerprint[]>();

  for (const fn of functions) {
    const key = fn.qualifiedName
      ? JSON.stringify(["qualified", fn.qualifiedName])
      : JSON.stringify(["legacy", fn.owner ?? null, fn.name]);

    const group = groups.get(key);
    if (group) group.push(fn);
    else groups.set(key, [fn]);
  }

  return groups;
}

function functionLabel(fn: FunctionFingerprint): string {
  if (fn.qualifiedName) {
    return fn.qualifiedName.replace(/^<module>\./, "");
  }
  return fn.owner ? `${fn.owner}.${fn.name}` : fn.name;
}

/** Group classes by qualified identity, falling back to the legacy name. */
function groupClasses(
  classes: ClassFingerprint[],
): Map<string, ClassFingerprint[]> {
  const groups = new Map<string, ClassFingerprint[]>();

  for (const cls of classes) {
    const key = cls.qualifiedName
      ? JSON.stringify(["qualified", cls.qualifiedName])
      : JSON.stringify(["legacy", cls.name]);

    const group = groups.get(key);
    if (group) group.push(cls);
    else groups.set(key, [cls]);
  }

  return groups;
}

function classLabel(cls: ClassFingerprint): string {
  return cls.qualifiedName
    ? cls.qualifiedName.replace(/^<module>\./, "")
    : cls.name;
}


function analyzeFileConservatively(
  registry: PluginRegistry,
  filePath: string,
  content: string,
): StructuralAnalysis | null {
  try {
    return registry.analyzeFile(filePath, content);
  } catch {
    // Parser unavailable or invalid syntax: preserve content-only evidence.
    return null;
  }
}

/**
 * Build a fingerprint store for a set of files.
 * Files without tree-sitter support get content-hash-only fingerprints
 * (conservative: any change is treated as STRUCTURAL).
 */
export function buildFingerprintStore(
  projectDir: string,
  filePaths: string[],
  registry: PluginRegistry,
  gitCommitHash: string,
  options: FingerprintBuildOptions = {},
): FingerprintStore {
  const files: Record<string, FileFingerprint> = {};
  const realProjectDir = realpathSync(projectDir);

  for (const filePath of filePaths) {
    const absolutePath = join(realProjectDir, filePath);
    if (!existsSync(absolutePath)) continue;

    const safePath = assertSafeProjectPath(realProjectDir, absolutePath);
    const content = readFileSync(safePath, "utf-8");
    const analysis = analyzeFileConservatively(registry, filePath, content);
    let fingerprintCoversAnalysis = true;
    if (options.structuralFingerprintLanguages !== undefined) {
      const language = registry.getLanguageForFile(filePath);
      fingerprintCoversAnalysis =
        language !== null && options.structuralFingerprintLanguages.has(language);
    }

    if (analysis && fingerprintCoversAnalysis) {
      files[filePath] = extractFileFingerprint(filePath, content, analysis);
    } else {
      // No tree-sitter support: content hash only (conservative)
      files[filePath] = {
        filePath,
        contentHash: contentHash(content),
        functions: [],
        classes: [],
        imports: [],
        exports: [],
        totalLines: content.split("\n").length,
        hasStructuralAnalysis: false,
      };
    }
  }

  return {
    version: "1.0.0",
    gitCommitHash,
    generatedAt: new Date().toISOString(),
    files,
  };
}

/**
 * Analyze changes between the current state of files and stored fingerprints.
 * Returns a detailed breakdown of what changed and at what level.
 */
export function analyzeChanges(
  projectDir: string,
  changedFiles: string[],
  existingStore: FingerprintStore,
  registry: PluginRegistry,
): ChangeAnalysis {
  const realProjectDir = realpathSync(projectDir);
  const fileChanges: FileChangeResult[] = [];
  const newFiles: string[] = [];
  const deletedFiles: string[] = [];
  const structurallyChangedFiles: string[] = [];
  const cosmeticOnlyFiles: string[] = [];
  const unchangedFiles: string[] = [];

  for (const filePath of changedFiles) {
    const absolutePath = join(realProjectDir, filePath);
    const existedBefore = filePath in existingStore.files;
    const existsNow = existsSync(absolutePath);

    // File was deleted
    if (!existsNow) {
      if (existedBefore) {
        deletedFiles.push(filePath);
        fileChanges.push({
          filePath,
          changeLevel: "STRUCTURAL",
          details: ["file deleted"],
        });
      }
      continue;
    }

    // File is new
    if (!existedBefore) {
      newFiles.push(filePath);
      fileChanges.push({
        filePath,
        changeLevel: "STRUCTURAL",
        details: ["new file"],
      });
      continue;
    }

    // File exists in both — compare fingerprints
    const safePath = assertSafeProjectPath(realProjectDir, absolutePath);
    const content = readFileSync(safePath, "utf-8");
    const analysis = analyzeFileConservatively(registry, filePath, content);
    const oldFp = existingStore.files[filePath];

    let newFp: FileFingerprint;
    if (analysis) {
      newFp = extractFileFingerprint(filePath, content, analysis);
    } else {
      // No tree-sitter support: content hash only
      newFp = {
        filePath,
        contentHash: contentHash(content),
        functions: [],
        classes: [],
        imports: [],
        exports: [],
        totalLines: content.split("\n").length,
        hasStructuralAnalysis: false,
      };
    }

    const result = compareFingerprints(oldFp, newFp);
    fileChanges.push(result);

    switch (result.changeLevel) {
      case "NONE":
        unchangedFiles.push(filePath);
        break;
      case "COSMETIC":
        cosmeticOnlyFiles.push(filePath);
        break;
      case "STRUCTURAL":
        structurallyChangedFiles.push(filePath);
        break;
    }
  }

  return {
    fileChanges,
    newFiles,
    deletedFiles,
    structurallyChangedFiles,
    cosmeticOnlyFiles,
    unchangedFiles,
  };
}
