export interface ExportPosition {
  x: number;
  y: number;
}

export interface ExportSize {
  width: number;
  height: number;
}

export interface ExportPositionNode {
  id: string;
  parentId?: string | null;
  position: ExportPosition;
  width?: number;
  height?: number;
}

export interface ExportNodeLayout<T extends ExportPositionNode> {
  node: T;
  position: ExportPosition;
  width: number;
  height: number;
}

export interface ExportBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
  offsetX: number;
  offsetY: number;
}

export function selectExportInstance<T>(
  viewMode: string,
  structuralInstance: T | null,
  domainInstance: T | null,
): T | null {
  return viewMode === "domain" ? domainInstance : structuralInstance;
}

export function resolveAbsoluteNodePositions<T extends ExportPositionNode>(
  nodes: readonly T[],
  knownAbsolutePositions: ReadonlyMap<string, ExportPosition>,
): Map<string, ExportPosition> {
  const nodesById = new Map<string, T>(nodes.map((node) => [node.id, node] as const));
  const resolved = new Map<string, ExportPosition>();

  const resolve = (node: T, ancestors: ReadonlySet<string>): ExportPosition => {
    const cached = resolved.get(node.id);
    if (cached) return cached;

    const known = knownAbsolutePositions.get(node.id);
    if (known && Number.isFinite(known.x) && Number.isFinite(known.y)) {
      const absolute = { x: known.x, y: known.y };
      resolved.set(node.id, absolute);
      return absolute;
    }

    const parent = node.parentId ? nodesById.get(node.parentId) : undefined;
    if (parent && !ancestors.has(parent.id)) {
      const nextAncestors = new Set(ancestors);
      nextAncestors.add(node.id);
      const parentPosition = resolve(parent, nextAncestors);
      const absolute = {
        x: parentPosition.x + node.position.x,
        y: parentPosition.y + node.position.y,
      };
      resolved.set(node.id, absolute);
      return absolute;
    }

    const local = { x: node.position.x, y: node.position.y };
    resolved.set(node.id, local);
    return local;
  };

  for (const node of nodes) resolve(node, new Set());
  return resolved;
}

export function buildExportNodeLayouts<T extends ExportPositionNode>(
  nodes: readonly T[],
  knownAbsolutePositions: ReadonlyMap<string, ExportPosition>,
  measuredDimensions: ReadonlyMap<string, ExportSize>,
): ExportNodeLayout<T>[] {
  const absolutePositions = resolveAbsoluteNodePositions(nodes, knownAbsolutePositions);
  return nodes.map((node) => {
    const measured = measuredDimensions.get(node.id);
    const width = measured?.width && Number.isFinite(measured.width)
      ? measured.width
      : node.width ?? 200;
    const height = measured?.height && Number.isFinite(measured.height)
      ? measured.height
      : node.height ?? 80;
    return {
      node,
      position: absolutePositions.get(node.id) ?? node.position,
      width,
      height,
    };
  });
}

export function calculateExportBounds<T extends ExportPositionNode>(
  layouts: readonly ExportNodeLayout<T>[],
  padding = 40,
): ExportBounds | null {
  if (layouts.length === 0) return null;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const layout of layouts) {
    minX = Math.min(minX, layout.position.x);
    minY = Math.min(minY, layout.position.y);
    maxX = Math.max(maxX, layout.position.x + layout.width);
    maxY = Math.max(maxY, layout.position.y + layout.height);
  }

  return {
    minX,
    minY,
    maxX,
    maxY,
    width: maxX - minX + padding * 2,
    height: maxY - minY + padding * 2,
    offsetX: -minX + padding,
    offsetY: -minY + padding,
  };
}
