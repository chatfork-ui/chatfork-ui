import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  Code2,
  Copy,
  Download,
  Eye,
  FileArchive,
  Files,
  GitCompareArrows,
  X,
  type LucideIcon,
} from 'lucide-react';
import { computeLineDiff } from '../../lib/diff';
import { useIsDesktop } from '../../hooks/use-is-desktop';
import {
  ARTIFACT_TYPE_LABEL,
  getArtifactFiles,
  getDefaultTabForArtifact,
  getFileLanguage,
  getFileMimeType,
  getFileName,
  sanitizeFilePath,
  toFileArtifact,
  type ArtifactTab,
} from '../../lib/artifact-utils';
import { createZip } from '../../lib/zip';
import { cn } from '../../lib/utils';
import type { Artifact } from '../../types/chat';
import { ArtifactSandbox } from './artifact-sandbox';
import { CodeViewer } from './code-viewer';
import { DiffViewer } from './diff-viewer';

const TAB_ICON: Record<ArtifactTab, LucideIcon> = {
  preview: Eye,
  code: Code2,
  diff: GitCompareArrows,
};

const TAB_LABEL: Record<ArtifactTab, string> = {
  preview: 'Preview',
  code: 'Code',
  diff: 'Diff',
};

export interface ArtifactPanelProps {
  artifact: Artifact | null;
  onClose: () => void;
  /** When supplied, preview runtime errors offer a one-click repair prompt. */
  onFixError?: ((errorMessage: string) => void) | undefined;
  className?: string | undefined;
}

interface IconButtonProps {
  label: string;
  onClick: () => void;
  children: ReactNode;
}

function IconButton({ label, onClick, children }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="flex size-8 items-center justify-center rounded-lg border border-transparent text-neutral-400 transition-colors hover:border-white/10 hover:bg-white/5 hover:text-neutral-100 focus-visible:outline-2 focus-visible:outline-indigo-400"
    >
      {children}
    </button>
  );
}

interface PanelSurfaceProps {
  artifact: Artifact;
  onClose: () => void;
  onFixError?: ((errorMessage: string) => void) | undefined;
  className?: string | undefined;
}

