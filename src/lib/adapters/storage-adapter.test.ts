import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useChatTree } from '../../hooks/use-chat-tree';
import type { ChatTreeState } from '../../types/chat';
import {
  createLocalStorageAdapter,
  createMemoryAdapter,
  createRestApiAdapter,
  isChatTreeState,
  type ChatStorageAdapter,
  type StorageFetch,
  type StorageResponse,
} from './storage-adapter';

// Vitest runs with globals: false, so RTL cleanup is explicit.
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.useRealTimers();
});

function makeTree(content: string): ChatTreeState {
  return {
    nodes: {
      n1: {
        id: 'n1',
        parentId: null,
        childrenIds: [],
        role: 'user',
        content,
        createdAt: 1,
        metadata: { status: 'completed' },
      },
    },
    rootIds: ['n1'],
    activeLeafId: 'n1',
    activeArtifactId: null,
  };
}

function jsonResponse(status: number, body: unknown): StorageResponse {
  return { ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) };
}

interface FetchCall {
  url: string;
  init: RequestInit;
}

function header(call: FetchCall, name: string): string | undefined {
  return (call.init.headers as Record<string, string> | undefined)?.[name];
}

describe('isChatTreeState', () => {
  it('accepts a normalized tree and rejects malformed payloads', () => {
    expect(isChatTreeState(makeTree('valid'))).toBe(true);
    expect(isChatTreeState(null)).toBe(false);
    expect(isChatTreeState({ nodes: [], rootIds: [] })).toBe(false);
    expect(isChatTreeState({ nodes: {}, rootIds: 'nope' })).toBe(false);
    expect(isChatTreeState({ nodes: {}, rootIds: [], activeLeafId: 7, activeArtifactId: null })).toBe(false);
  });

  it('rejects dangerous keys at any depth without polluting object prototypes', () => {
    const polluted = JSON.parse(
      '{"nodes":{},"rootIds":[],"activeLeafId":null,"activeArtifactId":null,"__proto__":{"polluted":true}}',
    ) as unknown;
    expect(isChatTreeState(polluted)).toBe(false);

    const nested = JSON.parse(
      '{"nodes":{"n1":{"id":"n1","parentId":null,"childrenIds":[],"role":"user","content":"nested","createdAt":1,"metadata":{"status":"completed","prototype":{"polluted":true}}}},"rootIds":["n1"],"activeLeafId":"n1","activeArtifactId":null}',
    ) as unknown;
    expect(isChatTreeState(nested)).toBe(false);

    const probe: Record<string, unknown> = {};
    expect(probe['polluted']).toBeUndefined();
  });
});

describe('createMemoryAdapter', () => {
  it('clones snapshots on read and write and supports delete/clear', async () => {
    const adapter = createMemoryAdapter({ seed: { c1: makeTree('seeded') } });

    const loaded = await adapter.load('c1');
    expect(loaded).toEqual(makeTree('seeded'));
    if (loaded === null) throw new Error('expected a seeded tree');
    loaded.rootIds.push('foreign'); // mutating a read must not mutate the store
    expect((await adapter.load('c1'))?.rootIds).toEqual(['n1']);

    const next = makeTree('second');
    await adapter.save('c2', next);
    next.nodes['n1']!.content = 'mutated after save';
    expect((await adapter.load('c2'))?.nodes['n1']?.content).toBe('second');

    await adapter.delete('c2');
    expect(await adapter.load('c2')).toBeNull();
    adapter.clear();
    expect(await adapter.load('c1')).toBeNull();
  });
});

describe('createLocalStorageAdapter', () => {
  it('prefixes keys, reads valid trees and ignores corrupt JSON', async () => {
    const adapter = createLocalStorageAdapter('cf:test:');
    const tree = makeTree('saved');

    await adapter.save('c1', tree);
    expect(localStorage.getItem('cf:test:c1')).toContain('saved');
    expect(await adapter.load('c1')).toEqual(tree);

    localStorage.setItem('cf:test:bad', '{not json');
    expect(await adapter.load('bad')).toBeNull();

    await adapter.delete('c1');
    expect(await adapter.load('c1')).toBeNull();
  });
});

