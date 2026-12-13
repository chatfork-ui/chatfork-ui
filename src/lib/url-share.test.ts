import {
  CompressionStream as NodeCompressionStream,
  DecompressionStream as NodeDecompressionStream,
} from 'node:stream/web';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ChatTreeState } from '../types/chat';
import { buildShareUrl, decodeTreeFromHash, encodeTreeToHash } from './url-share';

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function textToBase64Url(text: string): string {
  return bytesToBase64Url(new TextEncoder().encode(text));
}

async function gzipText(text: string): Promise<Uint8Array> {
  const source = new ReadableStream<BufferSource>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(text));
      controller.close();
    },
  });
  // Node's stream/web types and the DOM Web Streams types structurally differ.
  const transform = new NodeCompressionStream('gzip') as unknown as ReadableWritablePair<
    Uint8Array,
    BufferSource
  >;
  const reader = source.pipeThrough(transform).getReader();
  const chunks: Uint8Array[] = [];
  for (;;) {
    const result = await reader.read();
    if (result.done) break;
    chunks.push(result.value);
  }
  const output = new Uint8Array(chunks.reduce((total, chunk) => total + chunk.length, 0));
  let offset = 0;
  for (const chunk of chunks) {
    output.set(chunk, offset);
    offset += chunk.length;
  }
  return output;
}

function makeTree(): ChatTreeState {
  return {
    nodes: {
      n1: {
        id: 'n1',
        parentId: null,
        childrenIds: ['n2'],
        role: 'user',
        content: 'Share me 👋',
        createdAt: 1,
        metadata: { status: 'completed' },
      },
      n2: {
        id: 'n2',
        parentId: 'n1',
        childrenIds: [],
        role: 'assistant',
        content: 'A whole conversation fits in a link.',
        createdAt: 2,
        metadata: { status: 'completed', model: 'test-model' },
        artifact: {
          id: 'a1',
          title: 'PricingCard.tsx',
          type: 'code',
          language: 'tsx',
          content: 'export default function Card() { return null; }',
          version: 2,
          createdAt: 3,
        },
      },
    },
    rootIds: ['n1'],
    activeLeafId: 'n2',
    activeArtifactId: 'a1',
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('url-share', () => {
  it('round-trips a full tree through the compressed hash', async () => {
    vi.stubGlobal('CompressionStream', NodeCompressionStream);
    vi.stubGlobal('DecompressionStream', NodeDecompressionStream);
    const tree = makeTree();

    const hash = await encodeTreeToHash(tree);

    expect(hash.startsWith('cf=g')).toBe(true);
    expect(hash).not.toContain('#');
    expect(await decodeTreeFromHash(`#${hash}`)).toEqual(tree);
  });

  it('falls back to base64url when compression is unavailable', async () => {
    vi.stubGlobal('CompressionStream', undefined);
    vi.stubGlobal('DecompressionStream', undefined);
    const tree = makeTree();

    const hash = await encodeTreeToHash(tree);

    expect(hash.startsWith('cf=u')).toBe(true);
    expect(await decodeTreeFromHash(hash)).toEqual(tree);
  });

  it('rejects unrelated, malformed and corrupt hashes', async () => {
    expect(await decodeTreeFromHash('')).toBeNull();
    expect(await decodeTreeFromHash('#other=payload')).toBeNull();
    expect(await decodeTreeFromHash('cf=xAAAA')).toBeNull();
    expect(await decodeTreeFromHash('cf=u')).toBeNull();
    expect(await decodeTreeFromHash('cf=u!!!not-base64')).toBeNull();

    vi.stubGlobal('CompressionStream', undefined);
    vi.stubGlobal('DecompressionStream', undefined);
    const garbage = btoa('{"nodes":[]}').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    expect(await decodeTreeFromHash(`cf=u${garbage}`)).toBeNull();
  });

  it('rejects prototype-polluting keys anywhere in a share payload', async () => {
    vi.stubGlobal('CompressionStream', undefined);
    vi.stubGlobal('DecompressionStream', undefined);
    const rootKey = JSON.stringify(makeTree()).replace(
      '{"nodes"',
      '{"__proto__":{"polluted":true},"nodes"',
    );
    const nestedKey = JSON.stringify(makeTree()).replace(
      '"metadata":{"status":"completed"}',
      '"metadata":{"status":"completed","constructor":{"prototype":{"polluted":true}}}',
    );

    expect(await decodeTreeFromHash(`cf=u${textToBase64Url(rootKey)}`)).toBeNull();
    expect(await decodeTreeFromHash(`cf=u${textToBase64Url(nestedKey)}`)).toBeNull();
    expect(({} as Record<string, unknown>)['polluted']).toBeUndefined();
  });

  it('rejects oversized plain and compressed payloads before hydration', async () => {
    const tree = makeTree();
    tree.nodes['n1']!.content = 'x'.repeat(2 * 1024 * 1024 + 1);
    const json = JSON.stringify(tree);

    vi.stubGlobal('CompressionStream', undefined);
    vi.stubGlobal('DecompressionStream', undefined);
    expect(await decodeTreeFromHash(`cf=u${textToBase64Url(json)}`)).toBeNull();
    await expect(encodeTreeToHash(tree)).rejects.toThrow('share limit');

    vi.stubGlobal('CompressionStream', NodeCompressionStream);
    vi.stubGlobal('DecompressionStream', NodeDecompressionStream);
    const zipped = await gzipText(json);
    expect(zipped.byteLength).toBeLessThan(64 * 1024); // tiny bomb, huge expansion
    expect(await decodeTreeFromHash(`cf=g${bytesToBase64Url(zipped)}`)).toBeNull();
  });

  it('builds an absolute share URL while preserving the query string', async () => {
    vi.stubGlobal('CompressionStream', undefined);
    vi.stubGlobal('DecompressionStream', undefined);
    const tree = makeTree();

    const url = await buildShareUrl(tree, 'https://example.com/chat?view=compact');
    const parsed = new URL(url);

    expect(parsed.origin).toBe('https://example.com');
    expect(parsed.pathname).toBe('/chat');
    expect(parsed.search).toBe('?view=compact');
    expect(parsed.hash.startsWith('#cf=u')).toBe(true);
    expect(await decodeTreeFromHash(parsed.hash)).toEqual(tree);
  });
});
