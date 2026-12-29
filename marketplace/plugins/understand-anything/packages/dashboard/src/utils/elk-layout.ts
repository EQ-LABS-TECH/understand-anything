import ELK from "elkjs/lib/elk.bundled.js";
import type { GraphIssue } from "@understand-anything/core/schema";
import { NODE_WIDTH, NODE_HEIGHT } from "./layout";

export interface ElkChild {
  id: string;
  width?: number;
  height?: number;
  /** Set by ELK after layout; absent on input. Downstream consumers must default. */
  x?: number;
  y?: number;
  children?: ElkChild[];
  parentId?: string;
}

export interface ElkEdge {
  id: string;
  sources: string[];
  targets: string[];
}

export interface ElkInput {
  id: string;
  children: ElkChild[];
  edges: ElkEdge[];
  layoutOptions?: Record<string, string>;
}

// Keep ELK fallback dimensions in lockstep with the dagre/force NODE
// dimensions in utils/layout.ts so layouts stay collision-consistent
// during the migration.
const DEFAULT_NODE_WIDTH = NODE_WIDTH;
const DEFAULT_NODE_HEIGHT = NODE_HEIGHT;

interface RepairOptions {
  strict?: boolean;
}

interface RepairResult {
  input: ElkInput;
  issues: GraphIssue[];
}

function makeIssue(
  level: GraphIssue["level"],
  category: string,
  message: string,
): GraphIssue {
  return { level, category, message };
}

function maybeThrow(strict: boolean | undefined, issue: GraphIssue): void {
  if (strict) throw new Error(`[ELK repair] ${issue.level}: ${issue.message}`);
}

export function repairElkInput(
  input: ElkInput,
  opts: RepairOptions = {},
): RepairResult {
  const issues: GraphIssue[] = [];
  const strict = opts.strict;

  // 1. ensureNodeDimensions
  let dimsAdded = 0;
  const fillDims = (children: ElkChild[]): ElkChild[] =>
    children.map((c) => {
      const next: ElkChild = { ...c };
      if (next.width == null || next.height == null) {
        next.width = next.width ?? DEFAULT_NODE_WIDTH;
        next.height = next.height ?? DEFAULT_NODE_HEIGHT;
        dimsAdded++;
      }
      if (next.children) next.children = fillDims(next.children);
      return next;
    });
  const childrenA = fillDims(input.children);
  if (dimsAdded > 0) {
    const issue = makeIssue(
      "auto-corrected",
      "elk-missing-dimensions",
      `Set default dimensions on ${dimsAdded} node(s) missing width/height.`,
    );
    issues.push(issue);
    maybeThrow(strict, issue);
  }

  // 2. dedupeNodeIds (per parent)
  let dupesRemoved = 0;
  const dedupe = (children: ElkChild[]): ElkChild[] => {
    const seen = new Set<string>();
    const out: ElkChild[] = [];
    for (const c of children) {
      if (seen.has(c.id)) {
        dupesRemoved++;
        continue;
      }
      seen.add(c.id);
      out.push({
        ...c,
        children: c.children ? dedupe(c.children) : undefined,
      });
    }
    return out;
  };
  const childrenB = dedupe(childrenA);
  if (dupesRemoved > 0) {
    const issue = makeIssue(
      "auto-corrected",
      "elk-duplicate-id",
      `Removed ${dupesRemoved} duplicate child id(s).`,
    );
    issues.push(issue);
    maybeThrow(strict, issue);
  }

  // 3. dropOrphanChildren — validate parent references at every depth.
  const allIds = new Set<string>();
  const allNodes: ElkChild[] = [];
  const walk = (children: ElkChild[]) => {
    for (const c of children) {
      allIds.add(c.id);
      allNodes.push(c);
      if (c.children) walk(c.children);
    }
  };
  walk(childrenB);

  // The root is a valid parent too. Remove invalid nodes to a fixed point so
  // descendants that reference a node removed in an earlier pass are removed.
  const validParentIds = new Set([...allIds, input.id]);
  let invalidated = true;
  while (invalidated) {
    invalidated = false;
    const invalidIds = new Set<string>();
    for (const node of allNodes) {
      if (node.parentId !== undefined && !validParentIds.has(node.parentId)) {
        invalidIds.add(node.id);
      }
    }
    for (const id of invalidIds) {
      if (validParentIds.delete(id)) invalidated = true;
    }
  }

  // The fixed-point pass above removes nodes whose explicit parent reference
  // is absent or has itself been removed.
  const retainedIds = new Set<string>();
  const retainedNodes = new Set<ElkChild>();
  const filterOrphanChildren = (children: ElkChild[]): ElkChild[] =>
    children
      .filter((child) => validParentIds.has(child.id))
      .map((child) => {
        retainedIds.add(child.id);
        retainedNodes.add(child);
        return {
          ...child,
          children: child.children
            ? filterOrphanChildren(child.children)
            : undefined,
        };
      });
  const childrenC = filterOrphanChildren(childrenB);
  const orphanChildren = allNodes.filter((node) => !retainedNodes.has(node)).length;

  if (orphanChildren > 0) {
    const issue = makeIssue(
      "dropped",
      "elk-orphan-parent",
      `Dropped ${orphanChildren} child(ren) with missing or removed parent reference.`,
    );
    issues.push(issue);
    maybeThrow(strict, issue);
  }

  // 4. dropOrphanEdges — endpoints must survive the hierarchy repair.
  let orphanEdges = 0;
  const edges = input.edges.filter((e) => {
    const ok = e.sources.every((s) => retainedIds.has(s)) &&
      e.targets.every((t) => retainedIds.has(t));
    if (!ok) {
      orphanEdges++;
      return false;
    }
    return true;
  });
  if (orphanEdges > 0) {
    const issue = makeIssue(
      "dropped",
      "elk-orphan-edge",
      `Dropped ${orphanEdges} edge(s) referencing nonexistent nodes.`,
    );
    issues.push(issue);
    maybeThrow(strict, issue);
  }

  // 5. dropCircularContainment
  const parentOf = new Map<string, string>();
  const fillParents = (children: ElkChild[], parent?: string) => {
    for (const c of children) {
      if (parent) parentOf.set(c.id, parent);
      if (c.children) fillParents(c.children, c.id);
    }
  };
  fillParents(childrenC);
  let cyclesRemoved = 0;
  const isCyclic = (id: string): boolean => {
    const seen = new Set<string>();
    let cur = parentOf.get(id);
    while (cur) {
      if (cur === id || seen.has(cur)) return true;
      seen.add(cur);
      cur = parentOf.get(cur);
    }
    return false;
  };
  const stripCycles = (children: ElkChild[]): ElkChild[] =>
    children
      .filter((c) => {
        if (isCyclic(c.id)) {
          cyclesRemoved++;
          return false;
        }
        return true;
      })
      .map((c) => ({
        ...c,
        children: c.children ? stripCycles(c.children) : undefined,
      }));
  const childrenD = stripCycles(childrenC);
  if (cyclesRemoved > 0) {
    const issue = makeIssue(
      "dropped",
      "elk-containment-cycle",
      `Dropped ${cyclesRemoved} node(s) in containment cycles.`,
    );
    issues.push(issue);
    maybeThrow(strict, issue);
  }

  return {
    input: { ...input, children: childrenD, edges },
    issues,
  };
}

