import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  FileText,
  GitCompareArrows,
  Music2,
  Pencil,
  Sparkles,
  Video,
} from 'lucide-react';
import { useAutoResize } from '../../hooks/use-auto-resize';
import {
  formatAttachmentSize,
  safeAttachmentUrl,
  safeMediaAttachmentUrl,
} from '../../lib/attachment-utils';
import { cn } from '../../lib/utils';
import type { Attachment, BranchInfo, ChatNode } from '../../types/chat';
import { ArenaCompare } from './arena-compare';
import { ArtifactCard } from './artifact-card';
import { BranchSwitcher } from './branch-switcher';
import { MarkdownView } from './markdown-view';
import { ReasoningBlock } from './reasoning-block';

export interface MessageBubbleProps {
  node: ChatNode;
  branchInfo: BranchInfo | null;
  isActiveArtifact: boolean;
  onSelectArtifact: (artifactId: string) => void;
  onEditAndBranch: (nodeId: string, content: string) => void;
  onSwitchBranch: (nodeId: string, direction: 'prev' | 'next') => void;
  /** Resolves sibling ids into nodes; enables the inline Arena comparison when supplied. */
  getNode?: ((nodeId: string) => ChatNode | undefined) | undefined;
  onPickWinner?: ((nodeId: string) => void) | undefined;
  /** Hides measured throughput under the reply when the user turns metrics off. */
  showTokenMetrics?: boolean | undefined;
}

const ATTACHMENT_PILL =
  'flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[11px] text-neutral-300';

/** One attachment: image thumbnail, native media player, or file pill. Untrusted URLs never reach href/src. */
function AttachmentItem({ attachment }: { attachment: Attachment }) {
  const url = safeAttachmentUrl(attachment.url);
  const mediaUrl = safeMediaAttachmentUrl(attachment.url);

  if (attachment.type === 'image' && url !== null) {
    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        title={attachment.name}
        className="block overflow-hidden rounded-lg border border-white/10 transition-colors hover:border-indigo-400/40"
      >
        <img src={url} alt={attachment.name} className="size-20 object-cover" />
      </a>
    );
  }

  if (attachment.type === 'video' && mediaUrl !== null) {
    return (
      <div className="overflow-hidden rounded-lg border border-white/10 bg-black/40">
        <video
          controls
          preload="metadata"
          src={mediaUrl}
          aria-label={attachment.name}
          className="max-h-56 w-full max-w-xs"
        />
      </div>
    );
  }

  if (attachment.type === 'audio' && mediaUrl !== null) {
    return (
      <div className={ATTACHMENT_PILL}>
        <Music2 className="size-3.5 shrink-0 text-neutral-400" aria-hidden="true" />
        <audio
          controls
          preload="metadata"
          src={mediaUrl}
          aria-label={attachment.name}
          className="h-8 w-56 max-w-full"
        />
      </div>
    );
  }

  const Icon = attachment.type === 'video' ? Video : attachment.type === 'audio' ? Music2 : FileText;
  const body = (
    <>
      <Icon className="size-3.5 shrink-0 text-neutral-400" aria-hidden="true" />
      <span className="max-w-32 truncate">{attachment.name}</span>
      {attachment.size !== undefined && (
        <span className="font-mono text-[10px] text-neutral-600">
          {formatAttachmentSize(attachment.size)}
        </span>
      )}
    </>
  );

  return url !== null ? (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(ATTACHMENT_PILL, 'hover:border-indigo-400/40')}
    >
      {body}
    </a>
  ) : (
    <span className={ATTACHMENT_PILL}>{body}</span>
  );
}