describe('createRestApiAdapter', () => {
  it('loads from the collection endpoint with custom headers and maps 404 to null', async () => {
    const tree = makeTree('remote');
    const calls: FetchCall[] = [];
    const fetchImpl: StorageFetch = (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return Promise.resolve(jsonResponse(200, tree));
    };
    const adapter = createRestApiAdapter({
      baseUrl: '/api/conversations/',
      headers: { Authorization: 'Bearer token' },
      fetchImpl,
    });

    expect(await adapter.load('abc 123')).toEqual(tree);
    expect(calls[0]?.url).toBe('/api/conversations/abc%20123');
    expect(calls[0]?.init.method).toBe('GET');
    expect(header(calls[0] as FetchCall, 'Authorization')).toBe('Bearer token');

    const notFound: StorageFetch = () => Promise.resolve(jsonResponse(404, null));
    const missing = createRestApiAdapter({ baseUrl: '/api/conversations', fetchImpl: notFound });
    expect(await missing.load('nope')).toBeNull();
  });

  it('debounces saves per conversation and POSTs only the latest snapshot', async () => {
    vi.useFakeTimers();
    const calls: FetchCall[] = [];
    const fetchImpl: StorageFetch = (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return Promise.resolve(jsonResponse(200, { ok: true }));
    };
    const adapter = createRestApiAdapter({
      baseUrl: '/api/conversations',
      fetchImpl,
      debounceMs: 500,
    });

    const first = adapter.save('c1', makeTree('v1'));
    const second = adapter.save('c1', makeTree('v2'));
    await vi.advanceTimersByTimeAsync(499);
    expect(calls).toHaveLength(0);

    await vi.advanceTimersByTimeAsync(1);
    await Promise.all([first, second]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.init.method).toBe('POST');
    expect(JSON.parse(String(calls[0]?.init.body)) as ChatTreeState).toEqual(makeTree('v2'));
  });

  it('flushes pending writes and lets cancel drop them without a request', async () => {
    vi.useFakeTimers();
    const calls: FetchCall[] = [];
    const fetchImpl: StorageFetch = (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return Promise.resolve(jsonResponse(200, { ok: true }));
    };
    const adapter = createRestApiAdapter({
      baseUrl: '/api/conversations',
      fetchImpl,
      debounceMs: 5000,
    });

    const saving = adapter.save('c1', makeTree('flushed'));
    await Promise.all([saving, adapter.flush('c1')]);
    expect(calls).toHaveLength(1);

    const cancelled = adapter.save('c2', makeTree('dropped'));
    adapter.cancel('c2');
    await expect(cancelled).resolves.toBeUndefined();
    await vi.advanceTimersByTimeAsync(10000);
    expect(calls).toHaveLength(1);
  });

  it('reports load/save/delete failures through onError and rejects the caller', async () => {
    const onError = vi.fn();
    const fetchImpl: StorageFetch = () => Promise.resolve(jsonResponse(503, {}));
    const adapter = createRestApiAdapter({
      baseUrl: '/api/conversations',
      fetchImpl,
      onError,
      debounceMs: 0,
    });

    await expect(adapter.load('c1')).rejects.toThrow('Load failed with status 503');
    await expect(adapter.save('c1', makeTree('x'))).rejects.toThrow('Save failed with status 503');
    await expect(adapter.delete('c1')).rejects.toThrow('Delete failed with status 503');
    expect(onError).toHaveBeenCalledTimes(3);
  });

  it('rejects malformed payloads instead of hydrating a corrupt tree', async () => {
    const onError = vi.fn();
    const fetchImpl: StorageFetch = () => Promise.resolve(jsonResponse(200, { nodes: [], rootIds: [] }));
    const adapter = createRestApiAdapter({ baseUrl: '/api/conversations', fetchImpl, onError });

    await expect(adapter.load('c1')).rejects.toThrow('Invalid conversation payload');
    expect(onError).toHaveBeenCalledOnce();

    const hostile = createRestApiAdapter({
      baseUrl: '/api/conversations',
      fetchImpl: () =>
        Promise.resolve(
          jsonResponse(
            200,
            JSON.parse(
              '{"nodes":{},"rootIds":[],"activeLeafId":null,"activeArtifactId":null,"constructor":{"prototype":{"polluted":true}}}',
            ) as unknown,
          ),
        ),
    });
    await expect(hostile.load('c1')).rejects.toThrow('Invalid conversation payload');
  });
});

describe('useChatTree async storage', () => {
  it('hydrates from the adapter, saves commits and clears sync state', async () => {
    const adapter = createMemoryAdapter({ seed: { c1: makeTree('from cloud') } });
    const { result } = renderHook(() =>
      useChatTree(undefined, { conversationId: 'c1', storageAdapter: adapter }),
    );

    await waitFor(() => expect(result.current.state.nodes['n1']?.content).toBe('from cloud'));
    expect(result.current.isSyncing).toBe(false);
    expect(result.current.syncError).toBeNull();

    let replyId = '';
    await act(async () => {
      replyId = result.current.appendMessage('n1', 'assistant', 'local edit');
    });
    expect((await adapter.load('c1'))?.nodes[replyId]?.content).toBe('local edit');
    await waitFor(() => expect(result.current.isSyncing).toBe(false));
  });

  it('surfaces adapter failures as syncError', async () => {
    const adapter: ChatStorageAdapter = {
      load: () => Promise.reject(new Error('network down')),
      save: () => Promise.resolve(),
    };
    const { result } = renderHook(() =>
      useChatTree({ conversationId: 'c1', storageAdapter: adapter }),
    );

    await waitFor(() => expect(result.current.syncError).toBe('network down'));
    expect(result.current.isSyncing).toBe(false);
  });

  it('keeps local edits when a slow hydration resolves later', async () => {
    let resolveLoad: ((state: ChatTreeState | null) => void) | undefined;
    const adapter: ChatStorageAdapter = {
      load: () => new Promise((resolve) => { resolveLoad = resolve; }),
      save: () => Promise.resolve(),
    };
    const { result } = renderHook(() =>
      useChatTree({ conversationId: 'c1', storageAdapter: adapter }),
    );

    let localId = '';
    act(() => {
      localId = result.current.appendMessage(null, 'user', 'typed first');
    });
    await act(async () => {
      resolveLoad?.(makeTree('stale cloud'));
    });
    await waitFor(() => expect(result.current.isSyncing).toBe(false));

    expect(result.current.state.nodes[localId]?.content).toBe('typed first');
    expect(result.current.state.nodes['n1']).toBeUndefined();
  });

  it('tracks in-flight saves with isSyncing', async () => {
    let resolveSave: (() => void) | undefined;
    const adapter: ChatStorageAdapter = {
      load: () => Promise.resolve(null),
      save: () => new Promise<void>((resolve) => { resolveSave = resolve; }),
    };
    const { result } = renderHook(() =>
      useChatTree({ conversationId: 'c1', storageAdapter: adapter }),
    );
    await waitFor(() => expect(result.current.isSyncing).toBe(false));

    act(() => {
      result.current.appendMessage(null, 'user', 'hello');
    });
    await waitFor(() => expect(result.current.isSyncing).toBe(true));

    await act(async () => {
      resolveSave?.();
    });
    await waitFor(() => expect(result.current.isSyncing).toBe(false));
  });
});
