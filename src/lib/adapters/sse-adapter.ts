import type { MessageUpdate } from '../../hooks/use-chat-tree';
import type { Artifact, ArtifactType, MessageRole } from '../../types/chat';

/**
 * A tiny, dependency-free transport adapter between any streaming backend and
 * `useChatTree`. It knows nothing about React: it only calls `appendMessage` and
 * `updateMessage`, so OpenAI-compatible, Gemini and custom SSE endpoints all
 * normalize to the same tree operations at the edge.
 */

/** Structural subset of `Response`; native `fetch` and test doubles both satisfy it. */
export interface StreamReader {
  read(): Promise<{ done: boolean; value: Uint8Array | undefined }>;
  cancel(): Promise<void>;
}

export interface StreamResponse {
  readonly ok: boolean;
  readonly status: number;
  readonly body: { getReader(): StreamReader } | null;
  text(): Promise<string>;
}

export type FetchLike = (url: string, init: RequestInit) => Promise<StreamResponse>;

/** The minimal `useChatTree` surface the adapter needs. A hook result satisfies it. */
export interface ChatTreeSink {
  activeLeafId: string | null;
  appendMessage: (
    parentId: string | null,
    role: MessageRole,
    content: string,
    artifact?: Artifact | undefined,
  ) => string;
  updateMessage: (nodeId: string, updates: MessageUpdate) => void;
}

export interface StreamToChatTreeOptions {
  /** Streaming endpoint (POST by default). */
  url: string;
  /** User prompt; also appended as a user node before the stream starts. */
  prompt: string;
  tree: ChatTreeSink;
  /** Abort the stream from the outside via `AbortController.signal`. */
  signal?: AbortSignal | undefined;
  /** Override the request for any provider (headers, body, credentials, method). */
  buildRequest?: ((prompt: string) => RequestInit) | undefined;
  /** Convert an SSE `data:` payload into a text delta; return null to skip it. */
  parseEvent?: ((data: string) => string | null) | undefined;
  /** Injectable transport, mainly for tests. Defaults to the global `fetch`. */
  fetchImpl?: FetchLike | undefined;
  /** Optional model label shown in the message footer. */
  model?: string | undefined;
  /** Artifact id factory; defaults to `crypto.randomUUID` with a counter fallback. */
  artifactIdFactory?: (() => string) | undefined;
  /** Notified once per completed artifact block. */
  onArtifact?: ((artifact: Artifact) => void) | undefined;
}

export interface StreamResult {
  assistantId: string;
  /** Visible text with artifact markup removed. */
  content: string;
  artifact: Artifact | null;
  aborted: boolean;
}

export interface ArtifactTag {
  type: ArtifactType;
  title: string;
  language?: string | undefined;
}

export interface ArtifactDraft {
  tag: ArtifactTag;
  content: string;
}

/** Immutable state of the incremental `<artifact>` tag parser. */
export interface ArtifactStreamState {
  /** Text safe to render in a chat bubble (all artifact markup stripped). */
  visible: string;
  /** Body of the artifact currently streaming, or null when outside a block. */
  artifactBody: string | null;
  /** Attributes of the current or most recent opening tag. */
  tag: ArtifactTag | null;
  /** Fully closed artifact blocks, in stream order. */
  completed: ArtifactDraft[];
  /** Unresolved tail that may still become a tag when more chunks arrive. */
  pending: string;
}

