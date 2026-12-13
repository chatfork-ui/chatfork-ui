import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, Copy } from 'lucide-react';
import { parseMarkdown, type MarkdownBlock, type MarkdownInline } from '../../lib/markdown';
import { cn } from '../../lib/utils';
import { CodeViewer } from './code-viewer';

const COPY_FEEDBACK_MS = 1600;

interface CodeBlockProps {
  content: string;
  language: string | null;
}

/** Fenced code block with its own language bar and one-click clipboard action. */
function CodeBlock({ content, language }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (copyTimer.current !== null) clearTimeout(copyTimer.current);
    },
    [],
  );

  const handleCopy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      if (copyTimer.current !== null) clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopied(false), COPY_FEEDBACK_MS);
    } catch {
      // Clipboard access can be denied; keep the button in its idle state.
      setCopied(false);
    }
  };

  return (
    <div className="my-3 overflow-hidden rounded-xl border border-white/10 bg-neutral-950">
      <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.02] px-3 py-1.5">
        <span className="font-mono text-[10px] uppercase tracking-widest text-neutral-500">
          {language ?? 'text'}
        </span>
        <button
          type="button"
          aria-label={copied ? 'Copied' : 'Copy code'}
          onClick={handleCopy}
          className="flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-neutral-400 transition-colors hover:bg-white/5 hover:text-neutral-100 focus-visible:outline-2 focus-visible:outline-indigo-400"
        >
          {copied ? (
            <Check className="size-3 text-emerald-400" aria-hidden="true" />
          ) : (
            <Copy className="size-3" aria-hidden="true" />
          )}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <CodeViewer
        content={content}
        language={language ?? undefined}
        showHeader={false}
        className="rounded-none border-0"
      />
    </div>
  );
}

function renderInline(tokens: MarkdownInline[]): ReactNode[] {
  return tokens.map((token, index) => {
    switch (token.kind) {
      case 'text':
        return <Fragment key={index}>{token.value}</Fragment>;
      case 'strong':
        return (
          <strong key={index} className="font-semibold text-neutral-100">
            {token.value}
          </strong>
        );
      case 'emphasis':
        return (
          <em key={index} className="italic text-neutral-200">
            {token.value}
          </em>
        );
      case 'code':
        return (
          <code
            key={index}
            className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[0.9em] text-emerald-300"
          >
            {token.value}
          </code>
        );
      case 'link':
        return (
          <a
            key={index}
            href={token.href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-indigo-300 underline decoration-indigo-400/40 underline-offset-2 hover:text-indigo-200"
          >
            {token.label}
          </a>
        );
    }
  });
}

function renderBlock(block: MarkdownBlock, key: number): ReactNode {
  switch (block.kind) {
    case 'heading': {
      const className = 'font-semibold tracking-tight text-neutral-100';
      const children = renderInline(block.tokens);
      switch (block.level) {
        case 1:
          return <h1 key={key} className={cn('mb-2 mt-4 text-xl', className)}>{children}</h1>;
        case 2:
          return <h2 key={key} className={cn('mb-2 mt-4 text-lg', className)}>{children}</h2>;
        case 3:
          return <h3 key={key} className={cn('mb-2 mt-3 text-base', className)}>{children}</h3>;
        default:
          return <h4 key={key} className={cn('mb-2 mt-3 text-sm', className)}>{children}</h4>;
      }
    }
    case 'paragraph':
      return (
        <p key={key} className="my-2 leading-6 text-neutral-300">
          {renderInline(block.tokens)}
        </p>
      );
    case 'code':
      return <CodeBlock key={key} content={block.content} language={block.language} />;
    case 'list': {
      const items = block.items.map((item, index) => <li key={index}>{renderInline(item)}</li>);
      return block.ordered ? (
        <ol key={key} className="my-2 list-decimal space-y-1 pl-6 text-neutral-300">{items}</ol>
      ) : (
        <ul key={key} className="my-2 list-disc space-y-1 pl-6 text-neutral-300">{items}</ul>
      );
    }
    case 'quote':
      return (
        <blockquote
          key={key}
          className="my-3 border-l-2 border-indigo-400/60 pl-4 italic text-neutral-400"
        >
          {renderInline(block.tokens)}
        </blockquote>
      );
    case 'rule':
      return <hr key={key} className="my-4 border-white/10" />;
  }
}

export interface MarkdownViewProps {
  content: string;
  className?: string | undefined;
}

/** Dependency-free markdown renderer that renders blocks as typed React nodes. */
export function MarkdownView({ content, className }: MarkdownViewProps) {
  const blocks = parseMarkdown(content);
  return (
    <div className={cn('mx-auto w-full min-w-0 text-sm', className)}>
      {blocks.map((block, index) => renderBlock(block, index))}
    </div>
  );
}
