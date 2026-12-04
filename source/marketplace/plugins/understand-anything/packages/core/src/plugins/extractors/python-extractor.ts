import type { StructuralAnalysis, CallGraphEntry } from "../../types.js";
import type { LanguageExtractor, TreeSitterNode } from "./types.js";
import { findChild, findChildren } from "./base-extractor.js";

/**
 * Extract parameter names from a Python `parameters` node.
 *
 * Handles: identifier (plain), typed_parameter, default_parameter,
 * typed_default_parameter, list_splat_pattern (*args),
 * dictionary_splat_pattern (**kwargs).
 */
function extractParams(paramsNode: TreeSitterNode | null): string[] {
  if (!paramsNode) return [];
  const params: string[] = [];

  for (let i = 0; i < paramsNode.childCount; i++) {
    const child = paramsNode.child(i);
    if (!child) continue;

    switch (child.type) {
      case "identifier":
        // Skip `self` and `cls` — they are implicit, not real parameters
        if (child.text !== "self" && child.text !== "cls") {
          params.push(child.text);
        }
        break;

      case "typed_parameter": {
        const ident = findChild(child, "identifier");
        if (ident && ident.text !== "self" && ident.text !== "cls") {
          params.push(ident.text);
        }
        break;
      }

      case "default_parameter": {
        const ident = findChild(child, "identifier");
        if (ident && ident.text !== "self" && ident.text !== "cls") {
          params.push(ident.text);
        }
        break;
      }

      case "typed_default_parameter": {
        const ident = findChild(child, "identifier");
        if (ident && ident.text !== "self" && ident.text !== "cls") {
          params.push(ident.text);
        }
        break;
      }

      case "list_splat_pattern": {
        const ident = findChild(child, "identifier");
        if (ident) params.push("*" + ident.text);
        break;
      }

      case "dictionary_splat_pattern": {
        const ident = findChild(child, "identifier");
        if (ident) params.push("**" + ident.text);
        break;
      }
    }
  }

  return params;
}

/**
 * Extract the return type annotation from a function_definition node.
 * Python AST has a `return_type` field (the `type` node after `->`) on function_definition.
 */
function extractReturnType(node: TreeSitterNode): string | undefined {
  const returnType = node.childForFieldName("return_type");
  if (returnType) {
    return returnType.text;
  }
  return undefined;
}

/**
 * Unwrap a `decorated_definition` to get the inner definition.
 * If the node is not a decorated_definition, returns the node itself.
 */
function unwrapDecorated(node: TreeSitterNode): TreeSitterNode {
  if (node.type === "decorated_definition") {
    const inner =
      findChild(node, "function_definition") ??
      findChild(node, "class_definition");
    if (inner) return inner;
  }
  return node;
}

/**
 * Python extractor for tree-sitter structural analysis and call graph extraction.
 *
 * Handles functions, classes, imports, exports, and call graphs for Python code.
 * Python has no formal export syntax, so all top-level function and class
 * definitions are treated as exports.
 */
export class PythonExtractor implements LanguageExtractor {
  readonly languageIds = ["python"];

