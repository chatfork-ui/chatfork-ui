import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { isChatTreeState, type ChatStorageAdapter } from '../lib/adapters/storage-adapter';
import type {
  Artifact,
  Attachment,
  BranchInfo,
  ChatNode,
  ChatNodeMetadata,
  ChatTreeState,
  MessageRole,
} from '../types/chat';

/** A partial node patch; metadata is shallow-merged so streaming can set one field at a time. */
export interface MessageUpdate {
  content?: string | undefined;
  artifact?: Artifact | undefined;
  attachments?: Attachment[] | undefined;
  reasoning?: string | undefined;
  reasoningDurationMs?: number | undefined;
  metadata?: Partial<ChatNodeMetadata> | undefined;
}

export interface UseChatTreeOptions {
  /** When set, the tree is hydrated from and mirrored to `localStorage` synchronously. */
  persistKey?: string | undefined;
  /** Id passed to `storageAdapter.load/save`. Inert unless an adapter is also supplied. */
  conversationId?: string | undefined;
  /** Optional async provider (Postgres, Supabase, REST, memory). No runtime DB dependency. */
  storageAdapter?: ChatStorageAdapter | undefined;
}

export interface UseChatTreeResult {
  state: ChatTreeState;
  /** Root-to-leaf ordered nodes of the currently active conversation path. */
  activeThread: ChatNode[];
  /** The artifact selected in the side panel, if it still exists in the tree. */
  activeArtifact: Artifact | null;
  /** Branch metadata for `nodeId`, or null when the node has no siblings. */
  getBranchInfo: (nodeId: string) => BranchInfo | null;
  appendMessage: (
    parentId: string | null,
    role: MessageRole,
    content: string,
    artifact?: Artifact | undefined,
    attachments?: Attachment[] | undefined,
  ) => string;
  updateMessage: (nodeId: string, updates: MessageUpdate) => void;
  /** Revisions an artifact in place: bumps `version` and snapshots `previousContent`. */
  updateArtifactWithHistory: (nodeId: string, newContent: string, newTitle?: string) => boolean;
  editAndBranch: (nodeId: string, newContent: string) => string | null;
  switchBranch: (nodeId: string, direction: 'prev' | 'next') => void;
  /** Jumps to a node's branch (descending to its latest descendant). */
  setActiveLeaf: (nodeId: string) => void;
  setActiveArtifact: (artifactId: string | null) => void;
  /** Pretty-printed snapshot of the normalized tree, ready to inspect or download. */
  exportTreeJson: () => string;
  /** True while an adapter hydration or save is in flight. Always false without an adapter. */
  isSyncing: boolean;
  /** Last adapter error message, or null when the most recent sync succeeded. */
  syncError: string | null;
}

export function createEmptyTree(): ChatTreeState {
  return { nodes: {}, rootIds: [], activeLeafId: null, activeArtifactId: null };
}

function isTreeState(value: ChatTreeState | UseChatTreeOptions | undefined): value is ChatTreeState {
  return value !== undefined && 'nodes' in value;
}

function syncErrorFrom(value: unknown): string {
  return value instanceof Error ? value.message : String(value);
}

