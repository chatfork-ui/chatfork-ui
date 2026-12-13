import { useMemo } from 'react';
import { computeLineDiff, type DiffLine, type DiffLineType } from '../../lib/diff';
import { cn } from '../../lib/utils';

export interface DiffViewerProps {
  /** Content of the previous artifact version. */
  before: string;
  /** Content of the current artifact version. */
  after: string;
  className?: string | undefined;
}

const ROW_TONE: Record<DiffLineType, string> = {
  unchanged: 'text-neutral-400',
  added: 'bg-emerald-500/10 text-emerald-200',
  removed: 'bg-rose-500/10 text-rose-200',
};

const MARKER: Record<DiffLineType, string> = {
  unchanged: ' ',
  added: '+',
  removed: '−',
};

function DiffRow({ line }: { line: DiffLine }) {
  return (
    <div
      data-diff-type={line.type}
      className={cn('flex min-w-max items-start', ROW_TONE[line.type])}
    >
      <span className="w-10 shrink-0 select-none border-r border-white/5 px-2 text-right text-[11px] text-neutral-600">
        {line.oldLineNumber ?? ''}
      </span>
      <span className="w-10 shrink-0 select-none border-r border-white/5 px-2 text-right text-[11px] text-neutral-600">
        {line.newLineNumber ?? ''}
      </span>
      <span className="w-5 shrink-0 select-none text-center font-semibold">{MARKER[line.type]}</span>
      <span className="whitespace-pre pr-4">{line.content === '' ? ' ' : line.content}</span>
    </div>
  );
}

/** Read-only unified diff for artifact revisions. Pure computation, no markup injection. */
export function DiffViewer({ before, after, className }: DiffViewerProps) {
  const diff = useMemo(() => computeLineDiff(before, after), [before, after]);

  return (
    <div
      aria-label="Artifact diff"
      className={cn(
        'overflow-auto rounded-xl border border-white/10 bg-neutral-950/60 font-mono text-xs leading-5',
        className,
      )}
    >
      <div className="sticky top-0 flex shrink-0 items-center gap-3 border-b border-white/10 bg-neutral-900/95 px-3 py-2 text-[11px] backdrop-blur">
        <span className="font-medium text-neutral-300">Changes</span>
        <span className="text-emerald-300">+{diff.added} added</span>
        <span className="text-rose-300">−{diff.removed} removed</span>
      </div>
      {diff.lines.length === 0 ? (
        <p className="px-3 py-4 text-neutral-500">No changes between these versions.</p>
      ) : (
        <div className="py-1">
          {diff.lines.map((line, index) => (
            <DiffRow key={index} line={line} />
          ))}
        </div>
      )}
    </div>
  );
}