  extractStructure(rootNode: TreeSitterNode): StructuralAnalysis {
    const functions: StructuralAnalysis["functions"] = [];
    const classes: StructuralAnalysis["classes"] = [];
    const imports: StructuralAnalysis["imports"] = [];
    const exports: StructuralAnalysis["exports"] = [];
    const usedQualifiedNames = new Set<string>();

    const makeQualifiedName = (
      parentQualifiedName: string | undefined,
      name: string,
      line: number,
    ): string => {
      const base = parentQualifiedName
        ? `${parentQualifiedName}.${name}`
        : `<module>.${name}`;

      if (!usedQualifiedNames.has(base)) {
        usedQualifiedNames.add(base);
        return base;
      }

      let candidate = `${base}@${line}`;
      let suffix = 2;
      while (usedQualifiedNames.has(candidate)) {
        candidate = `${base}@${line}:${suffix++}`;
      }
      usedQualifiedNames.add(candidate);
      return candidate;
    };

    const visit = (
      node: TreeSitterNode,
      parentQualifiedName?: string,
      isModuleDeclaration = false,
    ): void => {
      const inner = unwrapDecorated(node);

      if (inner.type === "function_definition") {
        const nameNode = inner.childForFieldName("name");
        if (!nameNode) return;

        const qualifiedName = makeQualifiedName(
          parentQualifiedName,
          nameNode.text,
          inner.startPosition.row + 1,
        );

        this.extractFunction(inner, functions);
        const extracted = functions[functions.length - 1];
        extracted.qualifiedName = qualifiedName;
        if (parentQualifiedName) {
          extracted.parentQualifiedName = parentQualifiedName;
        }

        if (isModuleDeclaration) {
          this.addExport(inner, node, exports);
        }

        const body = inner.childForFieldName("body");
        if (body) visit(body, qualifiedName);
        return;
      }

      if (inner.type === "class_definition") {
        const nameNode = inner.childForFieldName("name");
        if (!nameNode) return;

        const qualifiedName = makeQualifiedName(
          parentQualifiedName,
          nameNode.text,
          inner.startPosition.row + 1,
        );

        this.extractClass(inner, classes);
        const extracted = classes[classes.length - 1];
        extracted.qualifiedName = qualifiedName;
        if (parentQualifiedName) {
          extracted.parentQualifiedName = parentQualifiedName;
        }

        if (isModuleDeclaration) {
          this.addExport(inner, node, exports);
        }

        const body = inner.childForFieldName("body");
        if (body) visit(body, qualifiedName);
        return;
      }

      // Los bloques de control no crean un nuevo ámbito de declaración.
      for (const child of inner.children) {
        visit(child, parentQualifiedName);
      }
    };

    for (let i = 0; i < rootNode.childCount; i++) {
      const node = rootNode.child(i);
      if (!node) continue;

      const inner = unwrapDecorated(node);

      if (inner.type === "import_statement") {
        this.extractImport(inner, imports);
      } else if (inner.type === "import_from_statement") {
        this.extractFromImport(inner, imports);
      }

      visit(node, undefined,
        inner.type === "function_definition" ||
        inner.type === "class_definition",
      );
    }

    return { functions, classes, imports, exports };
  }
  extractCallGraph(rootNode: TreeSitterNode): CallGraphEntry[] {
    const entries: CallGraphEntry[] = [];

    type Scope = {
      name: string;
      qualifiedName: string;
      kind: "module" | "class" | "function" | "lambda" | "comprehension";
      caller: string;
    };

    const scopes: Scope[] = [{
      name: "<module>",
      qualifiedName: "<module>",
      kind: "module",
      caller: "<module>",
    }];

    // Keep declaration identities aligned with extractStructure.
    const usedQualifiedNames = new Set<string>();

    const makeQualifiedName = (
      parentQualifiedName: string,
      name: string,
      line: number,
    ): string => {
      const base = `${parentQualifiedName}.${name}`;

      if (!usedQualifiedNames.has(base)) {
        usedQualifiedNames.add(base);
        return base;
      }

      let candidate = `${base}@${line}`;
      let suffix = 2;
      while (usedQualifiedNames.has(candidate)) {
        candidate = `${base}@${line}:${suffix++}`;
      }
      usedQualifiedNames.add(candidate);
      return candidate;
    };

    const comprehensionTypes: Record<string, string> = {
      list_comprehension: "listcomp",
      set_comprehension: "setcomp",
      dictionary_comprehension: "dictcomp",
      generator_expression: "genexpr",
    };

    const visit = (node: TreeSitterNode): void => {
      const current = scopes[scopes.length - 1];

      if (node.type === "call") {
        const target = node.childForFieldName("function");

        if (target) {
          entries.push({
            caller: current.caller,
            callee: target.text,
            lineNumber: node.startPosition.row + 1,
            callerQualifiedName: current.qualifiedName,
            callerKind: current.kind,
            calleeExpression: target.text,
            calleeKind: target.type,
            columnNumber: node.startPosition.column,
            endLineNumber: node.endPosition.row + 1,
            endColumnNumber: node.endPosition.column,
          });
        }
      }

      // The first iterable is evaluated in the enclosing scope.
      const comprehensionName = comprehensionTypes[node.type];

      if (comprehensionName) {
        const firstFor = node.children.find(
          (child) => child.type === "for_in_clause",
        );

        const firstIterable = firstFor?.childForFieldName("right");

        if (firstIterable) {
          visit(firstIterable);
        }

        const name =
          `<${comprehensionName}@${node.startPosition.row + 1}:${node.startPosition.column + 1}>`;

        scopes.push({
          name,
          qualifiedName: `${current.qualifiedName}.${name}`,
          kind: "comprehension",
          caller: name,
        });

        for (const child of node.children) {
          if (firstFor && child.id === firstFor.id) {
            for (const clauseChild of firstFor.children) {
              if (!firstIterable || clauseChild.id !== firstIterable.id) {
                visit(clauseChild);
              }
            }
          } else {
            visit(child);
          }
        }

        scopes.pop();
        return;
      }

      const isFunction = node.type === "function_definition";
      const isClass = node.type === "class_definition";
      const isLambda = node.type === "lambda";

      if (isFunction || isClass || isLambda) {
        const nameNode = node.childForFieldName("name");
        const name = nameNode?.text ??
          (isLambda
            ? `<lambda@${node.startPosition.row + 1}:${node.startPosition.column + 1}>`
            : "<anonymous>");

        const kind: Scope["kind"] = isClass
          ? "class"
          : isLambda
            ? "lambda"
            : "function";

        const qualifiedName = isLambda
            ? `${current.qualifiedName}.${name}`
            : makeQualifiedName(
                current.qualifiedName,
                name,
                node.startPosition.row + 1,
              );

        const body = node.childForFieldName("body");

        // Definition headers execute in the enclosing scope.
        for (const child of node.children) {
          if (!body || child.id !== body.id) {
            visit(child);
          }
        }

        if (body) {
          scopes.push({
            name,
            qualifiedName,
            kind,
            caller: kind === "class" ? `<class:${name}>` : name,
          });
          visit(body);
          scopes.pop();
        }

        return;
      }

      for (const child of node.children) {
        visit(child);
      }
    };

    visit(rootNode);
    return entries;
  }

