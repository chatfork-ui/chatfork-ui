import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { BranchInfo } from '../../types/chat';

export interface BranchSwitcherProps {
  branchInfo: BranchInfo;
  onPrev: () => void;
  onNext: () => void;
}

/** Compact `< 1 / 2 >` pill shown below a message that has sibling branches. */
export function BranchSwitcher({ branchInfo, onPrev, onNext }: BranchSwitcherProps) {
  const buttonClass =
    'flex size-6 items-center justify-center rounded-full text-neutral-400 transition-colors hover:bg-white/10 hover:text-neutral-100 disabled:cursor-not-allowed disabled:opacity-30 focus-visible:outline-2 focus-visible:outline-indigo-400';

  return (
    <div className="mt-2 inline-flex items-center gap-0.5 rounded-full border border-white/10 bg-white/[0.04] p-0.5">
      <button
        type="button"
        aria-label="Previous branch"
        disabled={!branchInfo.hasPrev}
        onClick={onPrev}
        className={buttonClass}
      >
        <ChevronLeft className="size-3.5" aria-hidden="true" />
      </button>
      <span className="min-w-12 px-1 text-center font-mono text-[11px] text-neutral-400">
        {branchInfo.currentIndex} / {branchInfo.totalBranches}
      </span>
      <button
        type="button"
        aria-label="Next branch"
        disabled={!branchInfo.hasNext}
        onClick={onNext}
        className={buttonClass}
      >
        <ChevronRight className="size-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}
