import { useEffect, useState } from 'react';
import {
  ACCENT_SHADES,
  DEFAULT_ACCENT_ID,
  accentProperties,
  getAccentPreset,
  type AccentPresetId,
} from '../lib/accent-presets';
import type { ColorMode } from '../lib/color-mode';

export interface AccentTheme {
  presetId: AccentPresetId;
  setPresetId: (id: AccentPresetId) => void;
}

const ACCENT_DATA_KEY = 'chatforkAccent';

/**
 * Applies the selected preset as CSS custom properties on the document root.
 * The registry's accent surfaces use `indigo-*` utilities, which Tailwind v4
 * resolves through `--color-indigo-*` — remapping those variables recolors the
 * whole UI live without touching a single component or adding a stylesheet.
 *
 * In light mode the text-facing shades (100–300) are darkened via `color-mix`,
 * so accent labels keep contrast on white while solid buttons stay vivid.
 */
export function useAccentTheme(mode: ColorMode = 'dark'): AccentTheme {
  const [presetId, setPresetId] = useState<AccentPresetId>(DEFAULT_ACCENT_ID);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    const preset = getAccentPreset(presetId);

    for (const [name, value] of accentProperties(preset)) root.style.setProperty(name, value);
    for (const shade of ACCENT_SHADES) {
      const reference =
        mode === 'light' && shade === '100'
          ? `color-mix(in oklab, var(--cf-accent-100) 45%, white)`
          : mode === 'light' && (shade === '200' || shade === '300')
            ? `color-mix(in oklab, var(--cf-accent-500) ${shade === '200' ? '78' : '90'}%, black)`
            : `var(--cf-accent-${shade})`;
      root.style.setProperty(`--color-indigo-${shade}`, reference);
    }
    root.dataset[ACCENT_DATA_KEY] = presetId;

    // Leaving the default preset restores Tailwind's own palette on unmount.
    return () => {
      for (const [name] of accentProperties(preset)) root.style.removeProperty(name);
      for (const shade of ACCENT_SHADES) root.style.removeProperty(`--color-indigo-${shade}`);
      delete root.dataset[ACCENT_DATA_KEY];
    };
  }, [presetId, mode]);

  return { presetId, setPresetId };
}
