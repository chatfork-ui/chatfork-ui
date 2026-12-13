import { useEffect, useMemo, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bot,
  Download,
  GitFork,
  Paperclip,
  Settings2,
  Sparkles,
  User,
  X,
  type LucideIcon,
} from 'lucide-react';
import {
  buildActivePathIds,
  countBranches,
  layoutTree,
  NODE_HEIGHT,
  NODE_WIDTH,
} from '../../lib/branch-layout';
import { cn } from '../../lib/utils';
import type { ChatNode, ChatTreeState, MessageRole } from '../../types/chat';

export interface BranchTreeModalProps {
  state: ChatTreeState;
  activeThread: readonly ChatNode[];
  isOpen: boolean;
  onClose: () => void;
  /** Called with the clicked node id; the host decides how to jump to that branch. */
  onSelectNode: (nodeId: string) => void;
  /** When supplied, the header offers a download of this normalized tree snapshot. */
  exportJson?: string | undefined;
}

const ROLE_ICON: Record<MessageRole, LucideIcon> = {
  user: User,
  assistant: Sparkles,
  system: Settings2,
};

/** Compact, unambiguous label for assistive tech and tests. */
function nodeLabel(node: ChatNode): string {
  const preview = node.content.trim().slice(0, 60) || 'Empty message';
  return `${node.role}: ${preview}`;
}

