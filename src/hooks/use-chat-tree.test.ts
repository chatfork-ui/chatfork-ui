import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { Artifact, ChatTreeState } from '../types/chat';
import { useChatTree } from './use-chat-tree';

// Vitest runs with globals: false, so RTL cleanup is explicit.
afterEach(() => {
  cleanup();
  localStorage.clear();
});

const artifact: Artifact = {
  id: 'artifact_1',
  title: 'Counter.tsx',
  type: 'code',
  language: 'tsx',
  content: 'export const Counter = () => null;',
  version: 1,
  createdAt: 1,
};

describe('useChatTree', () => {
  it('builds the active thread from root to leaf', () => {
    const { result } = renderHook(() => useChatTree());

    let rootId = '';
    let replyId = '';
    act(() => {
      rootId = result.current.appendMessage(null, 'user', 'Hello');
      replyId = result.current.appendMessage(rootId, 'assistant', 'Hi there');
    });

    expect(result.current.state.rootIds).toEqual([rootId]);
    expect(result.current.state.nodes[rootId]?.childrenIds).toEqual([replyId]);
    expect(result.current.state.activeLeafId).toBe(replyId);
    expect(result.current.activeThread.map((node) => node.id)).toEqual([rootId, replyId]);
    expect(result.current.getBranchInfo(replyId)).toBeNull();
  });

  it('merges streaming updates without dropping metadata', () => {
    const { result } = renderHook(() => useChatTree());

    let id = '';
    act(() => {
      id = result.current.appendMessage(null, 'assistant', '');
    });
    act(() => {
      result.current.updateMessage(id, {
        content: 'Hel',
        metadata: { status: 'streaming', model: 'gpt-x' },
      });
    });
    act(() => {
      result.current.updateMessage(id, {
        content: 'Hello',
        metadata: { tokensPerSecond: 42, status: 'completed' },
      });
    });

    expect(result.current.state.nodes[id]?.content).toBe('Hello');
    expect(result.current.state.nodes[id]?.metadata).toEqual({
      status: 'completed',
      model: 'gpt-x',
      tokensPerSecond: 42,
    });
  });

  it('editAndBranch creates a sibling instead of overwriting history', () => {
    const { result } = renderHook(() => useChatTree());

    let rootId = '';
    let originalId = '';
    let branchId = '';
    act(() => {
      rootId = result.current.appendMessage(null, 'user', 'Explain trees');
      originalId = result.current.appendMessage(rootId, 'assistant', 'First answer');
    });
    act(() => {
      branchId = result.current.editAndBranch(originalId, 'Edited answer') ?? '';
    });

    expect(branchId).not.toBe('');
    expect(result.current.state.nodes[rootId]?.childrenIds).toEqual([originalId, branchId]);
    expect(result.current.state.nodes[originalId]?.content).toBe('First answer');
    expect(result.current.state.nodes[branchId]?.parentId).toBe(rootId);
    expect(result.current.state.activeLeafId).toBe(branchId);
    expect(result.current.getBranchInfo(branchId)).toEqual({
      currentIndex: 2,
      totalBranches: 2,
      hasPrev: true,
      hasNext: false,
      siblingIds: [originalId, branchId],
    });
    expect(result.current.editAndBranch('missing', 'nope')).toBeNull();
  });

  it('switchBranch descends into the latest descendant of the target sibling', () => {
    const { result } = renderHook(() => useChatTree());

    let rootId = '';
    let a1 = '';
    let a1Child = '';
    let a2 = '';
    act(() => {
      rootId = result.current.appendMessage(null, 'user', 'Question');
      a1 = result.current.appendMessage(rootId, 'assistant', 'Answer A');
      a1Child = result.current.appendMessage(a1, 'assistant', 'Answer A continued');
      a2 = result.current.appendMessage(rootId, 'assistant', 'Answer B');
      result.current.appendMessage(a2, 'assistant', 'Answer B continued');
    });

    expect(result.current.activeThread.map((node) => node.id)).toEqual([rootId, a2, result.current.state.activeLeafId]);

    act(() => {
      result.current.switchBranch(a2, 'prev');
    });

    expect(result.current.state.activeLeafId).toBe(a1Child);
    expect(result.current.activeThread.map((node) => node.id)).toEqual([rootId, a1, a1Child]);

    // Out-of-range switching is a no-op.
    act(() => {
      result.current.switchBranch(a1, 'prev');
    });
    expect(result.current.state.activeLeafId).toBe(a1Child);

    act(() => {
      result.current.switchBranch(a1, 'next');
    });
    expect(result.current.activeThread[1]?.id).toBe(a2);
  });

  it('resolves and closes the active artifact', () => {
    const { result } = renderHook(() => useChatTree());

    act(() => {
      result.current.appendMessage(null, 'assistant', 'Here is the code', artifact);
    });
    act(() => {
      result.current.setActiveArtifact(artifact.id);
    });

    expect(result.current.state.activeArtifactId).toBe(artifact.id);
    expect(result.current.activeArtifact).toEqual(artifact);

    act(() => {
      result.current.setActiveArtifact(null);
    });
    expect(result.current.activeArtifact).toBeNull();
  });

  it('revisions an artifact with a version bump and a previousContent snapshot', () => {
    const { result } = renderHook(() => useChatTree());
    let id = '';
    act(() => {
      id = result.current.appendMessage(null, 'assistant', 'Here is the code', artifact);
    });
    act(() => {
      expect(result.current.updateArtifactWithHistory(id, 'export const Counter = () => 1;')).toBe(true);
    });

    const revision = result.current.state.nodes[id]?.artifact;
    expect(revision?.version).toBe(2);
    expect(revision?.content).toBe('export const Counter = () => 1;');
    expect(revision?.previousContent).toBe(artifact.content);
    expect(revision?.title).toBe(artifact.title);
    expect(result.current.updateArtifactWithHistory('missing', 'nope')).toBe(false);

    act(() => {
      expect(result.current.updateArtifactWithHistory(id, 'third', 'Renamed.tsx')).toBe(true);
    });
    const third = result.current.state.nodes[id]?.artifact;
    expect(third?.version).toBe(3);
    expect(third?.previousContent).toBe('export const Counter = () => 1;');
    expect(third?.title).toBe('Renamed.tsx');
  });

  it('snapshots previousContent when an adapter sends an explicit version bump', () => {
    const { result } = renderHook(() => useChatTree());
    let id = '';
    act(() => {
      id = result.current.appendMessage(null, 'assistant', 'v1', artifact);
    });
    act(() => {
      result.current.updateMessage(id, { artifact: { ...artifact, version: 2, content: 'v2' } });
    });

    expect(result.current.state.nodes[id]?.artifact?.previousContent).toBe(artifact.content);
    expect(result.current.state.nodes[id]?.artifact?.version).toBe(2);

    // Streaming patches keep version 1 and must not create revisions.
    act(() => {
      result.current.updateMessage(id, { artifact: { ...artifact, content: 'v1 streaming' } });
    });
    expect(result.current.state.nodes[id]?.artifact?.version).toBe(1);
  });

  it('hydrates from localStorage and keeps stateRef in sync while persisting', () => {
    const seed: ChatTreeState = {
      nodes: {
        n1: {
          id: 'n1',
          parentId: null,
          childrenIds: [],
          role: 'user',
          content: 'Saved question',
          createdAt: 1,
          metadata: { status: 'completed' },
        },
      },
      rootIds: ['n1'],
      activeLeafId: 'n1',
      activeArtifactId: null,
    };
    localStorage.setItem('chatfork-test', JSON.stringify(seed));

    const { result } = renderHook(() => useChatTree({ persistKey: 'chatfork-test' }));
    expect(result.current.state.rootIds).toEqual(['n1']);
    expect(result.current.activeThread[0]?.content).toBe('Saved question');
    expect(result.current.getBranchInfo('n1')).toBeNull();

    let replyId = '';
    act(() => {
      replyId = result.current.appendMessage('n1', 'assistant', 'Restored');
    });

    const stored = JSON.parse(localStorage.getItem('chatfork-test') ?? '{}') as ChatTreeState;
    expect(stored.activeLeafId).toBe(replyId);
    expect(stored.nodes[replyId]?.content).toBe('Restored');
    expect(Object.keys(stored.nodes)).toHaveLength(2);
  });

  it('falls back to the initial state on corrupt or non-object JSON', () => {
    localStorage.setItem('chatfork-corrupt', '{not json');
    const seed: ChatTreeState = {
      nodes: {},
      rootIds: [],
      activeLeafId: null,
      activeArtifactId: null,
    };
    seed.nodes['seed'] = {
      id: 'seed',
      parentId: null,
      childrenIds: [],
      role: 'user',
      content: 'Fallback',
      createdAt: 1,
      metadata: { status: 'completed' },
    };
    seed.rootIds = ['seed'];
    seed.activeLeafId = 'seed';

    const { result } = renderHook(() => useChatTree(seed, { persistKey: 'chatfork-corrupt' }));
    expect(result.current.activeThread[0]?.content).toBe('Fallback');

    act(() => {
      result.current.appendMessage('seed', 'assistant', 'Recovered');
    });
    expect(() => JSON.parse(localStorage.getItem('chatfork-corrupt') ?? '')).not.toThrow();
  });

  it('exports the normalized tree as readable JSON', () => {
    const { result } = renderHook(() => useChatTree());
    let rootId = '';
    act(() => {
      rootId = result.current.appendMessage(null, 'user', 'Exportable question');
    });

    const json = result.current.exportTreeJson();
    expect(json).toContain('\n');
    expect(JSON.parse(json) as ChatTreeState).toEqual(result.current.state);
    expect((JSON.parse(json) as ChatTreeState).nodes[rootId]?.content).toBe('Exportable question');

    // The helper is stable but always reads the latest graph.
    const exportFn = result.current.exportTreeJson;
    act(() => {
      result.current.appendMessage(rootId, 'assistant', 'Later reply');
    });
    expect(Object.keys((JSON.parse(exportFn()) as ChatTreeState).nodes)).toHaveLength(2);
  });

  it('setActiveLeaf jumps to the latest descendant of the selected node', () => {
    const { result } = renderHook(() => useChatTree());
    let rootId = '';
    let a1 = '';
    let a1Child = '';
    let a2 = '';
    act(() => {
      rootId = result.current.appendMessage(null, 'user', 'Question');
      a1 = result.current.appendMessage(rootId, 'assistant', 'Answer A');
      a1Child = result.current.appendMessage(a1, 'assistant', 'Answer A continued');
      a2 = result.current.appendMessage(rootId, 'assistant', 'Answer B');
    });
    expect(result.current.state.activeLeafId).toBe(a2);

    act(() => {
      result.current.setActiveLeaf(a1);
    });
    expect(result.current.state.activeLeafId).toBe(a1Child);
    expect(result.current.activeThread.map((node) => node.id)).toEqual([rootId, a1, a1Child]);

    act(() => {
      result.current.setActiveLeaf('missing');
    });
    expect(result.current.state.activeLeafId).toBe(a1Child);
  });
});