const elk = new ELK();

export interface ElkLayoutOptions {
  strict?: boolean;
  phase?: "overview" | "layer-detail-stage1" | "layer-detail-stage2" | "project-symbols";
}

function countElkNodes(children: ElkChild[]): number {
  return children.reduce(
    (total, child) => total + 1 + countElkNodes(child.children ?? []),
    0,
  );
}

export interface ElkLayoutResult {
  positioned: ElkInput;
  issues: GraphIssue[];
}

export function getMissingElkPositionIds(
  requestedIds: readonly string[],
  positioned: ElkInput,
): string[] {
  const positionedIds = new Set(
    (positioned.children ?? [])
      .filter((child) =>
        typeof child.x === "number" && Number.isFinite(child.x)
        && typeof child.y === "number" && Number.isFinite(child.y),
      )
      .map((child) => child.id),
  );
  return requestedIds.filter((id) => !positionedIds.has(id));
}

export async function applyElkLayout(
  input: ElkInput,
  opts: ElkLayoutOptions = {},
): Promise<ElkLayoutResult> {
  const startedAt = performance.now();
  let metricInput = input;
  let outcome: "success" | "fallback" | "error" = "error";

  try {
    const { input: repaired, issues } = repairElkInput(input, opts);
    metricInput = repaired;

    try {
      const result = await elk.layout<ElkInput>(repaired);
      const positioned: ElkInput = {
        ...result,
        children: result.children ?? [],
        edges: result.edges ?? [],
      };
      outcome = "success";
      return { positioned, issues };
    } catch (err) {
      const fatal: GraphIssue = {
        level: "fatal",
        category: "elk-layout-failed",
        message:
          `ELK layout failed: ${err instanceof Error ? err.message : String(err)}. ` +
          `This looks like a dashboard rendering bug — please file an issue with the copied error.`,
      };
      if (opts.strict) throw err;
      outcome = "fallback";
      return {
        positioned: { ...repaired, children: [], edges: [] },
        issues: [...issues, fatal],
      };
    }
  } finally {
    if (import.meta.env.DEV) {
      console.debug("[layout-metric]", {
        phase: opts.phase ?? "unspecified",
        durationMs: Number((performance.now() - startedAt).toFixed(2)),
        nodeCount: countElkNodes(metricInput.children),
        edgeCount: metricInput.edges.length,
        outcome,
      });
    }
  }
}
