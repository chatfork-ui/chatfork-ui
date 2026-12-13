import { useEffect, useRef, useState, type RefObject } from 'react';
import { Grid2x2, TriangleAlert, WandSparkles } from 'lucide-react';
import {
  buildHtmlSrcDoc,
  buildReactSrcDoc,
  buildSvgSrcDoc,
  isLiveCodeArtifact,
  isSandboxErrorMessage,
} from '../../lib/artifact-utils';
import { cn } from '../../lib/utils';
import type { Artifact } from '../../types/chat';
import { CodeViewer } from './code-viewer';
import { MarkdownView } from './markdown-view';

export interface ArtifactSandboxProps {
  artifact: Artifact;
  /** Called by the preview error banner so the host can send a repair prompt. */
  onFixError?: ((errorMessage: string) => void) | undefined;
  className?: string | undefined;
}

interface PreviewFrameProps {
  srcDoc: string;
  title: string;
  iframeRef: RefObject<HTMLIFrameElement | null>;
  className?: string | undefined;
}

/**
 * `sandbox="allow-scripts"` with no `allow-same-origin` gives generated markup an
 * opaque origin: scripts run, but cannot touch the host DOM, storage, or cookies.
 */
function PreviewFrame({ srcDoc, title, iframeRef, className }: PreviewFrameProps) {
  return (
    <iframe
      ref={iframeRef}
      title={`${title} preview`}
      srcDoc={srcDoc}
      sandbox="allow-scripts"
      referrerPolicy="no-referrer"
      className={cn('h-full w-full border-0 bg-[#ffffff]', className)}
    />
  );
}

interface ErrorBannerProps {
  message: string;
  onFixError?: ((errorMessage: string) => void) | undefined;
}

/** Non-intrusive overlay anchored to the bottom edge of the preview canvas. */
function ErrorBanner({ message, onFixError }: ErrorBannerProps) {
  return (
    <div
      role="alert"
      className="absolute inset-x-2 bottom-2 z-10 flex items-start gap-2 rounded-xl border border-rose-400/30 bg-neutral-950/95 px-3 py-2 shadow-lg shadow-black/40 backdrop-blur"
    >
      <TriangleAlert className="mt-0.5 size-4 shrink-0 text-rose-400" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-semibold text-rose-300">Preview error</p>
        <p className="truncate font-mono text-[11px] text-neutral-400" title={message}>
          {message}
        </p>
      </div>
      {onFixError !== undefined && (
        <button
          type="button"
          onClick={() => onFixError(message)}
          className="flex shrink-0 items-center gap-1.5 rounded-lg border border-indigo-400/30 bg-indigo-500/15 px-2.5 py-1.5 text-[11px] font-medium text-indigo-200 transition-colors hover:bg-indigo-500/25 focus-visible:outline-2 focus-visible:outline-indigo-400"
        >
          <WandSparkles className="size-3.5" aria-hidden="true" />
          Fix with AI
        </button>
      )}
    </div>
  );
}

/** Renders the live output of an artifact, choosing a safe surface per artifact type. */
export function ArtifactSandbox({ artifact, onFixError, className }: ArtifactSandboxProps) {
  const [showGrid, setShowGrid] = useState(true);
  const [sandboxError, setSandboxError] = useState<string | null>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);

  // Only messages from our own sandbox window are trusted; the shape guard rejects
  // unrelated postMessage traffic that happens to share the host page.
  useEffect(() => {
    const onMessage = (event: MessageEvent<unknown>): void => {
      if (event.source !== frameRef.current?.contentWindow) return;
      if (!isSandboxErrorMessage(event.data)) return;
      setSandboxError(event.data.message);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const banner = sandboxError === null ? null : (
    <ErrorBanner message={sandboxError} onFixError={onFixError} />
  );

  switch (artifact.type) {
    case 'html':
      return (
        <div className={cn('relative overflow-hidden rounded-xl border border-white/10', className)}>
          <PreviewFrame
            iframeRef={frameRef}
            srcDoc={buildHtmlSrcDoc(artifact.content)}
            title={artifact.title}
          />
          {banner}
        </div>
      );
    case 'svg':
      return (
        <div className={cn('relative overflow-hidden rounded-xl border border-white/10', className)}>
          <PreviewFrame
            iframeRef={frameRef}
            srcDoc={buildSvgSrcDoc(artifact.content, showGrid)}
            title={artifact.title}
          />
          <button
            type="button"
            aria-label="Toggle transparency grid"
            aria-pressed={showGrid}
            onClick={() => setShowGrid((value) => !value)}
            className={cn(
              'absolute top-3 right-3 z-10 flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium backdrop-blur transition-colors',
              showGrid
                ? 'border-indigo-400/40 bg-indigo-500/15 text-indigo-200'
                : 'border-black/10 bg-[#ffffff]/80 text-neutral-600 hover:bg-[#ffffff]',
            )}
          >
            <Grid2x2 className="size-3.5" aria-hidden="true" />
            Grid
          </button>
          {banner}
        </div>
      );
    case 'markdown':
      return <MarkdownView content={artifact.content} className={className} />;
    case 'code': {
      const language = artifact.language?.toLowerCase() ?? '';
      if (isLiveCodeArtifact(artifact) && (language === 'tsx' || language === 'jsx')) {
        return (
          <div className={cn('relative overflow-hidden rounded-xl border border-white/10', className)}>
            <PreviewFrame
              iframeRef={frameRef}
              srcDoc={buildReactSrcDoc(artifact.content, language)}
              title={artifact.title}
            />
            {banner}
          </div>
        );
      }
      return <CodeViewer content={artifact.content} language={artifact.language} className={className} />;
    }
    default:
      return null;
  }
}
