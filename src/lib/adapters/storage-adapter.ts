import type { ChatTreeState } from '../../types/chat';

/**
 * Provider-agnostic persistence for conversation trees.
 *
 * Modeled after an auth-style adapter: the core never imports a database client.
 * A backend (Postgres, Supabase, Prisma, Drizzle, a REST API, or a plain Map)
 * implements this contract and is handed to `useChatTree`.
 */
export interface ChatStorageAdapter {
  /** Returns the stored tree, or `null` when the conversation does not exist. */
  load(conversationId: string): Promise<ChatTreeState | null>;
  /** Persists a full normalized snapshot; a no-op implementation is valid for read-only backends. */
  save(conversationId: string, state: ChatTreeState): Promise<void>;
  /** Optional hard delete; the UI never requires it, so adapters may omit it. */
  delete?(conversationId: string): Promise<void>;
}

/** Shallow shape guard for untrusted payloads coming back from a storage provider. */
export function isChatTreeState(value: unknown): value is ChatTreeState {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  const nodes = record['nodes'];
  return (
    typeof nodes === 'object' && nodes !== null && !Array.isArray(nodes) &&
    Array.isArray(record['rootIds']) &&
    (record['activeLeafId'] === null || typeof record['activeLeafId'] === 'string') &&
    (record['activeArtifactId'] === null || typeof record['activeArtifactId'] === 'string')
  );
}

/** Trees are plain JSON data; the round-trip prevents callers from mutating a store by reference. */
function cloneState(state: ChatTreeState): ChatTreeState {
  const parsed: unknown = JSON.parse(JSON.stringify(state));
  return parsed as ChatTreeState;
}

function errorFrom(value: unknown): Error {
  return value instanceof Error ? value : new Error(String(value));
}

/* -------------------------------------------------------------------------- */
/* In-memory                                                                   */
/* -------------------------------------------------------------------------- */

export interface MemoryAdapterOptions {
  /** Optional initial conversations, cloned on construction. */
  seed?: Readonly<Record<string, ChatTreeState>> | undefined;
}

export interface MemoryStorageAdapter extends ChatStorageAdapter {
  delete(conversationId: string): Promise<void>;
  /** Drops every conversation; handy between tests or ephemeral sessions. */
  clear(): void;
}

/** Isolated, SSR-safe store used for tests, demos and ephemeral sessions. */
export function createMemoryAdapter(options?: MemoryAdapterOptions | undefined): MemoryStorageAdapter {
  const store = new Map<string, ChatTreeState>();

  if (options?.seed !== undefined) {
    for (const [id, state] of Object.entries(options.seed)) {
      if (isChatTreeState(state)) store.set(id, cloneState(state));
    }
  }

  return {
    async load(conversationId) {
      const stored = store.get(conversationId);
      return stored === undefined ? null : cloneState(stored);
    },
    async save(conversationId, state) {
      store.set(conversationId, cloneState(state));
    },
    async delete(conversationId) {
      store.delete(conversationId);
    },
    clear() {
      store.clear();
    },
  };
}

/* -------------------------------------------------------------------------- */
/* localStorage                                                                */
/* -------------------------------------------------------------------------- */

export interface LocalStorageAdapter extends ChatStorageAdapter {
  delete(conversationId: string): Promise<void>;
}

/**
 * Async wrapper over `localStorage` with an optional key prefix.
 * SSR, denied storage, quota errors and corrupt JSON all fall back silently.
 */
export function createLocalStorageAdapter(prefix = 'chatfork:'): LocalStorageAdapter {
  const keyFor = (conversationId: string): string => `${prefix}${conversationId}`;

  return {
    async load(conversationId) {
      if (typeof window === 'undefined') return null;
      try {
        const raw = window.localStorage.getItem(keyFor(conversationId));
        if (raw === null) return null;
        const parsed: unknown = JSON.parse(raw);
        return isChatTreeState(parsed) ? parsed : null;
      } catch {
        return null;
      }
    },
    async save(conversationId, state) {
      if (typeof window === 'undefined') return;
      try {
        window.localStorage.setItem(keyFor(conversationId), JSON.stringify(state));
      } catch {
        // Best effort, matching the hook's original persistKey behaviour.
      }
    },
    async delete(conversationId) {
      if (typeof window === 'undefined') return;
      try {
        window.localStorage.removeItem(keyFor(conversationId));
      } catch {
        // Best effort.
      }
    },
  };
}

/* -------------------------------------------------------------------------- */
/* REST API                                                                    */
/* -------------------------------------------------------------------------- */

/** Structural subset of `Response`; native `fetch` and test doubles both satisfy it. */
export interface StorageResponse {
  readonly ok: boolean;
  readonly status: number;
  json(): Promise<unknown>;
}

export type StorageFetch = (url: string, init: RequestInit) => Promise<StorageResponse>;

