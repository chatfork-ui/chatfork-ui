import { describe, expect, it } from 'vitest';
import type { Artifact } from '../types/chat';
import {
  SANDBOX_CSP,
  SANDBOX_ERROR_MESSAGE_TYPE,
  SANDBOX_RUNTIME_TIMEOUT_MESSAGE,
  buildHtmlSrcDoc,
  buildReactSrcDoc,
  buildSvgSrcDoc,
  getDefaultTab,
  getDefaultTabForArtifact,
  getFileExtension,
  getFileName,
  getMimeType,
  isLiveCodeArtifact,
  isSandboxErrorMessage,
} from './artifact-utils';
import { parseMarkdown } from './markdown';

function artifact(type: Artifact['type'], title: string, language?: string): Artifact {
  return {
    ...(language !== undefined ? { language } : {}),
    id: 'artifact_1',
    title,
    type,
    content: 'content',
    version: 1,
    createdAt: 1,
  };
}

describe('artifact-utils', () => {
  it('resolves the correct extension, filename and mime type', () => {
    expect(getFileExtension(artifact('code', 'Counter.tsx', 'tsx'))).toBe('tsx');
    expect(getFileName(artifact('code', 'Counter.tsx', 'tsx'))).toBe('Counter.tsx');
    expect(getFileName(artifact('html', 'Landing Page'))).toBe('Landing-Page.html');
    expect(getFileName(artifact('svg', 'icon.svg'))).toBe('icon.svg');
    expect(getFileName(artifact('markdown', 'notes'))).toBe('notes.md');
    expect(getFileName(artifact('code', 'mystery', 'brainfuck'))).toBe('mystery.txt');
    expect(getMimeType(artifact('svg', 'icon'))).toBe('image/svg+xml;charset=utf-8');
    expect(getFileName(artifact('html', 'bad/name: "*"'))).toBe('bad-name.html');
  });

  it('defaults code artifacts to the Code tab and others to Preview', () => {
    expect(getDefaultTab('code')).toBe('code');
    expect(getDefaultTab('html')).toBe('preview');
    expect(getDefaultTab('svg')).toBe('preview');
    expect(getDefaultTab('markdown')).toBe('preview');
  });

  it('injects base styles into sandboxed documents and toggles the svg grid', () => {
    const html = buildHtmlSrcDoc('<h1>Hi</h1>');
    expect(html).toContain('<style>');
    expect(html).toContain('box-sizing: border-box');
    expect(html).toContain('<h1>Hi</h1>');

    expect(buildSvgSrcDoc('<svg></svg>', true)).toContain('background-image');
    expect(buildSvgSrcDoc('<svg></svg>', false)).not.toContain('background-image');
  });

  it('locks untrusted HTML/SVG documents behind a network-blocking CSP', () => {
    const html = buildHtmlSrcDoc('<h1>Hi</h1>');
    const svg = buildSvgSrcDoc('<svg></svg>', true);
    const expected = `<meta http-equiv="Content-Security-Policy" content="${SANDBOX_CSP}">`;

    expect(html).toContain(expected);
    expect(svg).toContain(expected);
    expect(html.indexOf(expected)).toBeLessThan(html.indexOf('<style>'));
    expect(svg.indexOf(expected)).toBeLessThan(svg.indexOf('<style>'));
    expect(SANDBOX_CSP).toContain("default-src 'none'");
    expect(SANDBOX_CSP).toContain("script-src 'unsafe-inline'");
    expect(SANDBOX_CSP).toContain('img-src data: blob:');
    expect(SANDBOX_CSP).toContain("connect-src 'none'");
  });

  it('opens only TSX/JSX code artifacts on a live Preview tab', () => {
    expect(isLiveCodeArtifact(artifact('code', 'PricingCard.tsx', 'tsx'))).toBe(true);
    expect(isLiveCodeArtifact(artifact('code', 'Widget.jsx', 'JSX'))).toBe(true);
    expect(isLiveCodeArtifact(artifact('code', 'script.py', 'python'))).toBe(false);
    expect(isLiveCodeArtifact(artifact('html', 'page.html'))).toBe(false);
    expect(getDefaultTabForArtifact(artifact('code', 'PricingCard.tsx', 'tsx'))).toBe('preview');
    expect(getDefaultTabForArtifact(artifact('code', 'query.sql', 'sql'))).toBe('code');
    expect(getDefaultTabForArtifact(artifact('html', 'page.html'))).toBe('preview');
  });

  it('validates structured sandbox error messages from untrusted postMessage events', () => {
    expect(isSandboxErrorMessage({ type: SANDBOX_ERROR_MESSAGE_TYPE, message: 'boom' })).toBe(true);
    expect(isSandboxErrorMessage({ type: 'OTHER', message: 'boom' })).toBe(false);
    expect(isSandboxErrorMessage({ type: SANDBOX_ERROR_MESSAGE_TYPE, message: 42 })).toBe(false);
    expect(isSandboxErrorMessage(null)).toBe(false);
    expect(isSandboxErrorMessage('boom')).toBe(false);
  });

  it('builds an isolated React document with Babel, React, Tailwind and error reporting', () => {
    const source = 'export default function Card() { return <div>Hi</div>; }';
    const doc = buildReactSrcDoc(source, 'tsx');

    expect(doc).toContain('@babel/standalone');
    expect(doc).toContain('esm.sh/react@19');
    expect(doc).toContain('@tailwindcss/browser@4');
    expect(doc).toContain('cf-shimmer');
    expect(doc).toContain(SANDBOX_ERROR_MESSAGE_TYPE);
    expect(doc).toContain('componentDidCatch');
    expect(doc).toContain('isTSX: true');
    expect(doc).toContain(SANDBOX_RUNTIME_TIMEOUT_MESSAGE);
    expect(doc).toContain('setTimeout(function () { report(timeoutMessage); }, 12000)');
    expect(doc.match(/onerror=/g)).toHaveLength(2);
    expect(buildReactSrcDoc(source, 'jsx')).toContain("presets = ['react']");
  });

  it('escapes script-breaking source before embedding it in the sandbox module', () => {
    const doc = buildReactSrcDoc('</script><script>alert(1)</script>', 'tsx');

    expect(doc).not.toContain('var source = "</script>');
    expect(doc).toContain('\\u003c/script>');
  });

  it('embeds a syntactically valid module script even with hostile source', () => {
    const doc = buildReactSrcDoc('</script> const x: number = 1;', 'tsx');
    const scripts = [...doc.matchAll(/<script type="module">([\s\S]*?)<\/script>/g)];

    expect(scripts).toHaveLength(1);
    const body = scripts[0]?.[1] ?? '';
    expect(body.length).toBeGreaterThan(0);
    expect(() => new Function(body)).not.toThrow();
  });
});

describe('parseMarkdown', () => {
  it('parses headings, lists, fenced code and inline tokens safely', () => {
    const blocks = parseMarkdown('# Title\n\n- one\n- two\n\n```ts\nconst x = 1;\n```\n\n**bold** and `code`');

    expect(blocks.map((block) => block.kind)).toEqual([
      'heading',
      'list',
      'code',
      'paragraph',
    ]);
    expect(blocks[2]).toMatchObject({ kind: 'code', language: 'ts', content: 'const x = 1;' });
    expect(blocks[3]).toMatchObject({
      kind: 'paragraph',
      tokens: [
        { kind: 'strong', value: 'bold' },
        { kind: 'text', value: ' and ' },
        { kind: 'code', value: 'code' },
      ],
    });
  });

  it('rejects unsafe link schemes', () => {
    const blocks = parseMarkdown('[click](javascript:alert(1))');
    expect(blocks[0]).toMatchObject({ tokens: [{ kind: 'link', label: 'click', href: '#' }] });
  });
});
