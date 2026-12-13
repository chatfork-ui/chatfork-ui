import type { ChatTreeState } from '../types/chat';

/**
 * Hardening for untrusted conversation trees (share links, localStorage and
 * storage adapters). Trees are plain JSON, but hostile JSON can still smuggle
 * prototype-polluting keys or exhaust memory when decompressed.
 */

/** Maximum decoded UTF-8 payload accepted from a share link or local cache. */
export const MAX_TREE_PAYLOAD_BYTES = 2 * 1024 * 1024;

const UNSAFE_KEYS: ReadonlySet<string> = new Set(['__proto__', 'constructor', 'prototype']);
const MAX_INSPECTED_VALUES = 100_000;
const MAX_INSPECTION_DEPTH = 64;

/**
 * True when a decoded JSON string exceeds the share budget. `length` counts
 * UTF-16 code units and is always <= the UTF-8 byte length, so the cheap check
 * bounds the allocation needed for the exact byte count.
 */
export function isTreePayloadTooLarge(text: string): boolean {
  if (text.length > MAX_TREE_PAYLOAD_BYTES) return true;
  return new TextEncoder().encode(text).byteLength > MAX_TREE_PAYLOAD_BYTES;
}

/**
 * Rejects dangerous property names anywhere in a payload, including nested
 * metadata. Iterative traversal avoids stack overflow on deeply nested JSON;
 * the depth/value budgets also bound hostile adapter-supplied object graphs.
 */
export function hasUnsafeTreeKeys(value: unknown): boolean {
  const pending: Array<{ value: unknown; depth: number }> = [{ value, depth: 0 }];
  let inspected = 0;

  while (pending.length > 0) {
    const entry = pending.pop();
    if (entry === undefined) break;
    if (entry.depth > MAX_INSPECTION_DEPTH) return true;

    const current = entry.value;
    if (current === null || typeof current !== 'object') continue;

    inspected += 1;
    if (inspected > MAX_INSPECTED_VALUES) return true;

    if (Array.isArray(current)) {
      for (const item of current) pending.push({ value: item, depth: entry.depth + 1 });
      continue;
    }

    for (const key of Object.keys(current)) {
      if (UNSAFE_KEYS.has(key)) return true;
      pending.push({
        value: (current as Record<string, unknown>)[key],
        depth: entry.depth + 1,
      });
    }
  }

  return false;
}

/** Structural guard shared by every untrusted tree entry point. */
export function isChatTreeState(value: unknown): value is ChatTreeState {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  if (hasUnsafeTreeKeys(value)) return false;

  const record = value as Record<string, unknown>;
  const nodes = record['nodes'];
  return (
    typeof nodes === 'object' && nodes !== null && !Array.isArray(nodes) &&
    Array.isArray(record['rootIds']) &&
    (record['activeLeafId'] === null || typeof record['activeLeafId'] === 'string') &&
    (record['activeArtifactId'] === null || typeof record['activeArtifactId'] === 'string')
  );
}
