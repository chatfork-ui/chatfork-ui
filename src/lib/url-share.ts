import type { ChatTreeState } from '../types/chat';
import {
  MAX_TREE_PAYLOAD_BYTES,
  isChatTreeState,
  isTreePayloadTooLarge,
} from './tree-payload';

/**
 * Zero-backend conversation sharing. The whole tree is serialized into the URL
 * fragment: fragments never reach the server, so no storage or API is involved.
 * CompressionStream keeps links short on modern browsers; older runtimes fall
 * back to plain UTF-8 + base64url and still round-trip correctly.
 */
const SHARE_PREFIX = 'cf=';
const COMPRESSED_FLAG = 'g';
const PLAIN_FLAG = 'u';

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

/**
 * Pipes a byte array through a Web Streams transform and collects the result.
 * Stops as soon as the output budget is exceeded so a gzip bomb cannot force a
 * multi-megabyte allocation before validation.
 */
async function transformBytes(
  bytes: Uint8Array,
  transform: ByteTransform,
  maxBytes: number = MAX_TREE_PAYLOAD_BYTES,
): Promise<Uint8Array | null> {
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
    if (total + result.value.length > maxBytes) {
      await reader.cancel();
      return null;
    }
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
  const json = JSON.stringify(state);
  if (isTreePayloadTooLarge(json)) {
    throw new Error(`Conversation exceeds the ${MAX_TREE_PAYLOAD_BYTES}-byte share limit`);
  }
  const bytes = new TextEncoder().encode(json);
  if (typeof CompressionStream === 'function') {
    try {
      const zipped = await transformBytes(bytes, new CompressionStream('gzip'));
      if (zipped !== null) {
        return `${SHARE_PREFIX}${COMPRESSED_FLAG}${bytesToBase64Url(zipped)}`;
      }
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
  if (encoded === '' || encoded.length > MAX_TREE_PAYLOAD_BYTES * 2) return null;

  try {
    let bytes = base64UrlToBytes(encoded);
    if (flag === COMPRESSED_FLAG) {
      if (typeof DecompressionStream !== 'function') return null;
      const decompressed = await transformBytes(bytes, new DecompressionStream('gzip'));
      if (decompressed === null) return null;
      bytes = decompressed;
    }
    if (bytes.byteLength > MAX_TREE_PAYLOAD_BYTES) return null;

    const text = new TextDecoder().decode(bytes);
    if (isTreePayloadTooLarge(text)) return null;
    const parsed: unknown = JSON.parse(text);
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
