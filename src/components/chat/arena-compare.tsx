import { AnimatePresence, motion } from 'framer-motion';
import { GitCompareArrows, Paperclip, Trophy } from 'lucide-react';
import { cn } from '../../lib/utils';
import type { ChatNode } from '../../types/chat';

export interface ArenaCompareProps {
  /** Sibling assistant replies; the first two are compared. */
  nodes: readonly ChatNode[];
  activeNodeId: string | null;
  onPickWinner: (nodeId: string) => void;
  className?: string | undefined;
}

/** Side-by-side branch comparison so a developer can judge two replies before committing. */
export function ArenaCompare({
  nodes,
  activeNodeId,
  onPickWinner,
  className,
}: ArenaCompareProps) {
  const replies = nodes.filter((node) => node.role === 'assistant').slice(0, 2);

  return (
    <AnimatePresence initial={false}>
      {replies.length === 2 ? (
        <motion.section
          aria-label="Model arena comparison"
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ type: 'spring', stiffness: 320, damping: 32 }}
          className={cn('mt-3 w-full overflow-hidden', className)}
        >
          <div className="mb-2 flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-widest text-neutral-500">
            <GitCompareArrows className="size-3" aria-hidden="true" />
            Model arena
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            {replies.map((node, index) => {
              const isActive = node.id === activeNodeId;
              const model = node.metadata.model ?? 'Unknown model';
              const throughput =
                node.metadata.tokensPerSecond === undefined
                  ? null
                  : `${node.metadata.tokensPerSecond.toFixed(1)} tok/s`;

              return (
                <div
                  key={node.id}
                  className={cn(
                    'flex min-w-0 flex-col rounded-xl border p-3',
                    isActive
                      ? 'border-indigo-400/50 bg-indigo-500/[0.07]'
                      : 'border-white/10 bg-white/[0.03]',
                  )}
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10px] text-neutral-500">#{index + 1}</span>
                    <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-neutral-200">
                      {model}
                    </span>
                    {throughput !== null && (
                      <span className="shrink-0 font-mono text-[10px] text-neutral-500">
                        {throughput}
                      </span>
                    )}
                  </div>

                  <p className="mt-2 line-clamp-6 whitespace-pre-wrap break-words text-[11px] leading-5 text-neutral-400">
                    {node.content || '(empty response)'}
                  </p>

                  {node.artifact !== undefined && (
                    <span className="mt-2 flex items-center gap-1 self-start rounded-md border border-indigo-400/25 bg-indigo-500/10 px-1.5 py-0.5 font-mono text-[10px] text-indigo-300">
                      <Paperclip className="size-2.5" aria-hidden="true" />
                      {node.artifact.title} · v{node.artifact.version}
                    </span>
                  )}

                  <button
                    type="button"
                    disabled={isActive}
                    onClick={() => onPickWinner(node.id)}
                    className={cn(
                      'mt-3 flex items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-indigo-400',
                      isActive
                        ? 'cursor-default border-emerald-400/30 bg-emerald-500/10 text-emerald-300'
                        : 'border-indigo-400/30 bg-indigo-500/10 text-indigo-200 hover:bg-indigo-500/20',
                    )}
                  >
                    <Trophy className="size-3" aria-hidden="true" />
                    {isActive ? 'Current winner' : `Pick reply ${index + 1}`}
                  </button>
                </div>
              );
            })}
          </div>
        </motion.section>
      ) : null}
    </AnimatePresence>
  );
}
