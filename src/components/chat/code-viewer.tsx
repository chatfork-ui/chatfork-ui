import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';

/** Deliberately lightweight: keyword/string/comment/number tinting without a parser dependency. */
const TOKEN_PATTERN =
  /(\/\/[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b(?:const|let|var|function|return|if|else|for|while|import|from|export|default|class|new|await|async|type|interface|extends|implements|null|undefined|true|false|this|try|catch|throw|as|of|in|void|switch|case|break|continue)\b|\b\d+(?:\.\d+)?\b)/g;

function tokenClass(raw: string): string {
  if (raw.startsWith('//')) return 'text-neutral-500 italic';
  if (/^["'`]/.test(raw)) return 'text-emerald-300';
  if (/^\d/.test(raw)) return 'text-amber-300';
  return 'text-violet-300';
}

function highlight(line: string): ReactNode[] {
  const parts: ReactNode[] = [];
  let cursor = 0;

  for (const match of line.matchAll(TOKEN_PATTERN)) {
    const start = match.index;
    const raw = match[0] ?? '';
    if (start === undefined) continue;
    if (start > cursor) parts.push(line.slice(cursor, start));
    parts.push(
      <span key={`${start}-${raw}`} className={tokenClass(raw)}>
        {raw}
      </span>,
    );
    cursor = start + raw.length;
  }

  if (cursor < line.length) parts.push(line.slice(cursor));
  return parts;
}

export interface CodeViewerProps {
  content: string;
  language?: string | undefined;
  /** The Code tab shows its own header; embedded code blocks supply one instead. */
  showHeader?: boolean | undefined;
  className?: string | undefined;
}

/** Scrollable, line-numbered code surface shared by the sandbox and the Code tab. */
export function CodeViewer({ content, language, showHeader = true, className }: CodeViewerProps) {
  const lines = content.replace(/\r\n/g, '\n').split('\n');

  return (
    <div className={cn('overflow-auto rounded-xl border border-white/10 bg-neutral-950', className)}>
      {showHeader ? (
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-white/10 bg-neutral-950 px-4 py-2 font-mono text-[11px] uppercase tracking-widest text-neutral-500">
          <span>{language ?? 'text'}</span>
          <span>{lines.length} lines</span>
        </div>
      ) : null}
      <pre className="min-w-max py-3 font-mono text-[12.5px] leading-6">
        <code>
          {lines.map((line, index) => (
            <span key={index} className="flex">
              <span className="sticky left-0 w-12 shrink-0 select-none bg-neutral-950 pr-4 text-right text-neutral-600">
                {index + 1}
              </span>
              <span className="whitespace-pre pr-6 text-neutral-200">{highlight(line)}</span>
            </span>
          ))}
        </code>
      </pre>
    </div>
  );
}
