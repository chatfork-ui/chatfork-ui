import { describe, expect, it } from 'vitest';
import {
  ACCENT_PRESETS,
  ACCENT_SHADES,
  DEFAULT_ACCENT_ID,
  accentProperties,
  buildAccentSnippet,
  getAccentPreset,
} from './accent-presets';

describe('accent presets', () => {
  it('exposes five presets with a complete oklch shade scale', () => {
    expect(ACCENT_PRESETS).toHaveLength(5);
    for (const preset of ACCENT_PRESETS) {
      expect(preset.swatch).toMatch(/^oklch\(/);
      for (const shade of ACCENT_SHADES) {
        expect(preset.shades[shade]).toMatch(/^oklch\(/);
      }
    }
    expect(ACCENT_PRESETS.map((preset) => preset.id)).toEqual([
      'indigo',
      'emerald',
      'violet',
      'rose',
      'mono',
    ]);
  });

  it('resolves a preset and falls back on unknown ids', () => {
    expect(getAccentPreset('emerald').label).toBe('Emerald');
    expect(getAccentPreset(DEFAULT_ACCENT_ID).id).toBe('indigo');
    expect(getAccentPreset('unknown' as 'indigo').id).toBe('indigo');
  });

  it('emits one custom property per shade', () => {
    const properties = accentProperties(getAccentPreset('rose'));
    expect(properties).toHaveLength(ACCENT_SHADES.length);
    expect(properties[0]).toEqual(['--cf-accent-100', getAccentPreset('rose').shades['100']]);
  });

  it('builds a copyable Tailwind/CSS snippet that remaps indigo utilities', () => {
    const preset = getAccentPreset('violet');
    const snippet = buildAccentSnippet(preset);

    expect(snippet).toContain('chatfork-ui accent · Violet');
    expect(snippet).toContain(':root {');
    for (const shade of ACCENT_SHADES) {
      expect(snippet).toContain(`--cf-accent-${shade}: ${preset.shades[shade]};`);
      expect(snippet).toContain(`--color-indigo-${shade}: var(--cf-accent-${shade});`);
    }
  });
});
