import { useId, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, Brain } from 'lucide-react';
import { formatReasoningDuration } from '../../lib/reasoning-utils';
import { cn } from '../../lib/utils';

export interface ReasoningBlockProps {
  reasoning: string;
  durationMs?: number | undefined;
  /** When true the accordion starts open and reopens on mount; completion collapses it. */
  isStreaming?: boolean | undefined;
  className?: string | undefined;
}

/** Collapsible chain-of-thought accordion above an assistant response. */
export function ReasoningBlock({
  reasoning,
  durationMs,
  isStreaming = false,
  className,
}: ReasoningBlockProps) {
  const [expanded, setExpanded] = useState(isStreaming);
  const [lastStreaming, setLastStreaming] = useState(isStreaming);
  const contentId = useId();

  // Adjusting state during render on a prop change avoids a cascading effect.
  // Streaming opens the trace; finishing the answer folds it away.
  if (lastStreaming !== isStreaming) {
    setLastStreaming(isStreaming);
    setExpanded(isStreaming);
  }

  const label = formatReasoningDuration(durationMs);

  return (
    <div className={cn('my-3 overflow-hidden rounded-xl border border-indigo-400/20 bg-indigo-500/[0.06]', className)}>
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={contentId}
        onClick={() => setExpanded((current) => !current)}
        className="flex w-full items-center gap-2 px-3 py-2 text-left text-[11px] font-medium text-indigo-200/90 transition-colors hover:bg-indigo-500/10 focus-visible:outline-2 focus-visible:outline-indigo-400"
      >
        <Brain className="size-3.5 shrink-0" aria-hidden="true" />
        <span>{label}</span>
        {isStreaming && (
          <span aria-label="Reasoning" className="size-1.5 animate-pulse rounded-full bg-indigo-300" />
        )}
        <ChevronDown
          className={cn('ml-auto size-3.5 transition-transform duration-200', expanded && 'rotate-180')}
          aria-hidden="true"
        />
      </button>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            id={contentId}
            role="region"
            aria-label="Assistant reasoning"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: 'easeInOut' }}
            className="overflow-hidden"
          >
            <p className="whitespace-pre-wrap border-t border-indigo-400/15 px-3 py-2.5 text-xs leading-5 text-indigo-100/70">
              {reasoning}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
