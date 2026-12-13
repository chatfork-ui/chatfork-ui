import { useCallback, useEffect, useState } from 'react';
import {
  clearChatLocalHistory,
  loadChatSettings,
  normalizeChatSettings,
  saveChatSettings,
  type ChatSettings,
} from '../lib/chat-settings';

export interface ChatSettingsController {
  settings: ChatSettings;
  /** Shallow patch; every value is normalized before it reaches the UI. */
  update: (patch: Partial<ChatSettings>) => void;
  /** Drops saved conversations from localStorage while keeping preferences. */
  clearHistory: () => void;
}

/** Owns settings above the keyed playground so Reset Demo never discards them. */
export function useChatSettings(): ChatSettingsController {
  const [settings, setSettings] = useState<ChatSettings>(loadChatSettings);

  useEffect(() => {
    saveChatSettings(settings);
  }, [settings]);

  const update = useCallback((patch: Partial<ChatSettings>): void => {
    setSettings((current) => normalizeChatSettings({ ...current, ...patch }));
  }, []);

  const clearHistory = useCallback((): void => {
    clearChatLocalHistory();
  }, []);

  return { settings, update, clearHistory };
}
