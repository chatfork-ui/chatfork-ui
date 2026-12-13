import { ArrowUpRight, Code2, FileText, Globe, Shapes, type LucideIcon } from 'lucide-react';
import { ARTIFACT_TYPE_LABEL } from '../../lib/artifact-utils';
import { cn } from '../../lib/utils';
import type { Artifact, ArtifactType } from '../../types/chat';

const TYPE_ICON: Record<ArtifactType, LucideIcon> = {
  code: Code2,
  html: Globe,
  markdown: FileText,
  svg: Shapes,
};

const TYPE_ACCENT: Record<ArtifactType, string> = {
  code: 'border-violet-400/25 bg-violet-500/10 text-violet-300',
  html: 'border-orange-400/25 bg-orange-500/10 text-orange-300',
  markdown: 'border-sky-400/25 bg-sky-500/10 text-sky-300',
  svg: 'border-emerald-400/25 bg-emerald-500/10 text-emerald-300',
};

export interface ArtifactCardProps {
  artifact: Artifact;
  isActive: boolean;
  onSelect: (artifactId: string) => void;
}

/** Inline trigger rendered inside an assistant bubble when that node carries an artifact. */
export function ArtifactCard({ artifact, isActive, onSelect }: ArtifactCardProps) {
  const Icon = TYPE_ICON[artifact.type];

  return (
    <button
      type="button"
      aria-pressed={isActive}
      onClick={() => onSelect(artifact.id)}
      className={cn(
        'group mt-3 flex w-full max-w-sm items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition-all duration-200',
        'hover:border-white/20 hover:bg-white/[0.07] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-400',
        isActive
          ? 'border-indigo-400/60 bg-indigo-500/[0.09] ring-2 ring-indigo-400/25'
          : 'border-white/10 bg-white/[0.03]',
      )}
    >
      <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-lg border', TYPE_ACCENT[artifact.type])}>
        <Icon className="size-[18px]" aria-hidden="true" />
      </span>

      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="truncate text-sm font-medium text-neutral-100">{artifact.title}</span>
          <span className="shrink-0 rounded-md border border-white/10 bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-neutral-400">
            v{artifact.version}
          </span>
        </span>
        <span className="mt-1 flex items-center gap-2 text-[11px] text-neutral-500">
          <span>{ARTIFACT_TYPE_LABEL[artifact.type]}</span>
          {(artifact.files?.length ?? 0) > 1 && (
            <span className="rounded bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-neutral-400">
              {artifact.files?.length} files
            </span>
          )}
          {artifact.language !== undefined && (
            <span className="rounded bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-neutral-400">
              {artifact.language}
            </span>
          )}
        </span>
      </span>

      <ArrowUpRight
        className="size-4 shrink-0 text-neutral-600 transition-colors group-hover:text-neutral-300"
        aria-hidden="true"
      />
    </button>
  );
}
