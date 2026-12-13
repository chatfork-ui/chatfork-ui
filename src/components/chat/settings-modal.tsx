import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Database, Settings2, SlidersHorizontal, X } from 'lucide-react';
import { CHAT_MODELS, type ChatSettings } from '../../lib/chat-settings';

export interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: ChatSettings;
  /** Shallow patch; the host owns persistence and propagation. */
  onChange: (patch: Partial<ChatSettings>) => void;
  /** Invoked only after the inline confirmation is accepted. */
  onClearHistory?: (() => void) | undefined;
}

type SettingsTab = 'model' | 'interface';

const FIELD_LABEL = 'block text-xs font-medium text-neutral-300';
const FIELD_CONTROL =
  'mt-1.5 w-full rounded-lg border border-white/10 bg-neutral-950/60 px-3 py-2 text-sm text-neutral-100 outline-none transition-colors focus:border-indigo-400';
const TAB_BUTTON =
  'flex h-9 items-center gap-1.5 border-b-2 px-3 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-indigo-400';

/** Accessible preferences dialog: Escape, focus trap and focus restoration mirror the Tree Map. */
export function SettingsModal({
  isOpen,
  onClose,
  settings,
  onChange,
  onClearHistory,
}: SettingsModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const modelTabRef = useRef<HTMLButtonElement>(null);
  const interfaceTabRef = useRef<HTMLButtonElement>(null);
  const [tab, setTab] = useState<SettingsTab>('model');
  const [confirmClear, setConfirmClear] = useState(false);

  const requestClose = useCallback((): void => {
    setTab('model');
    setConfirmClear(false);
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (event: globalThis.KeyboardEvent): void => {
      if (event.key === 'Escape') requestClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, requestClose]);

  useEffect(() => {
    if (!isOpen) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = dialogRef.current;
    dialog?.focus();

    const focusable = (): HTMLElement[] => {
      if (dialog === null) return [];
      return Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      );
    };

    const handleTab = (event: globalThis.KeyboardEvent): void => {
      if (event.key !== 'Tab') return;
      const items = focusable();
      const first = items[0];
      const last = items[items.length - 1];
      if (first === undefined || last === undefined) {
        event.preventDefault();
        return;
      }
      const active = document.activeElement;
      if (event.shiftKey && (active === first || active === dialog)) {
        event.preventDefault();
        last.focus();
        return;
      }
      if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', handleTab);
    return () => {
      window.removeEventListener('keydown', handleTab);
      if (previous !== null && previous.isConnected) previous.focus();
    };
  }, [isOpen]);

  const selectTab = (next: SettingsTab): void => {
    setTab(next);
    setConfirmClear(false);
    const target = next === 'model' ? modelTabRef : interfaceTabRef;
    target.current?.focus();
  };

  const handleTabKeys = (event: ReactKeyboardEvent<HTMLButtonElement>): void => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    selectTab(tab === 'model' ? 'interface' : 'model');
  };

  const confirmClearHistory = (): void => {
    onClearHistory?.();
    requestClose();
  };

  // A custom provider id is kept selectable instead of rendering a blank value.
  const modelOptions: readonly string[] = CHAT_MODELS.some((model) => model === settings.model)
    ? CHAT_MODELS
    : [settings.model, ...CHAT_MODELS];

  return (
    <AnimatePresence>
      {isOpen ? (
        <motion.div
          role="presentation"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={requestClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
        >
          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-label="Chat Settings"
            tabIndex={-1}
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ type: 'spring', stiffness: 340, damping: 30 }}
            onClick={(event) => event.stopPropagation()}
            className="flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-white/10 bg-neutral-900 shadow-2xl shadow-black/60"
          >
            <header className="flex shrink-0 items-center gap-3 border-b border-white/10 px-5 py-3">
              <span className="flex size-8 items-center justify-center rounded-lg border border-indigo-400/25 bg-indigo-500/10 text-indigo-300">
                <Settings2 className="size-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-neutral-100">Chat Settings</h2>
                <p className="text-[11px] text-neutral-500">Preferences for this browser only</p>
              </div>
              <button
                type="button"
                aria-label="Close settings"
                title="Close settings"
                onClick={requestClose}
                className="ml-auto flex size-8 items-center justify-center rounded-lg text-neutral-400 transition-colors hover:bg-white/5 hover:text-neutral-100 focus-visible:outline-2 focus-visible:outline-indigo-400"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </header>

            <div role="tablist" aria-label="Settings sections" className="flex shrink-0 gap-1 px-5 pt-2">
              <button
                ref={modelTabRef}
                id="cf-tab-model"
                type="button"
                role="tab"
                aria-selected={tab === 'model'}
                aria-controls="cf-panel-model"
                tabIndex={tab === 'model' ? 0 : -1}
                onClick={() => selectTab('model')}
                onKeyDown={handleTabKeys}
                className={
                  tab === 'model'
                    ? `${TAB_BUTTON} border-indigo-400 text-indigo-200`
                    : `${TAB_BUTTON} border-transparent text-neutral-500 hover:text-neutral-200`
                }
              >
                <SlidersHorizontal className="size-3.5" aria-hidden="true" />
                Model &amp; Instructions
              </button>
              <button
                ref={interfaceTabRef}
                id="cf-tab-interface"
                type="button"
                role="tab"
                aria-selected={tab === 'interface'}
                aria-controls="cf-panel-interface"
                tabIndex={tab === 'interface' ? 0 : -1}
                onClick={() => selectTab('interface')}
                onKeyDown={handleTabKeys}
                className={
                  tab === 'interface'
                    ? `${TAB_BUTTON} border-indigo-400 text-indigo-200`
                    : `${TAB_BUTTON} border-transparent text-neutral-500 hover:text-neutral-200`
                }
              >
                <Database className="size-3.5" aria-hidden="true" />
                Interface &amp; Data
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
              {tab === 'model' ? (
                <div role="tabpanel" id="cf-panel-model" aria-labelledby="cf-tab-model" className="space-y-6">
                  <div>
                    <label htmlFor="cf-model" className={FIELD_LABEL}>Model</label>
                    <select
                      id="cf-model"
                      className={FIELD_CONTROL}
                      value={settings.model}
                      onChange={(event) => onChange({ model: event.target.value })}
                    >
                      {modelOptions.map((model) => (
                        <option key={model} value={model}>{model}</option>
                      ))}
                    </select>
                    <p className="mt-1.5 text-[11px] text-neutral-500">
                      Passed to your provider adapter; the local playground uses it as a label.
                    </p>
                  </div>

                  <div>
                    <div className="flex items-center justify-between">
                      <label htmlFor="cf-temperature" className={FIELD_LABEL}>Temperature</label>
                      <span className="font-mono text-xs text-indigo-300">
                        {settings.temperature.toFixed(1)}
                      </span>
                    </div>
                    <input
                      id="cf-temperature"
                      type="range"
                      min={0}
                      max={1}
                      step={0.1}
                      value={settings.temperature}
                      onChange={(event) => onChange({ temperature: Number(event.target.value) })}
                      className="mt-2 w-full accent-indigo-400 focus-visible:outline-2 focus-visible:outline-indigo-400"
                    />
                    <div className="flex justify-between font-mono text-[10px] text-neutral-600">
                      <span>0.0 · precise</span>
                      <span>1.0 · creative</span>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="cf-system-prompt" className={FIELD_LABEL}>System prompt</label>
                    <textarea
                      id="cf-system-prompt"
                      rows={5}
                      className={`${FIELD_CONTROL} resize-y leading-6`}
                      value={settings.systemPrompt}
                      onChange={(event) => onChange({ systemPrompt: event.target.value })}
                    />
                  </div>
                </div>
              ) : (
                <div
                  role="tabpanel"
                  id="cf-panel-interface"
                  aria-labelledby="cf-tab-interface"
                  className="space-y-5"
                >
                  <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-white/10 bg-white/[0.02] p-3">
                    <input
                      type="checkbox"
                      checked={settings.autoOpenArtifacts}
                      onChange={(event) => onChange({ autoOpenArtifacts: event.target.checked })}
                      className="mt-0.5 size-4 shrink-0 accent-indigo-400"
                    />
                    <span>
                      <span className="block text-xs font-medium text-neutral-200">
                        Auto-open artifacts on generation
                      </span>
                      <span className="mt-0.5 block text-[11px] text-neutral-500">
                        Slide the canvas in as soon as a new artifact is attached.
                      </span>
                    </span>
                  </label>

                  <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-white/10 bg-white/[0.02] p-3">
                    <input
                      type="checkbox"
                      checked={settings.showTokenMetrics}
                      onChange={(event) => onChange({ showTokenMetrics: event.target.checked })}
                      className="mt-0.5 size-4 shrink-0 accent-indigo-400"
                    />
                    <span>
                      <span className="block text-xs font-medium text-neutral-200">
                        Show token speed (tok/s)
                      </span>
                      <span className="mt-0.5 block text-[11px] text-neutral-500">
                        Display measured throughput under assistant replies.
                      </span>
                    </span>
                  </label>

                  <div className="rounded-xl border border-rose-500/20 bg-rose-500/5 p-3">
                    <h3 className="text-xs font-medium text-rose-200">Clear local history</h3>
                    <p className="mt-0.5 text-[11px] text-neutral-500">
                      Deletes saved conversations from this browser. Preferences and accent stay.
                    </p>
                    {confirmClear ? (
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          aria-label="Confirm clear history"
                          onClick={confirmClearHistory}
                          className="rounded-lg bg-rose-500 px-3 py-1.5 text-xs font-medium text-[#ffffff] transition-colors hover:bg-rose-400 focus-visible:outline-2 focus-visible:outline-rose-300"
                        >
                          Yes, clear everything
                        </button>
                        <button
                          type="button"
                          aria-label="Cancel clear history"
                          onClick={() => setConfirmClear(false)}
                          className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-neutral-300 transition-colors hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-indigo-400"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        aria-label="Clear local history"
                        onClick={() => setConfirmClear(true)}
                        className="mt-3 rounded-lg border border-rose-400/30 px-3 py-1.5 text-xs font-medium text-rose-200 transition-colors hover:bg-rose-500/10 focus-visible:outline-2 focus-visible:outline-rose-300"
                      >
                        Clear local history
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            <footer className="shrink-0 border-t border-white/10 px-5 py-2.5 text-[11px] text-neutral-600">
              Stored locally in this browser · no account, no network call.
            </footer>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
