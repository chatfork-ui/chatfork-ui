import { afterEach, describe, expect, it } from 'vitest';
import {
  CHAT_SETTINGS_KEY,
  DEFAULT_CHAT_SETTINGS,
  clearChatLocalHistory,
  loadChatSettings,
  normalizeChatSettings,
  saveChatSettings,
} from './chat-settings';

afterEach(() => {
  localStorage.clear();
});

describe('chat settings contract', () => {
  it('fills missing and invalid values from the defaults', () => {
    expect(normalizeChatSettings(null)).toEqual(DEFAULT_CHAT_SETTINGS);
    expect(normalizeChatSettings({ model: 12, temperature: 'hot' })).toEqual(DEFAULT_CHAT_SETTINGS);
  });

  it('clamps temperature and rounds to slider steps', () => {
    expect(normalizeChatSettings({ temperature: 9 }).temperature).toBe(1);
    expect(normalizeChatSettings({ temperature: -3 }).temperature).toBe(0);
    expect(normalizeChatSettings({ temperature: 0.46 }).temperature).toBe(0.5);
  });

  it('rejects prototype-polluting payloads before hydration', () => {
    const hostile = JSON.parse('{"__proto__":{"polluted":true},"model":"gpt-4o"}') as unknown;
    expect(normalizeChatSettings(hostile)).toEqual(DEFAULT_CHAT_SETTINGS);
    expect(({} as Record<string, unknown>)['polluted']).toBeUndefined();
  });

  it('round-trips through localStorage with corruption fallbacks', () => {
    saveChatSettings({ ...DEFAULT_CHAT_SETTINGS, model: 'ollama/llama3.2', temperature: 0.2 });
    expect(loadChatSettings().model).toBe('ollama/llama3.2');

    localStorage.setItem(CHAT_SETTINGS_KEY, '{not json');
    expect(loadChatSettings()).toEqual(DEFAULT_CHAT_SETTINGS);

    localStorage.setItem(CHAT_SETTINGS_KEY, JSON.stringify({ model: 'x'.repeat(33_000) }));
    expect(loadChatSettings()).toEqual(DEFAULT_CHAT_SETTINGS);
  });

  it('clears saved conversations but keeps preferences and accent', () => {
    localStorage.setItem('chatfork:demo', 'tree');
    localStorage.setItem('chatforkHistory', 'list');
    localStorage.setItem('chatforkAccent', 'rose');
    saveChatSettings(DEFAULT_CHAT_SETTINGS);

    clearChatLocalHistory();

    expect(localStorage.getItem('chatfork:demo')).toBeNull();
    expect(localStorage.getItem('chatforkHistory')).toBeNull();
    expect(localStorage.getItem('chatforkAccent')).toBe('rose');
    expect(localStorage.getItem(CHAT_SETTINGS_KEY)).not.toBeNull();
  });
});
