import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from './App';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe('App settings wiring', () => {
  it('opens the lazy settings modal and applies token metrics live', async () => {
    render(<App />);
    expect(screen.getByText('24.5 tok/s')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Chat settings' }));
    const dialog = await screen.findByRole('dialog', { name: 'Chat Settings' });
    expect(dialog).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: 'Interface & Data' }));
    const toggle = screen.getByRole('checkbox', { name: /Show token speed/ });
    expect(toggle instanceof HTMLInputElement && toggle.checked).toBe(true);
    fireEvent.click(toggle);
    expect(screen.queryByText('24.5 tok/s')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Close settings' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Chat Settings' })).toBeNull();
    });

    const saved = JSON.parse(localStorage.getItem('chatforkSettings') ?? '{}') as Record<
      string,
      unknown
    >;
    expect(saved['showTokenMetrics']).toBe(false);
  });
});
