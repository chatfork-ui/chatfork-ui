import { describe, expect, it, vi } from 'vitest';
import type { MessageUpdate } from '../../hooks/use-chat-tree';
import type { Artifact, MessageRole } from '../../types/chat';
import {
  advanceArtifactStream,
  createArtifactStreamState,
  defaultParseEvent,
  extractSseData,
  finalizeArtifactStream,
  streamToChatTree,
  type ChatTreeSink,
  type FetchLike,
  type StreamReader,
  type StreamResponse,
} from './sse-adapter';

interface Appended {
  parentId: string | null;
  role: MessageRole;
  content: string;
}

interface Patch {
  nodeId: string;
  updates: MessageUpdate;
}

function createSink() {
  const appended: Appended[] = [];
  const patches: Patch[] = [];
  const sink: ChatTreeSink = {
    activeLeafId: 'leaf_0',
    appendMessage: (parentId, role, content) => {
      const id = `node_${appended.length}`;
      appended.push({ parentId, role, content });
      return id;
    },
    updateMessage: (nodeId, updates) => {
      patches.push({ nodeId, updates });
    },
  };
  return { sink, appended, patches };
}

/** Builds a stub transport that emits raw SSE chunks from a `ReadableStream`-like body. */
function createFetch(chunks: string[], holdOpen = false): FetchLike {
  const encoder = new TextEncoder();
  return (_url, init) => {
    let index = 0;
    const body: StreamResponse['body'] = {
      getReader(): StreamReader {
        return {
          read: () => {
            const chunk = chunks[index];
            if (chunk !== undefined) {
              index += 1;
              return Promise.resolve({ done: false, value: encoder.encode(chunk) });
            }
            if (!holdOpen || init.signal?.aborted === true) {
              return Promise.resolve({ done: true, value: undefined });
            }
            return new Promise((_resolve, reject) => {
              init.signal?.addEventListener('abort', () => reject(new Error('aborted')), {
                once: true,
              });
            });
          },
          cancel: () => Promise.resolve(),
        };
      },
    };
    return Promise.resolve({
      ok: true,
      status: 200,
      body,
      text: () => Promise.resolve(''),
    });
  };
}

function contentPatches(patches: Patch[]): string[] {
  return patches.flatMap((patch) =>
    patch.updates.content === undefined ? [] : [patch.updates.content],
  );
}

describe('SSE parsing helpers', () => {
  it('splits complete events and carries an incomplete tail forward', () => {
    const first = extractSseData('data: one\n\ndata: two\n\nda');
    expect(first.payloads).toEqual(['one', 'two']);
    expect(first.rest).toBe('da');

    const second = extractSseData(`${first.rest}ta: three\n\n`);
    expect(second.payloads).toEqual(['three']);
    expect(second.rest).toBe('');
  });

  it('reads deltas from OpenAI, Gemini, Vercel and plain-text payloads', () => {
    expect(defaultParseEvent('{"choices":[{"delta":{"content":"Hi"}}]}')).toBe('Hi');
    expect(defaultParseEvent('{"candidates":[{"content":{"parts":[{"text":"Hey"}]}}]}')).toBe('Hey');
    expect(defaultParseEvent('{"delta":"Yo"}')).toBe('Yo');
    expect(defaultParseEvent('just text')).toBe('just text');
    expect(defaultParseEvent('[DONE]')).toBeNull();
    expect(defaultParseEvent('{}')).toBeNull();
  });

  it('resolves artifact tags split across chunk boundaries', () => {
    let state = createArtifactStreamState();
    for (const delta of [
      'Before <art',
      'ifact type="html" title="Widget.html" language="html"><h1>Hi</h1></artif',
      'act> After',
    ]) {
      state = advanceArtifactStream(state, delta);
    }
    state = finalizeArtifactStream(state);

    expect(state.visible).toBe('Before  After');
    expect(state.completed).toEqual([
      { tag: { type: 'html', title: 'Widget.html', language: 'html' }, content: '<h1>Hi</h1>' },
    ]);
    expect(state.pending).toBe('');
  });

  it('finalizes an unclosed artifact tag and supports multiple blocks', () => {
    let state = createArtifactStreamState();
    state = advanceArtifactStream(
      state,
      '<artifact type="svg" title="Logo.svg"><svg/></artifact><artifact type="code" title="App.tsx" language="tsx">const x = 1;',
    );
    state = finalizeArtifactStream(state);

    expect(state.visible).toBe('');
    expect(state.completed.map((draft) => draft.tag.title)).toEqual(['Logo.svg', 'App.tsx']);
    expect(state.completed[1]?.content).toBe('const x = 1;');
  });
});

