/** Tailwind v4 color shades the UI actually uses; overriding these recolors every accent surface. */
export const ACCENT_SHADES = ['100', '200', '300', '400', '500'] as const;

export type AccentShade = (typeof ACCENT_SHADES)[number];

export type AccentPresetId = 'indigo' | 'emerald' | 'violet' | 'rose' | 'mono';

export interface AccentPreset {
  id: AccentPresetId;
  label: string;
  /** Solid preview color for the popover swatch. */
  swatch: string;
  /** OKLCH tokens matching Tailwind's `--color-*` scale. */
  shades: Record<AccentShade, string>;
}

/**
 * Accent tokens are Tailwind v4's own oklch values. The UI is written with
 * `indigo-*` utilities, so remapping `--color-indigo-*` recolors it live with
 * zero component changes and no extra stylesheet.
 */
const INDIGO: AccentPreset = {
  id: 'indigo',
  label: 'Indigo',
  swatch: 'oklch(58.5% 0.233 277.117)',
  shades: {
    '100': 'oklch(93% 0.034 272.788)',
    '200': 'oklch(87% 0.065 274.039)',
    '300': 'oklch(78.5% 0.115 274.713)',
    '400': 'oklch(67.3% 0.182 276.935)',
    '500': 'oklch(58.5% 0.233 277.117)',
  },
};

export const ACCENT_PRESETS: readonly AccentPreset[] = [
  INDIGO,
  {
    id: 'emerald',
    label: 'Emerald',
    swatch: 'oklch(69.6% 0.17 162.48)',
    shades: {
      '100': 'oklch(95% 0.052 163.051)',
      '200': 'oklch(90.5% 0.093 164.15)',
      '300': 'oklch(84.5% 0.143 164.978)',
      '400': 'oklch(76.5% 0.177 163.223)',
      '500': 'oklch(69.6% 0.17 162.48)',
    },
  },
  {
    id: 'violet',
    label: 'Violet',
    swatch: 'oklch(60.6% 0.25 292.717)',
    shades: {
      '100': 'oklch(94.3% 0.029 294.588)',
      '200': 'oklch(89.4% 0.057 293.283)',
      '300': 'oklch(81.1% 0.111 293.571)',
      '400': 'oklch(70.2% 0.183 293.541)',
      '500': 'oklch(60.6% 0.25 292.717)',
    },
  },
  {
    id: 'rose',
    label: 'Rose',
    swatch: 'oklch(64.5% 0.246 16.439)',
    shades: {
      '100': 'oklch(94.1% 0.03 12.58)',
      '200': 'oklch(89.2% 0.058 10.001)',
      '300': 'oklch(81% 0.117 11.638)',
      '400': 'oklch(71.2% 0.194 13.428)',
      '500': 'oklch(64.5% 0.246 16.439)',
    },
  },
  {
    id: 'mono',
    label: 'Monochrome',
    swatch: 'oklch(70.5% 0.015 286.067)',
    shades: {
      '100': 'oklch(96.7% 0.001 286.375)',
      '200': 'oklch(92% 0.004 286.32)',
      '300': 'oklch(87.1% 0.006 286.286)',
      '400': 'oklch(70.5% 0.015 286.067)',
      '500': 'oklch(55.2% 0.016 285.938)',
    },
  },
];

export const DEFAULT_ACCENT_ID: AccentPresetId = 'indigo';

/** Falls back to the default instead of throwing on an unknown persisted value. */
export function getAccentPreset(id: AccentPresetId): AccentPreset {
  return ACCENT_PRESETS.find((preset) => preset.id === id) ?? INDIGO;
}

/** CSS custom properties applied by the live customizer, in the order Tailwind expects. */
export function accentProperties(preset: AccentPreset): ReadonlyArray<readonly [string, string]> {
  return ACCENT_SHADES.map((shade) => [
    `--cf-accent-${shade}`,
    preset.shades[shade],
  ] as const);
}

/** Copyable Tailwind v4 / CSS snippet reproducing the selected preset. */
export function buildAccentSnippet(preset: AccentPreset): string {
  const declarations = accentProperties(preset)
    .map(([name, value]) => `  ${name}: ${value};`)
    .join('\n');
  const mapping = ACCENT_SHADES.map(
    (shade) => `  --color-indigo-${shade}: var(--cf-accent-${shade});`,
  ).join('\n');

  return `/* chatfork-ui accent · ${preset.label} */\n:root {\n${declarations}\n\n  /* Remap the indigo-* utilities the registry uses. */\n${mapping}\n}\n`;
}
