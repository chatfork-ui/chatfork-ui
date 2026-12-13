/**
 * Provider-agnostic color mode contract.
 *
 * The palette itself lives in CSS custom properties: `useColorMode` flips a data
 * attribute on the document root, and the stylesheet remaps Tailwind's neutral
 * tokens. This module owns only the serializable value and safe storage reads.
 */

export type ColorMode = 'light' | 'dark';

export const COLOR_MODE_KEY = 'chatforkColorMode';
export const COLOR_MODE_ATTRIBUTE = 'data-color-mode';
export const LIGHT_PREFERENCE_QUERY = '(prefers-color-scheme: light)';

/** Strict parser: anything other than the two known values is ignored. */
export function parseColorMode(value: unknown): ColorMode | null {
  return value === 'light' || value === 'dark' ? value : null;
}

/** Reads an explicit choice; corrupt or denied storage falls back to null. */
export function loadColorMode(): ColorMode | null {
  if (typeof window === 'undefined') return null;
  try {
    return parseColorMode(window.localStorage.getItem(COLOR_MODE_KEY));
  } catch {
    return null;
  }
}

/** Best-effort write; private browsing and quota errors must not break the UI. */
export function saveColorMode(mode: ColorMode): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(COLOR_MODE_KEY, mode);
  } catch {
    // Storage is optional.
  }
}

/** System hint used only while the user has not made an explicit choice. */
export function systemPrefersLight(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia(LIGHT_PREFERENCE_QUERY).matches;
}