describe('streamToChatTree', () => {
  it('streams chunks into one assistant node and marks it completed', async () => {
    const { sink, appended, patches } = createSink();
    const fetchImpl = createFetch([
      'data: {"choices":[{"delta":{"content":"Hello"}}]}\n',
      '\ndata: {"choices":[{"delta":{"content":", world"}}]}\n\n',
      'data: [DONE]\n\n',
    ]);

    const result = await streamToChatTree({
      url: '/api/chat',
      prompt: 'Say hi',
      tree: sink,
      model: 'gpt-4o',
      fetchImpl,
    });

    expect(appended).toEqual([
      { parentId: 'leaf_0', role: 'user', content: 'Say hi' },
      { parentId: 'node_0', role: 'assistant', content: '' },
    ]);
    expect(result.assistantId).toBe('node_1');
    expect(result.content).toBe('Hello, world');
    expect(result.aborted).toBe(false);
    expect(result.artifact).toBeNull();
    expect(contentPatches(patches)).toEqual(['Hello', 'Hello, world']);
    expect(patches[0]?.updates.metadata).toEqual({ status: 'streaming', model: 'gpt-4o' });
    expect(patches.at(-1)?.updates.metadata?.status).toBe('completed');
  });

  it('extracts an <artifact> block from the stream without leaking markup', async () => {
    const { sink, patches } = createSink();
    const onArtifact = vi.fn<(artifact: Artifact) => void>();
    const fetchImpl = createFetch([
      'data: Before <art\n\n',
      'data: ifact type="html" title="Counter.html"><h1>Hi</h1></artif\n\n',
      'data: act> After\n\n',
    ]);
    let id = 0;

    const result = await streamToChatTree({
      url: '/api/chat',
      prompt: 'Build a widget',
      tree: sink,
      parseEvent: (data) => data,
      artifactIdFactory: () => `artifact_${++id}`,
      onArtifact,
      fetchImpl,
    });

    expect(result.content).toBe('Before  After');
    expect(result.artifact).toMatchObject({
      id: 'artifact_1',
      title: 'Counter.html',
      type: 'html',
      content: '<h1>Hi</h1>',
      version: 1,
    });
    expect(onArtifact).toHaveBeenCalledTimes(1);
    expect(contentPatches(patches).some((value) => value.includes('<artifact'))).toBe(false);

    // Every live update reuses the same id, so the artifact panel never remounts.
    const artifactIds = patches.flatMap((patch) =>
      patch.updates.artifact === undefined ? [] : [patch.updates.artifact.id],
    );
    expect(new Set(artifactIds).size).toBe(1);
  });

  it('aborts with an AbortController and keeps the partial answer', async () => {
    const { sink, patches } = createSink();
    const controller = new AbortController();
    const encoder = new TextEncoder();
    let reads = 0;
    let passedSignal: AbortSignal | null | undefined;

    const fetchImpl: FetchLike = (_url, init) => {
      passedSignal = init.signal;
      return Promise.resolve({
        ok: true,
        status: 200,
        body: {
          getReader(): StreamReader {
            return {
              read: () => {
                reads += 1;
                if (reads === 1) {
                  return Promise.resolve({
                    done: false,
                    value: encoder.encode('data: {"text":"Partial"}\n\n'),
                  });
                }
                controller.abort();
                return Promise.reject(new Error('The operation was aborted'));
              },
              cancel: () => Promise.resolve(),
            };
          },
        },
        text: () => Promise.resolve(''),
      });
    };

    const result = await streamToChatTree({
      url: '/api/chat',
      prompt: 'Long answer',
      tree: sink,
      signal: controller.signal,
      fetchImpl,
    });

    expect(result.aborted).toBe(true);
    expect(result.content).toBe('Partial');
    expect(passedSignal?.aborted).toBe(true);
    expect(patches.at(-1)?.updates.metadata?.status).toBe('completed');
    expect(patches.some((patch) => patch.updates.metadata?.status === 'error')).toBe(false);
  });

  it('passes a custom request and reports transport failures as an error status', async () => {
    const { sink, patches } = createSink();
    let captured: RequestInit | undefined;
    const fetchImpl: FetchLike = (_url, init) => {
      captured = init;
      return Promise.resolve({
        ok: false,
        status: 503,
        body: null,
        text: () => Promise.resolve(''),
      });
    };

    await expect(
      streamToChatTree({
        url: '/api/chat',
        prompt: 'Hi',
        tree: sink,
        buildRequest: (prompt) => ({
          headers: { Authorization: 'Bearer key', 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt }),
        }),
        fetchImpl,
      }),
    ).rejects.toThrow('503');

    expect(JSON.parse(String(captured?.body))).toEqual({ prompt: 'Hi' });
    expect(captured?.signal).toBeDefined();
    expect(patches.at(-1)?.updates.metadata?.status).toBe('error');
  });
});