const OPEN_TAG = '<artifact';
const CLOSE_TAG = '</artifact>';
const OPEN_TAG_PATTERN = /<artifact(?=[\s>])/i;
const ATTRIBUTE_PATTERN = /([\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g;
const ARTIFACT_TYPES: readonly string[] = ['code', 'html', 'markdown', 'svg'];
const DEFAULT_TAG: ArtifactTag = { type: 'code', title: 'Untitled artifact' };

export function createArtifactStreamState(): ArtifactStreamState {
  return { visible: '', artifactBody: null, tag: null, completed: [], pending: '' };
}

function isArtifactType(value: string | undefined): value is ArtifactType {
  return value !== undefined && ARTIFACT_TYPES.includes(value);
}

function parseArtifactTag(raw: string): ArtifactTag {
  const attributes: Record<string, string> = {};
  for (const match of raw.matchAll(ATTRIBUTE_PATTERN)) {
    attributes[match[1]?.toLowerCase() ?? ''] = match[2] ?? match[3] ?? match[4] ?? '';
  }

  const rawType = attributes['type']?.toLowerCase();
  const title = attributes['title']?.trim() || DEFAULT_TAG.title;
  const language = attributes['language']?.trim();

  return {
    type: isArtifactType(rawType) ? rawType : 'code',
    title,
    ...(language !== undefined && language !== '' ? { language } : {}),
  };
}

/** Trailing characters that could be the beginning of `tag` (up to `maxLength`). */
function partialTagLength(text: string, tag: string, maxLength: number): number {
  const upper = Math.min(text.length, maxLength);
  for (let length = upper; length > 0; length -= 1) {
    if (text.slice(-length).toLowerCase() === tag.slice(0, length).toLowerCase()) return length;
  }
  return 0;
}

/**
 * Feeds one stream delta into the artifact parser.
 *
 * Tags can be split across arbitrary chunk boundaries, so any tail that looks
 * like a partial `<artifact ...>` or `</artifact>` is held in `pending` until
 * the next delta resolves it. Pure so it is trivially unit-testable.
 */
export function advanceArtifactStream(
  state: ArtifactStreamState,
  delta: string,
): ArtifactStreamState {
  let visible = state.visible;
  let artifactBody = state.artifactBody;
  let tag = state.tag;
  let completed = state.completed;
  let pending = state.pending + delta;

  for (;;) {
    if (artifactBody === null) {
      const match = OPEN_TAG_PATTERN.exec(pending);
      if (match === null) {
        const hold = partialTagLength(pending, OPEN_TAG, OPEN_TAG.length);
        visible += pending.slice(0, pending.length - hold);
        pending = pending.slice(pending.length - hold);
        break;
      }

      const end = pending.indexOf('>', match.index);
      if (end === -1) {
        visible += pending.slice(0, match.index);
        pending = pending.slice(match.index);
        break;
      }

      visible += pending.slice(0, match.index);
      tag = parseArtifactTag(pending.slice(match.index, end + 1));
      artifactBody = '';
      pending = pending.slice(end + 1);
      continue;
    }

    const closeIndex = pending.toLowerCase().indexOf(CLOSE_TAG);
    if (closeIndex !== -1) {
      const body = (artifactBody + pending.slice(0, closeIndex)).trim();
      completed = [...completed, { tag: tag ?? DEFAULT_TAG, content: body }];
      artifactBody = null;
      pending = pending.slice(closeIndex + CLOSE_TAG.length);
      continue;
    }

    const hold = partialTagLength(pending, CLOSE_TAG, CLOSE_TAG.length - 1);
    artifactBody += pending.slice(0, pending.length - hold);
    pending = pending.slice(pending.length - hold);
    break;
  }

  return { visible, artifactBody, tag, completed, pending };
}

/** Flushes the held tail at end-of-stream, tolerating an unclosed artifact tag. */
export function finalizeArtifactStream(state: ArtifactStreamState): ArtifactStreamState {
  const { pending, artifactBody, tag, completed, visible } = state;
  if (artifactBody === null) {
    return { ...state, visible: visible + pending, pending: '' };
  }
  return {
    ...state,
    artifactBody: null,
    completed: [...completed, { tag: tag ?? DEFAULT_TAG, content: (artifactBody + pending).trim() }],
    pending: '',
  };
}

/** Splits an SSE buffer into complete `data:` payloads, carrying the tail forward. */
export function extractSseData(buffer: string): { payloads: string[]; rest: string } {
  const parts = buffer.replace(/\r\n/g, '\n').split('\n\n');
  const rest = parts.pop() ?? '';
  const payloads: string[] = [];

  for (const part of parts) {
    const lines = part
      .split('\n')
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice(5).trimStart());
    if (lines.length > 0) payloads.push(lines.join('\n'));
  }

  return { payloads, rest };
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function firstString(...values: unknown[]): string | null {
  for (const value of values) {
    if (typeof value === 'string' && value !== '') return value;
  }
  return null;
}

/** Reads a delta from OpenAI, Gemini, Vercel AI SDK and simple `{text}` payloads. */
function extractDelta(payload: Record<string, unknown>): string | null {
  const choices = payload['choices'];
  const choice = Array.isArray(choices) ? asRecord(choices[0]) : null;
  const delta = choice === null ? null : asRecord(choice['delta']);
  const candidates = payload['candidates'];
  const candidate = Array.isArray(candidates) ? asRecord(candidates[0]) : null;
  const content = candidate === null ? null : asRecord(candidate['content']);
  const parts = content === null ? null : content['parts'];
  const part = Array.isArray(parts) ? asRecord(parts[0]) : null;

  return firstString(
    delta?.['content'],
    delta?.['text'],
    payload['delta'],
    part?.['text'],
    payload['text'],
    payload['content'],
    asRecord(payload['message'])?.['content'],
    choice?.['text'],
  );
}

/** Default SSE payload parser: JSON provider shapes, plain text, `[DONE]`. */
export function defaultParseEvent(data: string): string | null {
  const trimmed = data.trim();
  if (trimmed === '' || trimmed === '[DONE]') return null;
  if (!trimmed.startsWith('{')) return trimmed;

  try {
    const parsed: unknown = JSON.parse(trimmed);
    const record = asRecord(parsed);
    return record === null ? null : extractDelta(record);
  } catch {
    // Malformed JSON is still a valid plain-text delta.
    return trimmed;
  }
}

const defaultFetch: FetchLike = (url, init) => fetch(url, init);

let artifactCounter = 0;
function createArtifactId(): string {
  artifactCounter += 1;
  const uuid = globalThis.crypto?.randomUUID?.();
  return `artifact_${uuid ?? `${Date.now().toString(36)}_${artifactCounter.toString(36)}`}`;
}

function buildArtifact(tag: ArtifactTag, content: string, id: string): Artifact {
  return {
    ...(tag.language !== undefined ? { language: tag.language } : {}),
    id,
    title: tag.title,
    type: tag.type,
    content,
    version: 1,
    createdAt: Date.now(),
  };
}

/**
 * Sends a prompt to any streaming endpoint and mirrors the response into a chat tree.
 *
 * Appends a user + empty assistant node, streams visible text into `content`,
 * extracts `<artifact ...>` blocks into live `Artifact`s, and marks the node
 * `completed` / `error`. Aborting via `signal` keeps the partial answer.
 */
export async function streamToChatTree(options: StreamToChatTreeOptions): Promise<StreamResult> {
  const {
    url,
    prompt,
    tree,
    signal,
    buildRequest,
    parseEvent = defaultParseEvent,
    fetchImpl = defaultFetch,
    model,
    artifactIdFactory = createArtifactId,
    onArtifact,
  } = options;

  // One internal controller so the external signal and fetch share a lifetime.
  const controller = new AbortController();
  const forwardAbort = (): void => controller.abort();
  if (signal?.aborted === true) controller.abort();
  else signal?.addEventListener('abort', forwardAbort, { once: true });

  const userId = tree.appendMessage(tree.activeLeafId, 'user', prompt);
  const assistantId = tree.appendMessage(userId, 'assistant', '');
  tree.updateMessage(assistantId, {
    metadata: { status: 'streaming', ...(model !== undefined ? { model } : {}) },
  });

  let state = createArtifactStreamState();
  let artifact: Artifact | null = null;
  let liveArtifactId: string | null = null;
  let deltaCount = 0;
  const startedAt = Date.now();

  const applyState = (next: ArtifactStreamState): void => {
    if (next.visible !== state.visible) tree.updateMessage(assistantId, { content: next.visible });

    // A stable id per block keeps the artifact panel mounted while content streams.
    if (next.artifactBody !== null && next.tag !== null) {
      if (liveArtifactId === null) liveArtifactId = artifactIdFactory();
      const live = buildArtifact(next.tag, next.artifactBody, liveArtifactId);
      artifact = live;
      tree.updateMessage(assistantId, { artifact: live });
    }

    for (const draft of next.completed.slice(state.completed.length)) {
      const final = buildArtifact(draft.tag, draft.content, liveArtifactId ?? artifactIdFactory());
      artifact = final;
      liveArtifactId = null;
      tree.updateMessage(assistantId, { artifact: final });
      onArtifact?.(final);
    }

    state = next;
  };

  const handleDelta = (delta: string): void => {
    deltaCount += 1;
    applyState(advanceArtifactStream(state, delta));
  };

  try {
    const init: RequestInit = {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
      body: JSON.stringify({ messages: [{ role: 'user', content: prompt }] }),
      signal: controller.signal,
      ...buildRequest?.(prompt),
    };

    const response = await fetchImpl(url, init);
    if (!response.ok) throw new Error(`Stream request failed with status ${response.status}`);

    if (response.body === null) {
      const text = await response.text();
      handleDelta(parseEvent(text) ?? text);
    } else {
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (!controller.signal.aborted) {
        const { done, value } = await reader.read();
        if (done) {
          buffer += decoder.decode();
          break;
        }
        if (value !== undefined) buffer += decoder.decode(value, { stream: true });

        const { payloads, rest } = extractSseData(buffer);
        buffer = rest;
        for (const payload of payloads) {
          const delta = parseEvent(payload);
          if (delta !== null && delta !== '') handleDelta(delta);
        }
      }

      // Some servers omit the final blank line; treat the tail as one last event.
      const tail = buffer.trim();
      if (tail !== '') {
        const payload = tail.startsWith('data:') ? tail.slice(5).trimStart() : tail;
        const delta = parseEvent(payload);
        if (delta !== null && delta !== '') handleDelta(delta);
      }
      if (controller.signal.aborted) await reader.cancel().catch(() => undefined);
    }

    applyState(finalizeArtifactStream(state));
    const elapsed = Math.max((Date.now() - startedAt) / 1000, 0.001);
    tree.updateMessage(assistantId, {
      metadata: { status: 'completed', tokensPerSecond: Math.round((deltaCount / elapsed) * 10) / 10 },
    });
  } catch (error) {
    if (controller.signal.aborted) {
      applyState(finalizeArtifactStream(state));
      tree.updateMessage(assistantId, { metadata: { status: 'completed' } });
    } else {
      tree.updateMessage(assistantId, { metadata: { status: 'error' } });
      throw error;
    }
  } finally {
    signal?.removeEventListener('abort', forwardAbort);
  }

  return { assistantId, content: state.visible, artifact, aborted: controller.signal.aborted };
}
