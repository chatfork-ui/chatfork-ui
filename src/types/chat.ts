/**
 * ChatFork UI domain model.
 *
 * Everything here is plain serializable data with no reference to OpenAI, Gemini,
 * the Vercel AI SDK, or any transport shape: provider adapters normalize their
 * payloads into these types at the edge of the application.
 */

export type ArtifactType = 'code' | 'html' | 'markdown' | 'svg';

/** One file in a multi-file project artifact. Paths are repo-relative, never absolute. */
export interface ArtifactFile {
  path: string;
  content: string;
  language?: string;
}

export interface Artifact {
  id: string;
  title: string;
  type: ArtifactType;
  /** Language hint for `code` artifacts (e.g. "tsx"); omitted for other types. */
  language?: string;
  /** Primary file body. For projects this mirrors `files[0].content`, so old renderers keep working. */
  content: string;
  /** Snapshot from before the last revision, used to render diff views. */
  previousContent?: string;
  /** Extra files for a project bundle; absent means a classic single-file artifact. */
  files?: ArtifactFile[];
  /** Whole-bundle snapshot from before the last revision, keyed by path. */
  previousFiles?: ArtifactFile[];
  /** Monotonically increasing revision counter, starting at 1. */
  version: number;
  /** Epoch milliseconds; a number keeps the whole tree JSON-serializable. */
  createdAt: number;
}

/** A user-supplied image, video, audio clip or file. `url` may be a blob, data URI or remote URL. */
export interface Attachment {
  id: string;
  name: string;
  type: 'image' | 'video' | 'audio' | 'file';
  url: string;
  /** Size in bytes, when known. */
  size?: number;
}

export type MessageRole = 'user' | 'assistant' | 'system';
export type MessageStatus = 'streaming' | 'completed' | 'error';

export interface ChatNodeMetadata {
  /** Optional: some backends never disclose which model produced a message. */
  model?: string;
  /** Optional: throughput is only measurable for streamed responses. */
  tokensPerSecond?: number;
  status: MessageStatus;
}

export interface ChatNode {
  id: string;
  parentId: string | null;
  /** Append-ordered, so the last child is the most recently created branch. */
  childrenIds: string[];
  role: MessageRole;
  content: string;
  artifact?: Artifact;
  /** Images and files attached by the user. */
  attachments?: Attachment[];
  /** Optional chain-of-thought text shown above the response. */
  reasoning?: string;
  /** How long the model reasoned, for the collapsed "Thought for X.Xs" label. */
  reasoningDurationMs?: number;
  createdAt: number;
  metadata: ChatNodeMetadata;
}

export interface ChatTreeState {
  /** Normalized lookup: O(1) reads and streaming writes touch exactly one node. */
  nodes: Record<string, ChatNode>;
  rootIds: string[];
  activeLeafId: string | null;
  activeArtifactId: string | null;
}

export interface BranchInfo {
  /** 1-based position of the node within its sibling list. */
  currentIndex: number;
  totalBranches: number;
  hasPrev: boolean;
  hasNext: boolean;
  /** All sibling ids in creation order, including the current node. */
  siblingIds: string[];
}
