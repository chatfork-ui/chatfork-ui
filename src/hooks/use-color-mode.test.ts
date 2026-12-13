import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { COLOR_MODE_ATTRIBUTE, COLOR_MODE_KEY } from '../lib/color-mode';
import { useColorMode } from './use-color-mode';

function stubMatchMedia(matches: boolean): {
  listeners: Set<(event: MediaQueryListEvent) => void>;
  restore: () => void;
} {
  const listeners = new Set<(event: MediaQueryListEvent) => void>();
  const original = window.matchMedia;
  window.matchMedia = ((query: string) => ({
    matches,
    media: query,
    onchange: null,
    addEventListener: (_type: string, listener: (event: MediaQueryListEvent) => void) => {
      listeners.add(listener);
    },
    removeEventListener: (_type: string, listener: (event: MediaQueryListEvent) => void) => {
      listeners.delete(listener);
    },
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => true,
  })) as typeof window.matchMedia;

  return {
    listeners,
    restore: () => {
      window.matchMedia = original;
    },
  };
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
  document.documentElement.removeAttribute(COLOR_MODE_ATTRIBUTE);
  document.documentElement.style.removeProperty('color-scheme');
});

describe('useColorMode', () => {
  it('defaults to dark and follows the system hint until a choice is made', () => {
    const media = stubMatchMedia(true);
    try {
      const { result } = renderHook(() => useColorMode());
      expect(result.current.mode).toBe('light');
      expect(document.documentElement.getAttribute(COLOR_MODE_ATTRIBUTE)).toBe('light');
      expect(document.documentElement.style.colorScheme).toBe('light');
      expect(localStorage.getItem(COLOR_MODE_KEY)).toBeNull();

      act(() => {
        const listener = [...media.listeners][0];
        listener?.({ matches: false } as MediaQueryListEvent);
      });
      expect(result.current.mode).toBe('dark');
      expect(document.documentElement.getAttribute(COLOR_MODE_ATTRIBUTE)).toBe('dark');
    } finally {
      media.restore();
    }
  });

  it('hydrates a stored choice and persists toggles', () => {
    localStorage.setItem(COLOR_MODE_KEY, 'light');
    const { result } = renderHook(() => useColorMode());
    expect(result.current.mode).toBe('light');

    act(() => result.current.toggle());
    expect(result.current.mode).toBe('dark');
    expect(localStorage.getItem(COLOR_MODE_KEY)).toBe('dark');
    expect(document.documentElement.getAttribute(COLOR_MODE_ATTRIBUTE)).toBe('dark');

    act(() => result.current.setMode('light'));
    expect(result.current.mode).toBe('light');
    expect(localStorage.getItem(COLOR_MODE_KEY)).toBe('light');
  });

  it('ignores corrupt stored values', () => {
    localStorage.setItem(COLOR_MODE_KEY, 'sepia');
    const media = stubMatchMedia(false);
    try {
      const { result } = renderHook(() => useColorMode());
      expect(result.current.mode).toBe('dark');
    } finally {
      media.restore();
    }
  });

  it('stops following the system once the user chose a mode', () => {
    const media = stubMatchMedia(true);
    try {
      const { result } = renderHook(() => useColorMode());
      act(() => result.current.toggle());
      expect(result.current.mode).toBe('dark');

      act(() => {
        const listener = [...media.listeners][0];
        listener?.({ matches: true } as MediaQueryListEvent);
      });
      expect(result.current.mode).toBe('dark');
    } finally {
      media.restore();
    }
  });
});
