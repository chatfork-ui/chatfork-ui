import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { ArrowDown, Sparkles } from 'lucide-react';
import type { QuickAction, SlashCommand } from '../../lib/demo-responses';
import type { Artifact, Attachment, BranchInfo, ChatNode } from '../../types/chat';
import { MessageBubble } from './message-bubble';
import { PromptInput } from './prompt-input';

/** The canvas ships in its own chunk: most sessions never open an artifact. */
const ArtifactPanel = lazy(() =>
  import('./artifact-panel').then((module) => ({ default: module.ArtifactPanel })),
);

export interface ChatWorkspaceProps {
  thread: readonly ChatNode[];
  activeArtifact: Artifact | null;
  getBranchInfo: (nodeId: string) => BranchInfo | null;
  isStreaming: boolean;
  onSend: (content: string, attachments: readonly Attachment[]) => void;
  onStop: () => void;
  onSelectArtifact: (artifactId: string) => void;
  onCloseArtifact: () => void;
  onEditAndBranch: (nodeId: string, content: string) => void;
  onSwitchBranch: (nodeId: string, direction: 'prev' | 'next') => void;
  commands?: readonly SlashCommand[] | undefined;
  onCommand?: ((command: SlashCommand) => void) | undefined;
  /** Small follow-up chips rendered above the composer. */
  quickActions?: readonly QuickAction[] | undefined;
  onQuickAction?: ((action: QuickAction) => void) | undefined;
  /** Optional slot for a product top bar; keeps the workspace free of app-specific chrome. */
  header?: ReactNode | undefined;
  /** Optional collapsible conversation-history rail beside the message feed. */
  sidebar?: ReactNode | undefined;
  /** Pre-filled attachment chips for the composer, e.g. a restored draft. */
  initialAttachments?: readonly Attachment[] | undefined;
  /** When supplied, a sandbox runtime error offers a one-click repair prompt. */
  onFixError?: ((errorMessage: string) => void) | undefined;
  /** Resolves branch ids into nodes; enables inline Arena comparison in bubbles. */
  getNode?: ((nodeId: string) => ChatNode | undefined) | undefined;
  onPickWinner?: ((nodeId: string) => void) | undefined;
  /** Forwarded to message bubbles so the tok/s badge can be hidden live. */
  showTokenMetrics?: boolean | undefined;
}

/** Distance from the bottom (px) within which the feed is considered "pinned". */
const PIN_THRESHOLD = 80;

/** Complete workspace: message feed, smart auto-scroll, composer and side-by-side canvas. */
export function ChatWorkspace({
  thread,
  activeArtifact,
  getBranchInfo,
  isStreaming,
  onSend,
  onStop,
  onSelectArtifact,
  onCloseArtifact,
  onEditAndBranch,
  onSwitchBranch,
  commands,
  onCommand,
  quickActions,
  onQuickAction,
  header,
  sidebar,
  initialAttachments,
  onFixError,
  getNode,
  onPickWinner,
  showTokenMetrics = true,
}: ChatWorkspaceProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [isPinned, setIsPinned] = useState(true);

  const scrollToBottom = useCallback((): void => {
    const element = scrollRef.current;
    if (element === null) return;
    element.scrollTop = element.scrollHeight;
    setIsPinned(true);
  }, []);

  // Re-pins on every streamed token; skipped entirely once the user scrolls away.
  useEffect(() => {
    if (!isPinned) return;
    const element = scrollRef.current;
    if (element !== null) element.scrollTop = element.scrollHeight;
  }, [thread, isStreaming, isPinned]);

  const handleScroll = (): void => {
    const element = scrollRef.current;
    if (element === null) return;
    const distance = element.scrollHeight - element.scrollTop - element.clientHeight;
    setIsPinned(distance < PIN_THRESHOLD);
  };

  // Escape mirrors the Stop button, but dialogs, popovers and text fields own it first.
  useEffect(() => {
    if (!isStreaming) return;
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
      ) {
        return;
      }
      if (document.querySelector('[role="dialog"][aria-modal="true"], [role="listbox"]') !== null) {
        return;
      }
      event.preventDefault();
      onStop();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isStreaming, onStop]);

  return (
    <div className="flex h-dvh min-h-0 flex-col bg-neutral-950 text-neutral-100">
      {header}
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {sidebar}
        <section className="relative flex min-h-0 min-w-0 flex-1 flex-col">
          <div ref={scrollRef} onScroll={handleScroll} className="min-h-0 flex-1 overflow-y-auto">
            <div className="mx-auto w-full max-w-3xl space-y-6 px-6 py-8">
              {thread.length === 0 ? (
                <p className="pt-16 text-center text-sm text-neutral-600">
                  Start the conversation, or type <span className="font-mono text-indigo-300">/</span> for a command.
                </p>
              ) : (
                thread.map((node) => (
                  <MessageBubble
                    key={node.id}
                    node={node}
                    branchInfo={getBranchInfo(node.id)}
                    isActiveArtifact={activeArtifact?.id === node.artifact?.id}
                    onSelectArtifact={onSelectArtifact}
                    onEditAndBranch={onEditAndBranch}
                    onSwitchBranch={onSwitchBranch}
                    getNode={getNode}
                    onPickWinner={onPickWinner}
                    showTokenMetrics={showTokenMetrics}
                  />
                ))
              )}
            </div>
          </div>

          {!isPinned && (
            <button
              type="button"
              aria-label="Scroll to bottom"
              onClick={scrollToBottom}
              className="absolute bottom-32 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-white/15 bg-neutral-800/90 px-3 py-1.5 text-xs text-neutral-200 shadow-lg shadow-black/40 backdrop-blur transition-colors hover:bg-neutral-700"
            >
              <ArrowDown className="size-3.5" aria-hidden="true" />
              Scroll to bottom
            </button>
          )}

          {quickActions !== undefined && quickActions.length > 0 && (
            <div className="flex shrink-0 flex-wrap items-center gap-2 px-4 pb-2">
              <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center gap-2">
                <span className="text-[11px] text-neutral-600">Try next</span>
                {quickActions.map((action) => (
                  <button
                    key={action.id}
                    type="button"
                    title={action.hint}
                    onClick={() => onQuickAction?.(action)}
                    className="flex items-center gap-1.5 rounded-full border border-indigo-400/25 bg-indigo-500/10 px-2.5 py-1 text-[11px] font-medium text-indigo-200 transition-colors hover:bg-indigo-500/20 focus-visible:outline-2 focus-visible:outline-indigo-400"
                  >
                    <Sparkles className="size-3" aria-hidden="true" />
                    {action.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <PromptInput
            onSend={onSend}
            onStop={onStop}
            isStreaming={isStreaming}
            commands={commands}
            onCommand={onCommand}
            initialAttachments={initialAttachments}
          />
        </section>

        {activeArtifact !== null && (
          <Suspense
            fallback={
              <aside
                aria-label="Artifact canvas loading"
                className="hidden h-full w-[40vw] shrink-0 items-center justify-center border-l border-white/10 bg-neutral-900 text-xs text-neutral-500 lg:flex"
              >
                Loading canvas…
              </aside>
            }
          >
            <ArtifactPanel
              artifact={activeArtifact}
              onClose={onCloseArtifact}
              onFixError={onFixError}
            />
          </Suspense>
        )}
      </div>
    </div>
  );
}
