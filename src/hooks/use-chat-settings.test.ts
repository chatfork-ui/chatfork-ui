import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  CHAT_SETTINGS_KEY,
  DEFAULT_CHAT_SETTINGS,
  saveChatSettings,
} from '../lib/chat-settings';
import { useChatSettings } from './use-chat-settings';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe('useChatSettings', () => {
  it('starts from defaults and persists normalized patches', () => {
    const { result } = renderHook(() => useChatSettings());

    expect(result.current.settings).toEqual(DEFAULT_CHAT_SETTINGS);
    act(() => {
      result.current.update({ model: 'claude-3-7-sonnet', temperature: 4, showTokenMetrics: false });
    });

    expect(result.current.settings.model).toBe('claude-3-7-sonnet');
    expect(result.current.settings.temperature).toBe(1);
    const saved = JSON.parse(localStorage.getItem(CHAT_SETTINGS_KEY) ?? '{}') as Record<
      string,
      unknown
    >;
    expect(saved['model']).toBe('claude-3-7-sonnet');
    expect(saved['showTokenMetrics']).toBe(false);
  });

  it('hydrates saved preferences on mount', () => {
    saveChatSettings({ ...DEFAULT_CHAT_SETTINGS, autoOpenArtifacts: false });
    const { result } = renderHook(() => useChatSettings());
    expect(result.current.settings.autoOpenArtifacts).toBe(false);
  });

  it('clears conversation history while keeping settings', () => {
    localStorage.setItem('chatfork:demo', 'saved-tree');
    const { result } = renderHook(() => useChatSettings());

    act(() => {
      result.current.clearHistory();
    });

    expect(localStorage.getItem('chatfork:demo')).toBeNull();
    expect(localStorage.getItem(CHAT_SETTINGS_KEY)).not.toBeNull();
  });
});