/** Downloads a Blob and revokes it immediately; shared by file and bundle exports. */
function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/** Keyed by artifact id so switching artifacts resets tab and file selection. */
function PanelSurface({ artifact, onClose, onFixError, className }: PanelSurfaceProps) {
  const isDesktop = useIsDesktop();
  const [tab, setTab] = useState<ArtifactTab>(() => getDefaultTabForArtifact(artifact));
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const files = useMemo(() => getArtifactFiles(artifact), [artifact]);
  const isBundle = (artifact.files?.length ?? 0) > 1;
  // Guard against a revision that removes the currently selected file.
  const activeFile = files.find((file) => file.path === selectedPath) ?? files[0];
  const fileArtifact = activeFile === undefined ? artifact : toFileArtifact(artifact, activeFile);

  // Per-file history beats the bundle fallback; the primary file falls back to `previousContent`.
  const previousText =
    (activeFile === undefined
      ? undefined
      : artifact.previousFiles?.find((file) => file.path === activeFile.path)?.content) ??
    (activeFile?.path === files[0]?.path ? artifact.previousContent : undefined);
  const diff = useMemo(
    () =>
      previousText === undefined || activeFile === undefined
        ? null
        : computeLineDiff(previousText, activeFile.content),
    [previousText, activeFile],
  );

  const tabs: readonly ArtifactTab[] = diff === null ? ['preview', 'code'] : ['preview', 'code', 'diff'];
  // A revision can disappear between renders; never leave the panel on a dead tab.
  const preferredTab = getDefaultTabForArtifact(fileArtifact);
  const activeTab = tab === 'diff' && diff === null ? preferredTab : tab;

  useEffect(
    () => () => {
      if (copyTimer.current !== null) clearTimeout(copyTimer.current);
    },
    [],
  );

  const handleCopy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(activeFile?.content ?? artifact.content);
      setCopied(true);
      if (copyTimer.current !== null) clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard permission can be denied; simply keep the button in its idle state.
      setCopied(false);
    }
  };

  const handleDownloadFile = (): void => {
    if (activeFile === undefined) return;
    downloadBlob(
      new Blob([activeFile.content], { type: getFileMimeType(activeFile) }),
      sanitizeFilePath(activeFile.path),
    );
  };

  const handleDownloadBundle = (): void => {
    const bundle = files.map((file) => ({
      path: sanitizeFilePath(file.path),
      content: file.content,
    }));
    const base = getFileName(artifact).replace(/\.[^.]+$/, '');
    downloadBlob(new Blob([createZip(bundle)], { type: 'application/zip' }), `${base}.zip`);
  };

  return (
    <motion.aside
      aria-label={`${artifact.title} artifact panel`}
      initial={isDesktop ? { width: '0vw', opacity: 0 } : { x: '100%', opacity: 0.5 }}
      animate={isDesktop ? { width: '50vw', opacity: 1 } : { x: 0, opacity: 1 }}
      exit={isDesktop ? { width: '0vw', opacity: 0.5 } : { x: '100%', opacity: 0.5 }}
      transition={{ type: 'spring', stiffness: 340, damping: 34, mass: 0.9 }}
      className={cn(
        // Desktop: in-flow flex item, so the chat column compresses instead of being covered.
        'z-40 flex h-full shrink-0 flex-col overflow-hidden border-l border-white/10 bg-neutral-900 lg:max-w-[48rem]',
        // Below lg: an overlay drawer with a slide transition.
        'max-lg:fixed max-lg:inset-y-0 max-lg:right-0 max-lg:w-full max-lg:shadow-2xl max-lg:shadow-black/50',
        className,
      )}
    >
      <header className="flex items-center gap-3 border-b border-white/10 px-4 py-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h2 className="truncate text-sm font-semibold text-neutral-100">{artifact.title}</h2>
            <span className="shrink-0 rounded-md border border-white/10 bg-white/5 px-1.5 py-0.5 text-[10px] font-medium text-neutral-400">
              {ARTIFACT_TYPE_LABEL[artifact.type]}
            </span>
            <span className="shrink-0 font-mono text-[10px] text-neutral-500">v{artifact.version}</span>
          </div>
          <p className="mt-0.5 truncate font-mono text-[11px] text-neutral-500">
            {isBundle
              ? `${files.length} files · ${activeFile?.path ?? ''}`
              : (artifact.language ?? getFileName(artifact))}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          <IconButton label={copied ? 'Copied' : 'Copy'} onClick={handleCopy}>
            {copied ? (
              <Check className="size-4 text-emerald-400" aria-hidden="true" />
            ) : (
              <Copy className="size-4" aria-hidden="true" />
            )}
          </IconButton>
          {isBundle ? (
            <IconButton label="Download bundle" onClick={handleDownloadBundle}>
              <FileArchive className="size-4" aria-hidden="true" />
            </IconButton>
          ) : (
            <IconButton label="Download" onClick={handleDownloadFile}>
              <Download className="size-4" aria-hidden="true" />
            </IconButton>
          )}
          <IconButton label="Close" onClick={onClose}>
            <X className="size-4" aria-hidden="true" />
          </IconButton>
        </div>
      </header>

      <div role="tablist" aria-label="Artifact view" className="flex shrink-0 gap-1 border-b border-white/10 px-4 py-2">
        {tabs.map((value) => {
          const Icon = TAB_ICON[value];
          return (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={activeTab === value}
              onClick={() => setTab(value)}
              className={cn(
                'flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-indigo-400',
                activeTab === value
                  ? 'bg-white/10 text-neutral-100'
                  : 'text-neutral-500 hover:bg-white/5 hover:text-neutral-300',
              )}
            >
              <Icon className="size-3.5" aria-hidden="true" />
              {TAB_LABEL[value]}
              {value === 'diff' && diff !== null && (
                <span className="ml-0.5 rounded-md border border-white/10 bg-black/20 px-1.5 py-0.5 font-mono text-[10px] font-normal">
                  <span className="text-emerald-300">+{diff.added}</span>
                  <span className="mx-1 text-neutral-600">/</span>
                  <span className="text-rose-300">−{diff.removed}</span>
                </span>
              )}
            </button>
          );
        })}
      </div>

      {isBundle && (
        <div className="flex shrink-0 items-center gap-2 border-b border-white/10 bg-black/20 px-4 py-2">
          <Files className="size-3.5 shrink-0 text-neutral-500" aria-hidden="true" />
          <div role="group" aria-label="Project files" className="flex min-w-0 flex-1 gap-1 overflow-x-auto">
            {files.map((file) => (
              <button
                key={file.path}
                type="button"
                aria-pressed={file.path === activeFile?.path}
                onClick={() => setSelectedPath(file.path)}
                className={cn(
                  'shrink-0 rounded-md border px-2 py-1 font-mono text-[11px] transition-colors focus-visible:outline-2 focus-visible:outline-indigo-400',
                  file.path === activeFile?.path
                    ? 'border-indigo-400/40 bg-indigo-500/15 text-indigo-200'
                    : 'border-transparent text-neutral-500 hover:bg-white/5 hover:text-neutral-300',
                )}
              >
                {file.path}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={handleDownloadBundle}
            className="hidden shrink-0 items-center gap-1 rounded-md border border-white/10 px-2 py-1 text-[11px] text-neutral-400 transition-colors hover:bg-white/5 hover:text-neutral-100 sm:flex"
          >
            <FileArchive className="size-3" aria-hidden="true" />
            .zip
          </button>
        </div>
      )}

      <div role="tabpanel" className="min-h-0 flex-1 overflow-auto p-4">
        {activeTab === 'diff' && diff !== null && activeFile !== undefined ? (
          <DiffViewer before={previousText ?? ''} after={activeFile.content} className="h-full" />
        ) : activeTab === 'preview' ? (
          <ArtifactSandbox
            artifact={fileArtifact}
            onFixError={onFixError}
            className="h-full min-h-64"
          />
        ) : (
          <CodeViewer
            content={activeFile?.content ?? artifact.content}
            language={activeFile === undefined ? artifact.language : getFileLanguage(activeFile)}
            className="h-full"
          />
        )}
      </div>
    </motion.aside>
  );
}

/** Split-screen canvas: flex sibling on desktop, overlay drawer below `lg`. */
export function ArtifactPanel({ artifact, onClose, onFixError, className }: ArtifactPanelProps) {
  return (
    <AnimatePresence>
      {artifact !== null ? (
        <PanelSurface
          key={artifact.id}
          artifact={artifact}
          onClose={onClose}
          onFixError={onFixError}
          className={className}
        />
      ) : null}
    </AnimatePresence>
  );
}
