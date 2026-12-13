import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_CHAT_SETTINGS } from '../../lib/chat-settings';
import { SettingsModal } from './settings-modal';

// Vitest runs with globals: false, so RTL auto-cleanup must be registered explicitly.
afterEach(cleanup);

type ModalProps = Parameters<typeof SettingsModal>[0];

function renderModal(overrides: Partial<ModalProps> = {}) {
  const onChange = vi.fn();
  const onClose = vi.fn();
  const onClearHistory = vi.fn();
  const result = render(
    <SettingsModal
      isOpen
      onClose={onClose}
      settings={{ ...DEFAULT_CHAT_SETTINGS }}
      onChange={onChange}
      onClearHistory={onClearHistory}
      {...overrides}
    />,
  );
  return { ...result, onChange, onClose, onClearHistory };
}

describe('SettingsModal', () => {
  it('renders nothing while closed', () => {
    renderModal({ isOpen: false });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('opens on the Model & Instructions tab with the current values', () => {
    renderModal();

    const dialog = screen.getByRole('dialog', { name: 'Chat Settings' });
    expect(dialog).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Model & Instructions' }).getAttribute('aria-selected')).toBe('true');

    const model = screen.getByLabelText('Model');
    expect(model instanceof HTMLSelectElement && model.value).toBe('gpt-4o');
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'gpt-4o',
      'gemini-2.5-pro',
      'claude-3-7-sonnet',
      'ollama/llama3.2',
    ]);

    const temperature = screen.getByLabelText('Temperature');
    expect(temperature instanceof HTMLInputElement && temperature.value).toBe('0.7');
    const prompt = screen.getByLabelText('System prompt');
    expect(prompt instanceof HTMLTextAreaElement && prompt.value).toBe(
      DEFAULT_CHAT_SETTINGS.systemPrompt,
    );
  });

  it('reports model, temperature and system prompt changes', () => {
    const { onChange } = renderModal();

    fireEvent.change(screen.getByLabelText('Model'), { target: { value: 'gemini-2.5-pro' } });
    fireEvent.change(screen.getByLabelText('Temperature'), { target: { value: '0.2' } });
    fireEvent.change(screen.getByLabelText('System prompt'), { target: { value: 'Be terse.' } });

    expect(onChange).toHaveBeenNthCalledWith(1, { model: 'gemini-2.5-pro' });
    expect(onChange).toHaveBeenNthCalledWith(2, { temperature: 0.2 });
    expect(onChange).toHaveBeenNthCalledWith(3, { systemPrompt: 'Be terse.' });
  });

  it('toggles interface settings from the second tab', () => {
    const { onChange } = renderModal();

    fireEvent.click(screen.getByRole('tab', { name: 'Interface & Data' }));
    expect(screen.getByRole('tabpanel', { name: 'Interface & Data' })).toBeTruthy();

    fireEvent.click(screen.getByRole('checkbox', { name: /Auto-open artifacts on generation/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: /Show token speed/ }));

    expect(onChange).toHaveBeenNthCalledWith(1, { autoOpenArtifacts: false });
    expect(onChange).toHaveBeenNthCalledWith(2, { showTokenMetrics: false });
  });

  it('closes from the close button and the Escape key', () => {
    const { onClose } = renderModal();

    fireEvent.click(screen.getByRole('button', { name: 'Close settings' }));
    fireEvent.keyDown(window, { key: 'Escape' });

    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('traps Tab focus and restores it to the trigger on close', () => {
    const trigger = document.createElement('button');
    document.body.appendChild(trigger);
    trigger.focus();

    const props: ModalProps = {
      isOpen: true,
      onClose: vi.fn(),
      settings: { ...DEFAULT_CHAT_SETTINGS },
      onChange: vi.fn(),
    };
    const { rerender } = render(<SettingsModal {...props} />);

    const dialog = screen.getByRole('dialog', { name: 'Chat Settings' });
    expect(document.activeElement).toBe(dialog);

    fireEvent.keyDown(window, { key: 'Tab', shiftKey: true });
    expect(dialog.contains(document.activeElement)).toBe(true);

    const focusable = Array.from(
      dialog.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])',
      ),
    );
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    expect(first).toBeDefined();
    expect(last).toBeDefined();
    last?.focus();
    fireEvent.keyDown(window, { key: 'Tab' });
    expect(document.activeElement).toBe(first ?? null);

    rerender(<SettingsModal {...props} isOpen={false} />);
    expect(document.activeElement).toBe(trigger);
    trigger.remove();
  });

  it('requires confirmation before clearing local history', () => {
    const { onClearHistory, onClose } = renderModal();
    fireEvent.click(screen.getByRole('tab', { name: 'Interface & Data' }));

    fireEvent.click(screen.getByRole('button', { name: 'Clear local history' }));
    expect(screen.getByRole('button', { name: 'Confirm clear history' })).toBeTruthy();
    expect(onClearHistory).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel clear history' }));
    expect(screen.queryByRole('button', { name: 'Confirm clear history' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Clear local history' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm clear history' }));
    expect(onClearHistory).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
