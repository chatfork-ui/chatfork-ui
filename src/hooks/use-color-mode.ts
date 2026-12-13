import { useCallback, useEffect, useState } from 'react';
import {
  COLOR_MODE_ATTRIBUTE,
  LIGHT_PREFERENCE_QUERY,
  loadColorMode,
  saveColorMode,
  systemPrefersLight,
  type ColorMode,
} from '../lib/color-mode';

export interface ColorModeController {
  mode: ColorMode;
  setMode: (mode: ColorMode) => void;
  toggle: () => void;
}

/**
 * Owns the light/dark choice above the keyed playground so Reset Demo keeps it.
 * Applies the palette through a root attribute — CSS flips the semantic tokens,
 * every surface follows without a per-component theme branch.
 */
export function useColorMode(): ColorModeController {
  const [mode, setModeState] = useState<ColorMode>(
    () => loadColorMode() ?? (systemPrefersLight() ? 'light' : 'dark'),
  );

  // Persist only explicit choices so the system preference keeps working until
  // the user actually flips the toggle.
  const [hasChoice, setHasChoice] = useState(() => loadColorMode() !== null);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    root.setAttribute(COLOR_MODE_ATTRIBUTE, mode);
    root.style.colorScheme = mode;
  }, [mode]);

  useEffect(() => {
    if (hasChoice || typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const query = window.matchMedia(LIGHT_PREFERENCE_QUERY);
    const onChange = (event: MediaQueryListEvent): void => {
      setModeState(event.matches ? 'light' : 'dark');
    };
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, [hasChoice]);

  const setMode = useCallback((next: ColorMode): void => {
    setModeState(next);
    setHasChoice(true);
    saveColorMode(next);
  }, []);

  const toggle = useCallback((): void => {
    setMode(mode === 'light' ? 'dark' : 'light');
  }, [mode, setMode]);

  return { mode, setMode, toggle };
}
