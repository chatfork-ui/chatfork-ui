import type { ChatTreeState } from '../types/chat';

/**
 * Zero-backend conversation sharing. The whole tree is serialized into the URL
 * fragment: fragments never reach the server, so no storage or API is involved.
 * CompressionStream keeps links short on modern browsers; older runtimes fall
 * back to plain UTF-8 + base64url and still round-trip correctly.
 */
const SHARE_PREFIX = 'cf=';
const COMPRESSED_FLAG = 'g';
const PLAIN_FLAG = 'u';

/** Shallow validation is enough to reject corrupt or hostile hash payloads. */
function isChatTreeState(value: unknown): value is ChatTreeState {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  const nodes = record['nodes'];
  return (
    typeof nodes === 'object' && nodes !== null && !Array.isArray(nodes) &&
    Array.isArray(record['rootIds']) &&
    (record['activeLeafId'] === null || typeof record['activeLeafId'] === 'string') &&
    (record['activeArtifactId'] === null || typeof record['activeArtifactId'] === 'string')
  );
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(input: string): Uint8Array {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

interface ByteTransform {
  readable: ReadableStream<Uint8Array>;
  writable: WritableStream<BufferSource>;
}

/** Pipes a byte array through a Web Streams transform and collects the result. */
async function transformBytes(bytes: Uint8Array, transform: ByteTransform): Promise<Uint8Array> {
  const source = new ReadableStream<BufferSource>({
    start(controller) {
      // Copy into an ArrayBuffer-backed view; Uint8Array<ArrayBufferLike> is not
      // accepted as a BufferSource by the DOM typings (SharedArrayBuffer union).
      controller.enqueue(new Uint8Array(bytes));
      controller.close();
    },
  });
  const reader = source.pipeThrough(transform).getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  for (;;) {
    const result = await reader.read();
    if (result.done) break;
    chunks.push(result.value);
    total += result.value.length;
  }

  const output = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    output.set(chunk, offset);
    offset += chunk.length;
  }
  return output;
}

/** Encodes a tree as a hash fragment body (no leading `#`). */
export async function encodeTreeToHash(state: ChatTreeState): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(state));
  if (typeof CompressionStream === 'function') {
    try {
      const zipped = await transformBytes(bytes, new CompressionStream('gzip'));
      return `${SHARE_PREFIX}${COMPRESSED_FLAG}${bytesToBase64Url(zipped)}`;
    } catch {
      // Compression is an optimization only; fall back to the portable encoding.
    }
  }
  return `${SHARE_PREFIX}${PLAIN_FLAG}${bytesToBase64Url(bytes)}`;
}

/** Decodes a hash fragment (with or without `#`), returning null for bad input. */
export async function decodeTreeFromHash(hash: string): Promise<ChatTreeState | null> {
  const normalized = hash.startsWith('#') ? hash.slice(1) : hash;
  if (!normalized.startsWith(SHARE_PREFIX)) return null;

  const payload = normalized.slice(SHARE_PREFIX.length);
  const flag = payload[0];
  const encoded = payload.slice(1);
  if (flag !== COMPRESSED_FLAG && flag !== PLAIN_FLAG) return null;
  if (encoded === '') return null;

  try {
    let bytes = base64UrlToBytes(encoded);
    if (flag === COMPRESSED_FLAG) {
      if (typeof DecompressionStream !== 'function') return null;
      bytes = await transformBytes(bytes, new DecompressionStream('gzip'));
    }
    const parsed: unknown = JSON.parse(new TextDecoder().decode(bytes));
    return isChatTreeState(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/** Produces a shareable absolute URL with the conversation stored in its fragment. */
export async function buildShareUrl(state: ChatTreeState, href: string): Promise<string> {
  const url = new URL(href);
  url.hash = await encodeTreeToHash(state);
  return url.toString();
}