export interface RestApiAdapterOptions {
  /** Collection endpoint, e.g. `/api/conversations` (trailing slashes are ignored). */
  baseUrl: string;
  /** Extra headers for every request: auth tokens, tenant ids, API keys. */
  headers?: Record<string, string> | undefined;
  /** Save batching window in milliseconds. Default: 600. */
  debounceMs?: number | undefined;
  /** Injectable transport for tests or custom clients. Defaults to global `fetch`. */
  fetchImpl?: StorageFetch | undefined;
  /** Notified on every load/save/delete failure, in addition to the promise rejection. */
  onError?: ((error: Error) => void) | undefined;
}

export interface RestApiStorageAdapter extends ChatStorageAdapter {
  delete(conversationId: string): Promise<void>;
  /** Writes all pending batches immediately; awaits the in-flight requests. */
  flush(conversationId?: string | undefined): Promise<void>;
  /** Drops pending batches without writing (their save promises resolve). */
  cancel(conversationId?: string | undefined): void;
}

interface SaveBatch {
  state: ChatTreeState;
  resolve: Array<() => void>;
  reject: Array<(error: Error) => void>;
}

const defaultFetch: StorageFetch = (url, init) => fetch(url, init);

/**
 * REST adapter for any backend exposing `/api/conversations/:id`.
 *
 * `save()` is debounced per conversation: rapid streaming commits collapse into
 * one POST carrying the latest snapshot, and every collapsed caller observes the
 * same outcome. `flush()` is available for route changes/unmount; `cancel()`
 * discards pending writes.
 */
export function createRestApiAdapter(options: RestApiAdapterOptions): RestApiStorageAdapter {
  const {
    baseUrl,
    headers,
    debounceMs = 600,
    fetchImpl = defaultFetch,
    onError,
  } = options;
  const base = baseUrl.replace(/\/+$/, '');
  const extraHeaders = headers === undefined ? {} : { ...headers };
  const endpointFor = (conversationId: string): string =>
    `${base}/${encodeURIComponent(conversationId)}`;

  const pending = new Map<string, SaveBatch>();
  const timers = new Map<string, ReturnType<typeof setTimeout>>();

  const report = (value: unknown): Error => {
    const error = errorFrom(value);
    onError?.(error);
    return error;
  };

  const clearTimer = (conversationId: string): void => {
    const timer = timers.get(conversationId);
    if (timer !== undefined) clearTimeout(timer);
    timers.delete(conversationId);
  };

  /** Resolves itself even on failure: individual save callers already got a rejection. */
  const flushOne = async (conversationId: string): Promise<void> => {
    const batch = pending.get(conversationId);
    if (batch === undefined) return;
    pending.delete(conversationId);

    try {
      const response = await fetchImpl(endpointFor(conversationId), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...extraHeaders },
        body: JSON.stringify(batch.state),
      });
      if (!response.ok) throw new Error(`Save failed with status ${response.status}`);
      for (const resolve of batch.resolve) resolve();
    } catch (cause) {
      const error = report(cause);
      for (const reject of batch.reject) reject(error);
    }
  };

  return {
    async load(conversationId) {
      const response = await fetchImpl(endpointFor(conversationId), {
        method: 'GET',
        headers: { Accept: 'application/json', ...extraHeaders },
      });
      if (response.status === 404) return null;
      if (!response.ok) throw report(new Error(`Load failed with status ${response.status}`));

      const payload: unknown = await response.json();
      if (!isChatTreeState(payload)) throw report(new Error('Invalid conversation payload'));
      return payload;
    },

    save(conversationId, state) {
      return new Promise<void>((resolve, reject) => {
        const batch = pending.get(conversationId);
        if (batch === undefined) {
          pending.set(conversationId, { state, resolve: [resolve], reject: [reject] });
        } else {
          batch.state = state;
          batch.resolve.push(resolve);
          batch.reject.push(reject);
        }

        clearTimer(conversationId);
        timers.set(
          conversationId,
          setTimeout(() => {
            timers.delete(conversationId);
            void flushOne(conversationId);
          }, debounceMs),
        );
      });
    },

    async delete(conversationId) {
      const response = await fetchImpl(endpointFor(conversationId), {
        method: 'DELETE',
        headers: { ...extraHeaders },
      });
      if (!response.ok && response.status !== 404) {
        throw report(new Error(`Delete failed with status ${response.status}`));
      }
    },

    async flush(conversationId) {
      const ids = conversationId === undefined ? [...pending.keys()] : [conversationId];
      for (const id of ids) {
        clearTimer(id);
        await flushOne(id);
      }
    },

    cancel(conversationId) {
      const ids = conversationId === undefined ? [...pending.keys()] : [conversationId];
      for (const id of ids) {
        clearTimer(id);
        const batch = pending.get(id);
        if (batch === undefined) continue;
        pending.delete(id);
        for (const resolve of batch.resolve) resolve();
      }
    },
  };
}
