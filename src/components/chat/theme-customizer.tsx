import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Braces, Check, Copy, Palette } from 'lucide-react';
import {
  ACCENT_PRESETS,
  buildAccentSnippet,
  getAccentPreset,
  type AccentPresetId,
} from '../../lib/accent-presets';
import { cn } from '../../lib/utils';

export interface ThemeCustomizerProps {
  value: AccentPresetId;
  onChange: (id: AccentPresetId) => void;
  className?: string | undefined;
}

const COPY_FEEDBACK_MS = 1600;

/** Compact popover for live accent presets, with a one-click CSS snippet copy. */
export function ThemeCustomizer({ value, onChange, className }: ThemeCustomizerProps) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent): void => {
      if (event.target instanceof Node && !containerRef.current?.contains(event.target)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  useEffect(
    () => () => {
      if (copyTimer.current !== null) clearTimeout(copyTimer.current);
    },
    [],
  );

  const preset = getAccentPreset(value);

  const handleCopy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(buildAccentSnippet(preset));
      setCopied(true);
      if (copyTimer.current !== null) clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopied(false), COPY_FEEDBACK_MS);
    } catch {
      // Clipboard can be denied (insecure origin); the picker stays usable.
      setCopied(false);
    }
  };

  return (
    <div ref={containerRef} className={cn('relative', className)}>
      <button
        type="button"
        aria-label="Theme"
        aria-expanded={open}
        aria-haspopup="listbox"
        title="Customize accent color"
        onClick={() => setOpen((current) => !current)}
        className="flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 text-xs font-medium text-neutral-200 transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-indigo-400"
      >
        <Palette className="size-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">Theme</span>
        <span
          aria-hidden="true"
          className="size-2.5 rounded-full ring-1 ring-white/20"
          style={{ backgroundColor: preset.swatch }}
        />
      </button>

      <AnimatePresence>
        {open ? (
          <motion.div
            role="listbox"
            aria-label="Accent presets"
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 400, damping: 30 }}
            className="absolute right-0 top-10 z-50 w-60 origin-top-right rounded-xl border border-white/10 bg-neutral-900/95 p-2 shadow-2xl shadow-black/60 backdrop-blur"
          >
            <p className="px-2 pb-2 text-[11px] font-medium uppercase tracking-widest text-neutral-500">
              Accent color
            </p>

            {ACCENT_PRESETS.map((item) => (
              <button
                key={item.id}
                type="button"
                role="option"
                aria-selected={item.id === value}
                onClick={() => onChange(item.id)}
                className={cn(
                  'flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-xs transition-colors focus-visible:outline-2 focus-visible:outline-indigo-400',
                  item.id === value
                    ? 'bg-indigo-500/15 text-neutral-100'
                    : 'text-neutral-400 hover:bg-white/5 hover:text-neutral-100',
                )}
              >
                <span
                  aria-hidden="true"
                  className="size-4 shrink-0 rounded-full ring-1 ring-white/20"
                  style={{ backgroundColor: item.swatch }}
                />
                {item.label}
                {item.id === value && <Check className="ml-auto size-3.5 text-indigo-300" aria-hidden="true" />}
              </button>
            ))}

            <div className="mt-2 border-t border-white/10 pt-2">
              <button
                type="button"
                onClick={handleCopy}
                className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-neutral-400 transition-colors hover:bg-white/5 hover:text-neutral-100 focus-visible:outline-2 focus-visible:outline-indigo-400"
              >
                {copied ? (
                  <Check className="size-3.5 text-emerald-400" aria-hidden="true" />
                ) : (
                  <Copy className="size-3.5" aria-hidden="true" />
                )}
                {copied ? 'Copied CSS!' : 'Copy CSS snippet'}
                <Braces className="ml-auto size-3 text-neutral-600" aria-hidden="true" />
              </button>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
