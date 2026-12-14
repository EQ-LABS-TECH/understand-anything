import { NODE_HEIGHT, NODE_WIDTH } from "./layout";

export interface FileHierarchyNode {
  id: string;
  type: string;
}

export interface FileHierarchyLayout {
  positions: Map<string, { x: number; y: number }>;
  width: number;
  height: number;
}

/**
 * Arrange one file and all of its defined symbols as a compact hierarchy:
 * the file is centered above a balanced grid of functions and types.
 *
 * Returns null for ordinary folder/community containers so they continue
 * using the regular ELK layout.
 */
export function createFileHierarchyLayout(
  childIds: readonly string[],
  graphNodes: readonly FileHierarchyNode[],
): FileHierarchyLayout | null {
  const nodesById = new Map(graphNodes.map((node) => [node.id, node]));
  const children = childIds
    .map((id) => nodesById.get(id))
    .filter((node): node is FileHierarchyNode => node !== undefined);
  const files = children.filter((node) => node.type === "file");
  if (files.length !== 1) return null;

  const file = files[0];
  const symbols = children.filter((node) => node.id !== file.id);
  if (symbols.length === 0) return null;

  // Match the wide dashboard canvas while avoiding a single horizontal row.
  const columns = Math.max(
    1,
    Math.ceil(Math.sqrt(symbols.length * 2 * NODE_HEIGHT / NODE_WIDTH)),
  );
  const rows = Math.ceil(symbols.length / columns);
  const horizontalGap = 40;
  const verticalGap = 56;
  const gridWidth = columns * NODE_WIDTH + (columns - 1) * horizontalGap;
  const positions = new Map<string, { x: number; y: number }>();

  positions.set(file.id, {
    x: (gridWidth - NODE_WIDTH) / 2,
    y: 0,
  });

  symbols.forEach((node, index) => {
    const column = index % columns;
    const row = Math.floor(index / columns);
    positions.set(node.id, {
      x: column * (NODE_WIDTH + horizontalGap),
      y: NODE_HEIGHT + verticalGap + row * (NODE_HEIGHT + verticalGap),
    });
  });

  return {
    positions,
    width: gridWidth,
    height: NODE_HEIGHT + verticalGap + rows * NODE_HEIGHT + (rows - 1) * verticalGap,
  };
}