/** Reads the persisted tree once at mount; SSR, denied storage and bad JSON all fall back. */
function hydrateState(key: string | undefined, fallback: ChatTreeState): ChatTreeState {
  if (key === undefined || typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    const parsed: unknown = JSON.parse(raw);
    return isChatTreeState(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function persistState(key: string | undefined, state: ChatTreeState): void {
  if (key === undefined || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(state));
  } catch {
    // Private mode / quota exceeded: persistence is best-effort, never fatal.
  }
}

let idCounter = 0;

/** `crypto.randomUUID` covers browsers and Node 18+; the counter keeps SSR/tests deterministic. */
function createId(prefix: string): string {
  const uuid = globalThis.crypto?.randomUUID?.();
  if (uuid) return `${prefix}_${uuid}`;
  idCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${idCounter.toString(36)}`;
}

interface CreateNodeOptions {
  parentId: string | null;
  role: MessageRole;
  content: string;
  artifact?: Artifact | undefined;
  attachments?: Attachment[] | undefined;
  metadata?: ChatNodeMetadata | undefined;
}

function createNode(options: CreateNodeOptions): ChatNode {
  return {
    id: createId('node'),
    parentId: options.parentId,
    childrenIds: [],
    role: options.role,
    content: options.content,
    createdAt: Date.now(),
    metadata: options.metadata ?? { status: 'completed' },
    // With exactOptionalPropertyTypes, only declare optional fields when supplied.
    ...(options.artifact !== undefined ? { artifact: options.artifact } : {}),
    ...(options.attachments !== undefined ? { attachments: options.attachments } : {}),
  };
}

/** Links a new node into the tree immutably; a dangling parent is rejected, never re-rooted. */
function insertNode(state: ChatTreeState, node: ChatNode): ChatTreeState {
  const nodes: Record<string, ChatNode> = { ...state.nodes, [node.id]: node };

  if (node.parentId === null) {
    return { ...state, nodes, rootIds: [...state.rootIds, node.id], activeLeafId: node.id };
  }

  const parent = state.nodes[node.parentId];
  if (!parent) return state;

  nodes[node.parentId] = { ...parent, childrenIds: [...parent.childrenIds, node.id] };
  return { ...state, nodes, activeLeafId: node.id };
}

/** Walks up parent links from the active leaf, then reverses into root-to-leaf order. */
function buildActiveThread(state: ChatTreeState): ChatNode[] {
  const thread: ChatNode[] = [];
  const visited = new Set<string>();
  let cursor = state.activeLeafId;

  while (cursor !== null && !visited.has(cursor)) {
    visited.add(cursor);
    const node = state.nodes[cursor];
    if (!node) break;
    thread.push(node);
    cursor = node.parentId;
  }

  return thread.reverse();
}

/** Sibling group is the parent's `childrenIds`, or `rootIds` for top-level nodes. */
function getSiblingIds(state: ChatTreeState, node: ChatNode): string[] {
  return node.parentId === null ? state.rootIds : (state.nodes[node.parentId]?.childrenIds ?? []);
}

function computeBranchInfo(state: ChatTreeState, nodeId: string): BranchInfo | null {
  const node = state.nodes[nodeId];
  if (!node) return null;

  const siblingIds = getSiblingIds(state, node);
  if (siblingIds.length <= 1) return null;

  const currentIndex = siblingIds.indexOf(nodeId) + 1;
  if (currentIndex === 0) return null;

  return {
    currentIndex,
    totalBranches: siblingIds.length,
    hasPrev: currentIndex > 1,
    hasNext: currentIndex < siblingIds.length,
    siblingIds: [...siblingIds],
  };
}

/** Descends through the last child at each level: the most recently created branch. */
function findLatestDescendantId(nodes: Record<string, ChatNode>, startId: string): string {
  const visited = new Set<string>();
  let current = nodes[startId];

  while (current && !visited.has(current.id)) {
    visited.add(current.id);
    const lastChildId = current.childrenIds[current.childrenIds.length - 1];
    const child = lastChildId === undefined ? undefined : nodes[lastChildId];
    if (!child) break;
    current = child;
  }

  return current?.id ?? startId;
}

/** Indexes embedded artifacts so opening the side panel is a constant-time lookup. */
function buildArtifactIndex(nodes: Record<string, ChatNode>): Record<string, Artifact> {
  const index: Record<string, Artifact> = {};
  for (const node of Object.values(nodes)) {
    if (node.artifact) index[node.artifact.id] = node.artifact;
  }
  return index;
}

/**
 * Headless engine for a branching conversation tree.
 *
 * Holds no transport or provider knowledge: callers push normalized node data in and
 * decide when to stream, branch, or open an artifact. Every transition is immutable.
 */
export function useChatTree(
  initialStateOrOptions?: ChatTreeState | UseChatTreeOptions,
  options?: UseChatTreeOptions,
): UseChatTreeResult {
  // Accepts `useChatTree()`, `useChatTree(seed)`, `useChatTree(seed, options)`
  // and `useChatTree(options)` without breaking existing callers.
  const initialState = isTreeState(initialStateOrOptions) ? initialStateOrOptions : undefined;
  const resolvedOptions = isTreeState(initialStateOrOptions)
    ? options
    : (initialStateOrOptions ?? options);
  const persistKey = resolvedOptions?.persistKey;
  const conversationId = resolvedOptions?.conversationId;
  const storageAdapter = resolvedOptions?.storageAdapter;

  const [state, setState] = useState<ChatTreeState>(() =>
    hydrateState(persistKey, initialState ?? createEmptyTree()),
  );
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  /**
   * Actions must return a new node id synchronously (streaming callers need it), so we
   * keep a synchronous mirror of state and commit concrete values rather than deferred
   * functional updaters that cannot be read back in the same tick.
   */
  const stateRef = useRef<ChatTreeState>(state);

  // Held in a ref so an inline adapter factory in render cannot retrigger hydration.
  const adapterRef = useRef<ChatStorageAdapter | undefined>(storageAdapter);
  useEffect(() => {
    adapterRef.current = storageAdapter;
  }, [storageAdapter]);

  const mountedRef = useRef(true);
  const pendingSyncRef = useRef(0);
  const syncGenerationRef = useRef(0);
  const hasLocalEditsRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const beginSync = useCallback((): void => {
    pendingSyncRef.current += 1;
    if (mountedRef.current) setIsSyncing(true);
  }, []);

  /** Always decrements, but only publishes state for the current conversation. */
  const endSync = useCallback((generation: number, cause?: unknown): void => {
    pendingSyncRef.current = Math.max(0, pendingSyncRef.current - 1);
    if (!mountedRef.current || generation !== syncGenerationRef.current) return;
    setIsSyncing(pendingSyncRef.current > 0);
    setSyncError(cause === undefined ? null : syncErrorFrom(cause));
  }, []);

  // Async hydration never replaces local edits made before the provider answered.
  useEffect(() => {
    const adapter = adapterRef.current;
    if (conversationId === undefined || adapter === undefined) return;

    const generation = ++syncGenerationRef.current;
    hasLocalEditsRef.current = false;
    let active = true;
    beginSync();
    setSyncError(null);

    void adapter.load(conversationId).then(
      (loaded) => {
        if (
          active &&
          generation === syncGenerationRef.current &&
          loaded !== null &&
          isChatTreeState(loaded) &&
          !hasLocalEditsRef.current
        ) {
          stateRef.current = loaded;
          setState(loaded);
        }
        endSync(generation);
      },
      (cause: unknown) => {
        endSync(generation, cause);
      },
    );

    return () => {
      active = false;
    };
  }, [conversationId, beginSync, endSync]);

  const scheduleSave = useCallback(
    (next: ChatTreeState): void => {
      const adapter = adapterRef.current;
      if (adapter === undefined || conversationId === undefined) return;
      const generation = syncGenerationRef.current;
      beginSync();
      void adapter.save(conversationId, next).then(
        () => endSync(generation),
        (cause: unknown) => endSync(generation, cause),
      );
    },
    [conversationId, beginSync, endSync],
  );

  const commit = useCallback(
    (transition: (prev: ChatTreeState) => ChatTreeState): void => {
      const next = transition(stateRef.current);
      if (next === stateRef.current) return;
      hasLocalEditsRef.current = true;
      stateRef.current = next;
      setState(next);
      // Written from the same concrete value as stateRef, so they never diverge.
      persistState(persistKey, next);
      scheduleSave(next);
    },
    [persistKey, scheduleSave],
  );

  const activeThread = useMemo(() => buildActiveThread(state), [state]);
  const artifactIndex = useMemo(() => buildArtifactIndex(state.nodes), [state.nodes]);

  const activeArtifact = useMemo(
    () => (state.activeArtifactId === null ? null : artifactIndex[state.activeArtifactId] ?? null),
    [artifactIndex, state.activeArtifactId],
  );

  // Reads the ref so the callback stays referentially stable across re-renders.
  const getBranchInfo = useCallback(
    (nodeId: string): BranchInfo | null => computeBranchInfo(stateRef.current, nodeId),
    [],
  );

  const appendMessage = useCallback<UseChatTreeResult['appendMessage']>(
    (parentId, role, content, artifact, attachments) => {
      const node = createNode({ parentId, role, content, artifact, attachments });
      commit((prev) => insertNode(prev, node));
      return node.id;
    },
    [commit],
  );

  const updateMessage = useCallback<UseChatTreeResult['updateMessage']>(
    (nodeId, updates) => {
      commit((prev) => {
        const node = prev.nodes[nodeId];
        if (!node) return prev;

        // An explicit version bump from an adapter snapshots the old content for diffs.
        // Streaming patches keep version 1, so they never inflate the revision counter.
        const patch = updates.artifact;
        const existing = node.artifact;
        const nextArtifact =
          patch !== undefined &&
          existing !== undefined &&
          patch.id === existing.id &&
          patch.version > existing.version &&
          patch.content !== existing.content
            ? { ...patch, previousContent: patch.previousContent ?? existing.content }
            : patch;

        // Explicit `undefined` checks keep optional patches from erasing existing values.
        const next: ChatNode = {
          ...node,
          ...(updates.content !== undefined ? { content: updates.content } : {}),
          ...(nextArtifact !== undefined ? { artifact: nextArtifact } : {}),
          ...(updates.attachments !== undefined ? { attachments: updates.attachments } : {}),
          ...(updates.reasoning !== undefined ? { reasoning: updates.reasoning } : {}),
          ...(updates.reasoningDurationMs !== undefined
            ? { reasoningDurationMs: updates.reasoningDurationMs }
            : {}),
          ...(updates.metadata !== undefined
            ? { metadata: { ...node.metadata, ...updates.metadata } }
            : {}),
        };

        return { ...prev, nodes: { ...prev.nodes, [nodeId]: next } };
      });
    },
    [commit],
  );

  const updateArtifactWithHistory = useCallback<UseChatTreeResult['updateArtifactWithHistory']>(
    (nodeId, newContent, newTitle) => {
      const previous = stateRef.current.nodes[nodeId]?.artifact;
      if (previous === undefined) return false;

      const revision: Artifact = {
        ...previous,
        title: newTitle ?? previous.title,
        content: newContent,
        previousContent: previous.content,
        version: previous.version + 1,
        createdAt: Date.now(),
      };
      commit((prev) => {
        const node = prev.nodes[nodeId];
        if (node === undefined) return prev;
        return { ...prev, nodes: { ...prev.nodes, [nodeId]: { ...node, artifact: revision } } };
      });
      return true;
    },
    [commit],
  );

  const setActiveLeaf = useCallback<UseChatTreeResult['setActiveLeaf']>(
    (nodeId) => {
      commit((prev) => {
        if (prev.nodes[nodeId] === undefined) return prev;
        return { ...prev, activeLeafId: findLatestDescendantId(prev.nodes, nodeId) };
      });
    },
    [commit],
  );

  const editAndBranch = useCallback<UseChatTreeResult['editAndBranch']>(
    (nodeId, newContent) => {
      const original = stateRef.current.nodes[nodeId];
      if (!original) return null;

      const branch = createNode({
        parentId: original.parentId,
        role: original.role,
        content: newContent,
        artifact: original.artifact,
        attachments: original.attachments,
        metadata: { ...original.metadata, status: 'completed' },
      });
      commit((prev) => insertNode(prev, branch));
      return branch.id;
    },
    [commit],
  );

  const switchBranch = useCallback<UseChatTreeResult['switchBranch']>(
    (nodeId, direction) => {
      commit((prev) => {
        const node = prev.nodes[nodeId];
        if (!node) return prev;

        const siblingIds = getSiblingIds(prev, node);
        const index = siblingIds.indexOf(nodeId);
        if (index === -1) return prev;

        const targetId = siblingIds[index + (direction === 'next' ? 1 : -1)];
        if (targetId === undefined) return prev;

        return { ...prev, activeLeafId: findLatestDescendantId(prev.nodes, targetId) };
      });
    },
    [commit],
  );

  const setActiveArtifact = useCallback<UseChatTreeResult['setActiveArtifact']>(
    (artifactId) => {
      commit((prev) =>
        prev.activeArtifactId === artifactId ? prev : { ...prev, activeArtifactId: artifactId },
      );
    },
    [commit],
  );

  // Reads the ref so the callback stays stable while always returning the latest graph.
  const exportTreeJson = useCallback<UseChatTreeResult['exportTreeJson']>(
    () => JSON.stringify(stateRef.current, null, 2),
    [],
  );

  return useMemo(
    () => ({
      state,
      activeThread,
      activeArtifact,
      getBranchInfo,
      appendMessage,
      updateMessage,
      updateArtifactWithHistory,
      editAndBranch,
      switchBranch,
      setActiveLeaf,
      setActiveArtifact,
      exportTreeJson,
      isSyncing,
      syncError,
    }),
    [
      state,
      activeThread,
      activeArtifact,
      getBranchInfo,
      appendMessage,
      updateMessage,
      updateArtifactWithHistory,
      editAndBranch,
      switchBranch,
      setActiveLeaf,
      setActiveArtifact,
      exportTreeJson,
      isSyncing,
      syncError,
    ],
  );
}
