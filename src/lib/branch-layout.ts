import type { ChatNode, ChatTreeState } from '../types/chat';

export const NODE_WIDTH = 190;
export const NODE_HEIGHT = 64;

const COLUMN_GAP = 56;
const ROW_GAP = 18;
const PADDING = 24;

export interface TreeNodePosition {
  node: ChatNode;
  /** Tree depth, which becomes the horizontal column. */
  depth: number;
  /** Pre-order index, which becomes the vertical row. */
  row: number;
  x: number;
  y: number;
}

export interface TreeEdge {
  parentId: string;
  childId: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface TreeLayout {
  positions: TreeNodePosition[];
  edges: TreeEdge[];
  width: number;
  height: number;
}

/**
 * Pure DFS layout for the minimap: depth → column, pre-order index → row.
 * A visited set makes malformed hydrated trees (cycles / duplicate ids) safe.
 */
export function layoutTree(state: ChatTreeState): TreeLayout {
  const positions: TreeNodePosition[] = [];
  const index = new Map<string, TreeNodePosition>();
  const visited = new Set<string>();
  let row = 0;
  let maxDepth = 0;

  const visit = (nodeId: string, depth: number): void => {
    if (visited.has(nodeId)) return;
    const node = state.nodes[nodeId];
    if (node === undefined) return;
    visited.add(nodeId);

    const position: TreeNodePosition = {
      node,
      depth,
      row,
      x: PADDING + depth * (NODE_WIDTH + COLUMN_GAP),
      y: PADDING + row * (NODE_HEIGHT + ROW_GAP),
    };
    positions.push(position);
    index.set(nodeId, position);
    row += 1;
    maxDepth = Math.max(maxDepth, depth);

    for (const childId of node.childrenIds) visit(childId, depth + 1);
  };

  for (const rootId of state.rootIds) visit(rootId, 0);

  const edges: TreeEdge[] = [];
  for (const position of positions) {
    const parentId = position.node.parentId;
    if (parentId === null) continue;
    const parent = index.get(parentId);
    if (parent === undefined) continue;
    edges.push({
      parentId,
      childId: position.node.id,
      x1: parent.x + NODE_WIDTH,
      y1: parent.y + NODE_HEIGHT / 2,
      x2: position.x,
      y2: position.y + NODE_HEIGHT / 2,
    });
  }

  return {
    positions,
    edges,
    width: PADDING * 2 + maxDepth * (NODE_WIDTH + COLUMN_GAP) + NODE_WIDTH,
    height: PADDING * 2 + Math.max(row - 1, 0) * (NODE_HEIGHT + ROW_GAP) + NODE_HEIGHT,
  };
}

/** Number of distinct conversation paths (leaf nodes, or roots for an empty tree). */
export function countBranches(state: ChatTreeState): number {
  const nodes = Object.values(state.nodes);
  if (nodes.length === 0) return 0;
  return Math.max(
    nodes.filter((node) => node.childrenIds.length === 0).length,
    state.rootIds.length,
  );
}

export function buildActivePathIds(activeThread: readonly ChatNode[]): Set<string> {
  return new Set(activeThread.map((node) => node.id));
}
