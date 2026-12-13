/**
 * Shared helpers for user-supplied attachment URLs.
 *
 * Attachments can originate from a file picker, a clipboard paste or a remote
 * adapter, so URLs are treated as untrusted before they reach `href`/`src`.
 */
import type { Attachment } from '../types/chat';

export function safeAttachmentUrl(url: string | undefined): string | null {
  if (typeof url !== 'string' || url === '') return null;
  try {
    const base = typeof window === 'undefined' ? 'https://localhost' : window.location.href;
    const parsed = new URL(url, base);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:' || parsed.protocol === 'blob:') {
      return parsed.href;
    }
    if (parsed.protocol === 'data:' && /^data:image\//i.test(url)) return parsed.href;
    return null;
  } catch {
    return null;
  }
}

/**
 * Media elements get a tighter allow-list than image/file links: only opaque
 * `blob:` sources and ordinary HTTP(S) URLs may be handed to `<video>`/`<audio>`.
 * `data:` is deliberately excluded — a huge inline data URI would bypass the
 * attachment size guard once decoded by the browser.
 */
export function safeMediaAttachmentUrl(url: string | undefined): string | null {
  if (typeof url !== 'string' || url === '') return null;
  try {
    const base = typeof window === 'undefined' ? 'https://localhost' : window.location.href;
    const parsed = new URL(url, base);
    if (parsed.protocol === 'blob:' || parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

/** Wraps a picked or pasted File into a serializable attachment descriptor. */
export function attachmentFromFile(file: File): Attachment {
  attachmentCounter += 1;
  const mime = file.type.toLowerCase();
  const type: Attachment['type'] = mime.startsWith('image/')
    ? 'image'
    : mime.startsWith('video/')
      ? 'video'
      : mime.startsWith('audio/')
        ? 'audio'
        : 'file';
  let url = '';
  if (typeof URL.createObjectURL === 'function') {
    try {
      url = URL.createObjectURL(file);
    } catch {
      url = '';
    }
  }

  return {
    id: `attachment_${Date.now().toString(36)}_${attachmentCounter.toString(36)}`,
    name: file.name || (type === 'image' ? 'image.png' : type),
    type,
    url,
    ...(Number.isFinite(file.size) ? { size: file.size } : {}),
  };
}

let attachmentCounter = 0;

/** Human-readable size for attachment chips and file pills. */
export function formatAttachmentSize(size: number | undefined): string {
  if (size === undefined || !Number.isFinite(size) || size < 0) return '';
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(0)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}
