import { describe, expect, it } from 'vitest';
import type { ChatNode, ChatTreeState } from '../types/chat';
import { buildActivePathIds, countBranches, layoutTree, NODE_WIDTH } from './branch-layout';

function node(id: string, parentId: string | null, childrenIds: string[], content: string): ChatNode {
  return {
    id,
    parentId,
    childrenIds,
    role: parentId === null ? 'user' : 'assistant',
    content,
    createdAt: 1,
    metadata: { status: 'completed' },
  };
}

function createState(): ChatTreeState {
  return {
    nodes: {
      u1: node('u1', null, ['a1', 'a2'], 'Question'),
      a1: node('a1', 'u1', ['a1c'], 'Answer A'),
      a1c: node('a1c', 'a1', [], 'Answer A continued'),
      a2: node('a2', 'u1', [], 'Answer B'),
    },
    rootIds: ['u1'],
    activeLeafId: 'a2',
    activeArtifactId: null,
  };
}

describe('branch-layout', () => {
  it('lays out nodes by depth and pre-order with one edge per child', () => {
    const layout = layoutTree(createState());

    expect(layout.positions.map((position) => position.node.id)).toEqual(['u1', 'a1', 'a1c', 'a2']);
    expect(layout.positions.map((position) => position.depth)).toEqual([0, 1, 2, 1]);
    expect(layout.positions[1]?.x).toBeGreaterThan(layout.positions[0]?.x ?? 0);
    expect(layout.positions[1]?.x).toBe(layout.positions[3]?.x);
    expect((layout.positions[0]?.x ?? 0) + NODE_WIDTH).toBe(layout.edges[0]?.x1);
    expect(layout.edges).toHaveLength(3);
    expect(layout.width).toBeGreaterThan(NODE_WIDTH);
    expect(layout.height).toBeGreaterThan(0);
  });

  it('counts leaf paths as branches', () => {
    expect(countBranches(createState())).toBe(2);
    expect(countBranches({ nodes: {}, rootIds: [], activeLeafId: null, activeArtifactId: null })).toBe(0);
  });

  it('builds the active path id set from a thread', () => {
    const state = createState();
    const ids = buildActivePathIds([state.nodes['u1'], state.nodes['a1'], state.nodes['a1c']].filter((n) => n !== undefined));
    expect([...ids]).toEqual(['u1', 'a1', 'a1c']);
  });

  it('tolerates missing nodes and cycles in hydrated data', () => {
    const state = createState();
    if (state.nodes['u1']) state.nodes['u1'].childrenIds.push('missing', 'u1');
    const layout = layoutTree(state);
    expect(layout.positions.map((position) => position.node.id)).toEqual(['u1', 'a1', 'a1c', 'a2']);
    expect(layout.edges.every((edge) => edge.childId !== 'missing')).toBe(true);
  });
});