/** Single message in the feed: editorial assistant layout vs. elevated user pill. */
export function MessageBubble({
  node,
  branchInfo,
  isActiveArtifact,
  onSelectArtifact,
  onEditAndBranch,
  onSwitchBranch,
  getNode,
  onPickWinner,
  showTokenMetrics = true,
}: MessageBubbleProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [showArena, setShowArena] = useState(false);
  const [draft, setDraft] = useState(node.content);
  const [copied, setCopied] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useAutoResize(textareaRef, draft);

  useEffect(
    () => () => {
      if (copyTimer.current !== null) clearTimeout(copyTimer.current);
    },
    [],
  );

  const isUser = node.role === 'user';
  const isStreaming = node.metadata.status === 'streaming';
  const canCompare =
    !isUser &&
    branchInfo !== null &&
    branchInfo.totalBranches > 1 &&
    getNode !== undefined &&
    onPickWinner !== undefined;

  const arenaNodes: ChatNode[] = [];
  if (canCompare && branchInfo !== null && getNode !== undefined) {
    for (const siblingId of branchInfo.siblingIds) {
      const sibling = getNode(siblingId);
      if (sibling !== undefined) arenaNodes.push(sibling);
    }
  }

  const startEdit = (): void => {
    setDraft(node.content);
    setIsEditing(true);
  };

  const cancelEdit = (): void => {
    setDraft(node.content);
    setIsEditing(false);
  };

  const saveEdit = (): void => {
    const next = draft.trim();
    if (next === '') return;
    onEditAndBranch(node.id, next);
    setIsEditing(false);
  };

  const handleCopy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(node.content);
      setCopied(true);
      if (copyTimer.current !== null) clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className={cn('group flex w-full gap-3', isUser ? 'justify-end' : 'justify-start')}>
      {!isUser && (
        <span className="mt-1 flex size-8 shrink-0 items-center justify-center rounded-lg border border-indigo-400/25 bg-indigo-500/10 text-indigo-300">
          <Sparkles className="size-4" aria-hidden="true" />
        </span>
      )}

      <div className={cn('min-w-0 max-w-[85%]', isUser && 'flex flex-col items-end')}>
        {!isUser && node.reasoning !== undefined && node.reasoning !== '' && (
          <ReasoningBlock
            reasoning={node.reasoning}
            durationMs={node.reasoningDurationMs}
            isStreaming={isStreaming}
          />
        )}

        <div
          className={cn(
            'rounded-2xl px-4 py-3 text-sm leading-6',
            isUser
              ? 'border border-indigo-400/20 bg-indigo-500/15 text-indigo-100 shadow-lg shadow-black/20'
              : 'border border-white/10 bg-white/[0.03] text-neutral-200',
          )}
        >
          {node.attachments !== undefined && node.attachments.length > 0 && (
            <div role="list" aria-label="Attachments" className="mb-2 flex flex-wrap gap-2">
              {node.attachments.map((attachment) => (
                <div key={attachment.id} role="listitem">
                  <AttachmentItem attachment={attachment} />
                </div>
              ))}
            </div>
          )}

          {isEditing ? (
            <div className="w-full min-w-64">
              <textarea
                ref={textareaRef}
                aria-label="Edit message"
                autoFocus
                rows={1}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') cancelEdit();
                  if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) saveEdit();
                }}
                className="w-full resize-none overflow-hidden rounded-lg border border-indigo-400/40 bg-neutral-950/60 px-3 py-2 text-sm leading-6 text-neutral-100 outline-none focus:border-indigo-400"
              />
              <div className="mt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={cancelEdit}
                  className="rounded-lg px-2.5 py-1 text-xs text-neutral-400 transition-colors hover:bg-white/5 hover:text-neutral-100"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={saveEdit}
                  className="rounded-lg bg-indigo-500 px-2.5 py-1 text-xs font-medium text-[#ffffff] transition-colors hover:bg-indigo-400"
                >
                  Save &amp; Branch
                </button>
              </div>
            </div>
          ) : isStreaming || node.role !== 'assistant' ? (
            <p className="whitespace-pre-wrap break-words">
              {node.content}
              {isStreaming && (
                <span
                  aria-label="Generating"
                  className="ml-0.5 inline-block h-4 w-1.5 animate-pulse rounded-sm bg-indigo-300 align-middle"
                />
              )}
            </p>
          ) : (
            <MarkdownView content={node.content} />
          )}

          {node.artifact !== undefined && (
            <ArtifactCard
              artifact={node.artifact}
              isActive={isActiveArtifact}
              onSelect={onSelectArtifact}
            />
          )}
        </div>

        <div
          className={cn(
            'mt-1.5 flex items-center gap-2 px-1 text-[11px] text-neutral-500',
            isUser && 'flex-row-reverse',
          )}
        >
          {node.metadata.model !== undefined && (
            <span className="font-mono">{node.metadata.model}</span>
          )}
          {showTokenMetrics && node.metadata.tokensPerSecond !== undefined && (
            <span className="font-mono">{node.metadata.tokensPerSecond.toFixed(1)} tok/s</span>
          )}
          <button
            type="button"
            aria-label={copied ? 'Copied' : 'Copy message'}
            title={copied ? 'Copied' : 'Copy message'}
            onClick={handleCopy}
            className="rounded p-1 transition-colors hover:bg-white/5 hover:text-neutral-200 focus-visible:outline-2 focus-visible:outline-indigo-400"
          >
            {copied ? (
              <Check className="size-3.5 text-emerald-400" aria-hidden="true" />
            ) : (
              <Copy className="size-3.5" aria-hidden="true" />
            )}
          </button>
          {canCompare && (
            <button
              type="button"
              aria-label="Arena Compare"
              aria-expanded={showArena}
              title="Compare sibling replies side by side"
              onClick={() => setShowArena((current) => !current)}
              className="flex items-center gap-1 rounded px-1 transition-colors hover:bg-white/5 hover:text-neutral-200 focus-visible:outline-2 focus-visible:outline-indigo-400"
            >
              <GitCompareArrows className="size-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Arena</span>
            </button>
          )}
          {isUser && !isEditing && (
            <button
              type="button"
              aria-label="Edit"
              title="Edit and branch"
              onClick={startEdit}
              className="rounded p-1 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 hover:bg-white/5 hover:text-neutral-200 focus-visible:outline-2 focus-visible:outline-indigo-400"
            >
              <Pencil className="size-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        {branchInfo !== null && (
          <BranchSwitcher
            branchInfo={branchInfo}
            onPrev={() => onSwitchBranch(node.id, 'prev')}
            onNext={() => onSwitchBranch(node.id, 'next')}
          />
        )}

        {showArena && canCompare && onPickWinner !== undefined && (
          <ArenaCompare
            nodes={arenaNodes}
            activeNodeId={node.id}
            onPickWinner={onPickWinner}
          />
        )}
      </div>
    </div>
  );
}
