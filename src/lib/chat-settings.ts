/**
 * Provider-agnostic chat preferences.
 *
 * The modal owns presentation; this module owns the serializable contract,
 * sensible defaults and defensive localStorage hydration. Model/provider I/O
 * remains the caller's job — these values are hints adapters can consume.
 */

/** Suggested models for the selector; hosts may supply any provider-specific id. */
export const CHAT_MODELS = [
  'gpt-4o',
  'gemini-2.5-pro',
  'claude-3-7-sonnet',
  'ollama/llama3.2',
] as const;

export interface ChatSettings {
  model: string;
  systemPrompt: string;
  /** 0.0 – 1.0, in 0.1 steps. */
  temperature: number;
  autoOpenArtifacts: boolean;
  showTokenMetrics: boolean;
}

export const DEFAULT_CHAT_SETTINGS: ChatSettings = {
  model: 'gpt-4o',
  systemPrompt: 'You are a helpful assistant. Be concise and clear, and say when you are unsure.',
  temperature: 0.7,
  autoOpenArtifacts: true,
  showTokenMetrics: true,
};

export const CHAT_SETTINGS_KEY = 'chatforkSettings';

/** Conversation payloads written by `useChatTree` / the storage adapters. */
const HISTORY_KEY_PREFIXES = ['chatfork:', 'chatfork.history.', 'chatforkHistory'] as const;
const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function hasDangerousKeys(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(hasDangerousKeys);
  if (typeof value !== 'object' || value === null) return false;
  return Object.entries(value).some(
    ([key, nested]) => DANGEROUS_KEYS.has(key) || hasDangerousKeys(nested),
  );
}

function asString(value: unknown, fallback: string, maxLength: number): string {
  return typeof value === 'string' && value.length > 0 && value.length <= maxLength
    ? value
    : fallback;
}

/** Turns any untrusted payload into a complete, safe settings object. */
export function normalizeChatSettings(value: unknown): ChatSettings {
  if (hasDangerousKeys(value)) return { ...DEFAULT_CHAT_SETTINGS };
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return { ...DEFAULT_CHAT_SETTINGS };
  }

  const record = value as Record<string, unknown>;
  const rawTemperature = record['temperature'];
  const clamped =
    typeof rawTemperature === 'number' && Number.isFinite(rawTemperature)
      ? Math.min(1, Math.max(0, rawTemperature))
      : DEFAULT_CHAT_SETTINGS.temperature;

  return {
    model: asString(record['model'], DEFAULT_CHAT_SETTINGS.model, 120),
    systemPrompt: asString(record['systemPrompt'], DEFAULT_CHAT_SETTINGS.systemPrompt, 8000),
    temperature: Math.round(clamped * 10) / 10,
    autoOpenArtifacts:
      typeof record['autoOpenArtifacts'] === 'boolean'
        ? record['autoOpenArtifacts']
        : DEFAULT_CHAT_SETTINGS.autoOpenArtifacts,
    showTokenMetrics:
      typeof record['showTokenMetrics'] === 'boolean'
        ? record['showTokenMetrics']
        : DEFAULT_CHAT_SETTINGS.showTokenMetrics,
  };
}

/** Reads settings from localStorage; corrupt, oversized or denied storage falls back to defaults. */
export function loadChatSettings(): ChatSettings {
  if (typeof window === 'undefined') return { ...DEFAULT_CHAT_SETTINGS };
  try {
    const raw = window.localStorage.getItem(CHAT_SETTINGS_KEY);
    if (raw === null || raw.length > 32_000) return { ...DEFAULT_CHAT_SETTINGS };
    return normalizeChatSettings(JSON.parse(raw) as unknown);
  } catch {
    return { ...DEFAULT_CHAT_SETTINGS };
  }
}

/** Best-effort write; private browsing and quota errors must not break the UI. */
export function saveChatSettings(settings: ChatSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CHAT_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Storage is optional.
  }
}

/** Removes saved conversations only — preferences and accent stay untouched. */
export function clearChatLocalHistory(): void {
  if (typeof window === 'undefined') return;
  try {
    const keys: string[] = [];
    for (let index = 0; index < window.localStorage.length; index += 1) {
      const key = window.localStorage.key(index);
      if (key !== null && HISTORY_KEY_PREFIXES.some((prefix) => key.startsWith(prefix))) {
        keys.push(key);
      }
    }
    for (const key of keys) window.localStorage.removeItem(key);
  } catch {
    // Storage is optional.
  }
}
