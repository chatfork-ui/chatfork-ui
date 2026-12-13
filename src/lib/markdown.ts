/**
 * Small dependency-free Markdown parser for artifact previews.
 *
 * It produces typed blocks that React renders as JSX text nodes, so untrusted
 * markdown can never inject HTML — there is no `dangerouslySetInnerHTML` anywhere.
 */

export type MarkdownInline =
  | { kind: 'text'; value: string }
  | { kind: 'strong'; value: string }
  | { kind: 'emphasis'; value: string }
  | { kind: 'code'; value: string }
  | { kind: 'link'; label: string; href: string };

export type MarkdownBlock =
  | { kind: 'heading'; level: number; tokens: MarkdownInline[] }
  | { kind: 'paragraph'; tokens: MarkdownInline[] }
  | { kind: 'code'; language: string | null; content: string }
  | { kind: 'list'; ordered: boolean; items: MarkdownInline[][] }
  | { kind: 'quote'; tokens: MarkdownInline[] }
  | { kind: 'rule' };

// The link alternative allows one level of parentheses so URLs like `...(1)` parse whole.
const INLINE_PATTERN =
  /(`[^`]+`|\*\*[^*]+\*\*|__[^_]+__|\*[^*\n]+?\*|_[^_\n]+?_|\[[^\]]+\]\((?:[^()\s]|\([^()]*\))*\))/g;

/** Only these URL schemes are allowed to become clickable links. */
const SAFE_HREF = /^(https?:\/\/|mailto:|#|\/)/i;

function toInlineToken(raw: string): MarkdownInline {
  if (raw.startsWith('`')) return { kind: 'code', value: raw.slice(1, -1) };
  if (raw.startsWith('**') || raw.startsWith('__')) {
    return { kind: 'strong', value: raw.slice(2, -2) };
  }
  if (raw.startsWith('[')) {
    const separator = raw.indexOf('](');
    const href = raw.slice(separator + 2, -1);
    return {
      kind: 'link',
      label: raw.slice(1, separator),
      href: SAFE_HREF.test(href) ? href : '#',
    };
  }
  return { kind: 'emphasis', value: raw.slice(1, -1) };
}

export function parseInline(source: string): MarkdownInline[] {
  const tokens: MarkdownInline[] = [];
  let cursor = 0;

  for (const match of source.matchAll(INLINE_PATTERN)) {
    const start = match.index;
    const raw = match[0] ?? '';
    if (start === undefined) continue;
    if (start > cursor) tokens.push({ kind: 'text', value: source.slice(cursor, start) });
    tokens.push(toInlineToken(raw));
    cursor = start + raw.length;
  }

  if (cursor < source.length) tokens.push({ kind: 'text', value: source.slice(cursor) });
  return tokens;
}

const FENCE = /^```([\w-]*)\s*$/;
const HEADING = /^(#{1,4})\s+(.+)$/;
const RULE = /^\s*(---|\*\*\*|___)\s*$/;
const QUOTE = /^>\s?/;
const LIST_ITEM = /^\s*([-+*]|\d+[.)])\s+(.+)$/;

export function parseMarkdown(source: string): MarkdownBlock[] {
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  const blocks: MarkdownBlock[] = [];
  let paragraph: string[] = [];
  let index = 0;

  const flushParagraph = (): void => {
    if (paragraph.length === 0) return;
    blocks.push({ kind: 'paragraph', tokens: parseInline(paragraph.join(' ')) });
    paragraph = [];
  };

  while (index < lines.length) {
    const line = lines[index] ?? '';

    const fence = FENCE.exec(line);
    if (fence) {
      flushParagraph();
      const language = fence[1] || null;
      const code: string[] = [];
      index += 1;
      while (index < lines.length && !/^```\s*$/.test(lines[index] ?? '')) {
        code.push(lines[index] ?? '');
        index += 1;
      }
      if (index < lines.length) index += 1;
      blocks.push({ kind: 'code', language, content: code.join('\n') });
      continue;
    }

    if (line.trim() === '') {
      flushParagraph();
      index += 1;
      continue;
    }

    const heading = HEADING.exec(line);
    if (heading) {
      flushParagraph();
      blocks.push({
        kind: 'heading',
        level: (heading[1] ?? '#').length,
        tokens: parseInline(heading[2] ?? ''),
      });
      index += 1;
      continue;
    }

    if (RULE.test(line)) {
      flushParagraph();
      blocks.push({ kind: 'rule' });
      index += 1;
      continue;
    }

    if (QUOTE.test(line)) {
      flushParagraph();
      const quoted: string[] = [];
      while (index < lines.length && QUOTE.test(lines[index] ?? '')) {
        quoted.push((lines[index] ?? '').replace(QUOTE, ''));
        index += 1;
      }
      blocks.push({ kind: 'quote', tokens: parseInline(quoted.join(' ')) });
      continue;
    }

    if (LIST_ITEM.test(line)) {
      flushParagraph();
      const ordered = /^\s*\d+[.)]/.test(line);
      const items: MarkdownInline[][] = [];
      while (index < lines.length) {
        const item = LIST_ITEM.exec(lines[index] ?? '');
        if (!item) break;
        items.push(parseInline(item[2] ?? ''));
        index += 1;
      }
      blocks.push({ kind: 'list', ordered, items });
      continue;
    }

    paragraph.push(line.trim());
    index += 1;
  }

  flushParagraph();
  return blocks;
}