/** Blob download keeps the export local: no upload, no service, no provider coupling. */
function downloadConversation(json: string): void {
  if (typeof URL.createObjectURL !== 'function') return;
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'chatfork-conversation.json';
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/** Interactive conversation graph: click any node to jump straight to that branch. */
export function BranchTreeModal({
  state,
  activeThread,
  isOpen,
  onClose,
  onSelectNode,
  exportJson,
}: BranchTreeModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const layout = useMemo(() => layoutTree(state), [state]);
  const activeIds = useMemo(() => buildActivePathIds(activeThread), [activeThread]);
  const branches = countBranches(state);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  // Move focus into the dialog, keep Tab inside it, and return focus to the trigger.
  useEffect(() => {
    if (!isOpen) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = dialogRef.current;
    dialog?.focus();

    const focusable = (): HTMLElement[] => {
      if (dialog === null) return [];
      return Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      );
    };

    const handleTab = (event: KeyboardEvent): void => {
      if (event.key !== 'Tab') return;
      const items = focusable();
      const first = items[0];
      const last = items[items.length - 1];
      if (first === undefined || last === undefined) {
        event.preventDefault();
        return;
      }
      const active = document.activeElement;
      if (event.shiftKey && (active === first || active === dialog)) {
        event.preventDefault();
        last.focus();
        return;
      }
      if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', handleTab);
    return () => {
      window.removeEventListener('keydown', handleTab);
      if (previous !== null && previous.isConnected) previous.focus();
    };
  }, [isOpen]);

  return (
    <AnimatePresence>
      {isOpen ? (
        <motion.div
          role="presentation"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
        >
          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-label="Conversation Tree"
            tabIndex={-1}
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ type: 'spring', stiffness: 340, damping: 30 }}
            onClick={(event) => event.stopPropagation()}
            className="flex max-h-[85vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-neutral-900 shadow-2xl shadow-black/60"
          >
            <header className="flex shrink-0 items-center gap-3 border-b border-white/10 px-5 py-3">
              <span className="flex size-8 items-center justify-center rounded-lg border border-indigo-400/25 bg-indigo-500/10 text-indigo-300">
                <GitFork className="size-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-neutral-100">Conversation Tree</h2>
                <p className="text-[11px] text-neutral-500">
                  {layout.positions.length} messages · {branches} {branches === 1 ? 'branch' : 'branches'}
                </p>
              </div>
              <div className="ml-auto flex shrink-0 items-center gap-1.5">
                {exportJson !== undefined && (
                  <button
                    type="button"
                    aria-label="Export JSON"
                    title="Download the normalized conversation tree"
                    onClick={() => downloadConversation(exportJson)}
                    className="flex h-8 items-center gap-1.5 rounded-lg border border-white/10 px-2.5 text-xs text-neutral-400 transition-colors hover:bg-white/5 hover:text-neutral-100 focus-visible:outline-2 focus-visible:outline-indigo-400"
                  >
                    <Download className="size-3.5" aria-hidden="true" />
                    Export JSON
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Close tree map"
                  onClick={onClose}
                  className="flex size-8 items-center justify-center rounded-lg text-neutral-400 transition-colors hover:bg-white/5 hover:text-neutral-100 focus-visible:outline-2 focus-visible:outline-indigo-400"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </div>
            </header>

            <div className="min-h-0 flex-1 overflow-auto bg-[radial-gradient(circle_at_1px_1px,rgba(255,255,255,0.07)_1px,transparent_0)] [background-size:20px_20px]">
              <div className="relative" style={{ width: layout.width, height: layout.height }}>
                <svg
                  data-tree-edges=""
                  width={layout.width}
                  height={layout.height}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                >
                  {layout.edges.map((edge) => {
                    const active = activeIds.has(edge.parentId) && activeIds.has(edge.childId);
                    const mid = (edge.x1 + edge.x2) / 2;
                    const path = `M ${edge.x1} ${edge.y1} C ${mid} ${edge.y1}, ${mid} ${edge.y2}, ${edge.x2} ${edge.y2}`;
                    return (
                      <path
                        key={`${edge.parentId}-${edge.childId}`}
                        d={path}
                        fill="none"
                        stroke={active ? '#818cf8' : '#3f3f46'}
                        // CSS vars don't resolve in SVG presentation attributes, so use a style.
                        style={active ? { stroke: 'var(--color-indigo-400)' } : undefined}
                        strokeWidth={active ? 2 : 1.5}
                      />
                    );
                  })}
                </svg>

                {layout.positions.map((position) => {
                  const { node } = position;
                  const Icon = ROLE_ICON[node.role];
                  const isActive = activeIds.has(node.id);
                  const isLeaf = state.activeLeafId === node.id;
                  return (
                    <button
                      key={node.id}
                      type="button"
                      aria-label={nodeLabel(node)}
                      aria-current={isLeaf ? 'true' : undefined}
                      onClick={() => onSelectNode(node.id)}
                      style={{ left: position.x, top: position.y, width: NODE_WIDTH, height: NODE_HEIGHT }}
                      className={cn(
                        'absolute flex flex-col justify-center rounded-xl border px-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-indigo-400',
                        isActive
                          ? 'border-indigo-400/60 bg-indigo-500/10 shadow-lg shadow-indigo-500/5'
                          : 'border-white/10 bg-neutral-800/90 hover:border-white/30 hover:bg-neutral-800',
                      )}
                    >
                      <span className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-widest text-neutral-500">
                        <Icon className="size-3" aria-hidden="true" />
                        {node.role}
                        {isLeaf && (
                          <span className="ml-auto size-1.5 rounded-full bg-indigo-300" aria-hidden="true" />
                        )}
                      </span>
                      <span className="mt-1 truncate text-xs text-neutral-200">
                        {node.content.trim() || '(empty)'}
                      </span>
                      {node.artifact !== undefined && (
                        <span className="absolute -right-2 -top-2 flex items-center gap-0.5 rounded-md border border-indigo-400/30 bg-neutral-900 px-1.5 py-0.5 font-mono text-[10px] text-indigo-300">
                          <Paperclip className="size-2.5" aria-hidden="true" />
                          v{node.artifact.version}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <footer className="flex shrink-0 items-center gap-2 border-t border-white/10 px-5 py-2.5 text-[11px] text-neutral-500">
              <Bot className="size-3.5" aria-hidden="true" />
              Click any node to jump to that branch. The highlighted path is your current conversation.
            </footer>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