  // ---- Private helpers ----

  private extractFunction(
    node: TreeSitterNode,
    functions: StructuralAnalysis["functions"],
  ): void {
    const nameNode = node.childForFieldName("name");
    if (!nameNode) return;

    const paramsNode = node.childForFieldName("parameters");
    const params = extractParams(paramsNode ?? null);
    const returnType = extractReturnType(node);

    functions.push({
      name: nameNode.text,
      lineRange: [
        node.startPosition.row + 1,
        node.endPosition.row + 1,
      ],
      params,
      returnType,
    });
  }

  private extractClass(
    node: TreeSitterNode,
    classes: StructuralAnalysis["classes"],
  ): void {
    const nameNode = node.childForFieldName("name");
    if (!nameNode) return;

    const methods: string[] = [];
    const properties: string[] = [];

    const body = node.childForFieldName("body");
    if (body) {
      for (let i = 0; i < body.childCount; i++) {
        const member = body.child(i);
        if (!member) continue;

        // Methods: function_definition or decorated_definition wrapping a function_definition
        const innerMember = unwrapDecorated(member);
        if (innerMember.type === "function_definition") {
          const methodName = innerMember.childForFieldName("name");
          if (methodName) methods.push(methodName.text);
        }

        // Properties: type-annotated assignments at class body level
        // e.g., `name: str` or `value: int = 0`
        if (member.type === "expression_statement") {
          const assignment = findChild(member, "assignment");
          if (assignment) {
            // Check if this is a type-annotated class-level assignment (has `:` child = type annotation)
            const typeNode = findChild(assignment, "type");
            const nameIdent = findChild(assignment, "identifier");
            if (typeNode && nameIdent) {
              properties.push(nameIdent.text);
            }
          }
        }
      }
    }

    classes.push({
      name: nameNode.text,
      lineRange: [
        node.startPosition.row + 1,
        node.endPosition.row + 1,
      ],
      methods,
      properties,
    });
  }

  private extractImport(
    node: TreeSitterNode,
    imports: StructuralAnalysis["imports"],
  ): void {
    // `import os` or `import os.path`
    // Can have multiple: `import os, sys`
    const dottedNames = findChildren(node, "dotted_name");
    const aliasedImports = findChildren(node, "aliased_import");

    for (const dn of dottedNames) {
      imports.push({
        source: dn.text,
        specifiers: [dn.text],
        lineNumber: node.startPosition.row + 1,
      });
    }

    for (const ai of aliasedImports) {
      const dottedName = findChild(ai, "dotted_name");
      const alias = ai.children.find(
        (c) => c.type === "identifier",
      );
      if (dottedName) {
        imports.push({
          source: dottedName.text,
          specifiers: [alias ? alias.text : dottedName.text],
          lineNumber: node.startPosition.row + 1,
        });
      }
    }
  }

  private extractFromImport(
    node: TreeSitterNode,
    imports: StructuralAnalysis["imports"],
  ): void {
    // `from pathlib import Path` or `from typing import Optional, List`
    const moduleNode = node.childForFieldName("module_name");
    const source = moduleNode ? moduleNode.text : "";
    const moduleNodeId = moduleNode?.id;

    const specifiers: string[] = [];

    // Collect dotted_name specifiers (non-aliased)
    // Skip the module_name dotted_name (compare by node id, not reference)
    const allDottedNames = findChildren(node, "dotted_name");
    for (const dn of allDottedNames) {
      if (dn.id === moduleNodeId) continue;
      specifiers.push(dn.text);
    }

    // Collect aliased imports: `from foo import bar as baz` records `bar`.
    // The alias only renames the binding; the import map probes the imported
    // name as a submodule of `foo`, as it does without `as` (#806).
    const aliasedImports = findChildren(node, "aliased_import");
    for (const ai of aliasedImports) {
      const name = ai.childForFieldName("name");
      if (name) {
        specifiers.push(name.text);
      }
    }

    // Handle wildcard imports: `from os import *`
    if (findChild(node, "wildcard_import")) {
      specifiers.push("*");
    }

    imports.push({
      source,
      specifiers,
      lineNumber: node.startPosition.row + 1,
    });
  }

  private addExport(
    inner: TreeSitterNode,
    outer: TreeSitterNode,
    exports: StructuralAnalysis["exports"],
  ): void {
    const nameNode = inner.childForFieldName("name");
    if (nameNode) {
      exports.push({
        name: nameNode.text,
        lineNumber: outer.startPosition.row + 1,
      });
    }
  }
}
