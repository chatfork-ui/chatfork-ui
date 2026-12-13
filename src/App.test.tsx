import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from './App';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

/** jsdom has no layout: stub the compact/desktop queries explicitly. */
function stubViewport(compact: boolean): () => void {
  const original = window.matchMedia;
  window.matchMedia = ((query: string) => ({
    matches: query === '(max-width: 767px)' ? compact : false,
    media: query,
    onchange: null,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => true,
  })) as typeof window.matchMedia;
  return () => {
    window.matchMedia = original;
  };
}

describe('App responsive layout', () => {
  it('shows the compact header and opens the More menu on small screens', async () => {
    const restore = stubViewport(true);
    try {
      render(<App />);
      const more = screen.getByRole('button', { name: 'More options' });
      expect(more.getAttribute('aria-expanded')).toBe('false');

      fireEvent.click(more);
      const menu = await screen.findByRole('menu', { name: 'More options' });
      expect(menu).toBeTruthy();
      for (const label of ['Tree Map', 'Settings', 'Share', 'Reset Demo', 'GitHub']) {
        expect(screen.getByRole('menuitem', { name: new RegExp(label) })).toBeTruthy();
      }
      expect(screen.getAllByRole('menuitemradio')).toHaveLength(5);

      fireEvent.keyDown(window, { key: 'Escape' });
      await waitFor(() => {
        expect(screen.queryByRole('menu', { name: 'More options' })).toBeNull();
      });
    } finally {
      restore();
    }
  });

  it('opens and closes the sidebar drawer from the compact header', async () => {
    const restore = stubViewport(true);
    try {
      render(<App />);
      fireEvent.click(screen.getByRole('button', { name: 'Open conversation sidebar' }));

      const backdrop = await screen.findByRole('button', { name: 'Close conversation drawer' });
      fireEvent.click(backdrop);
      await waitFor(() => {
        expect(screen.queryByRole('button', { name: 'Close conversation drawer' })).toBeNull();
      });
    } finally {
      restore();
    }
  });
});

describe('App color mode wiring', () => {
  it('toggles the palette attribute from the top bar', async () => {
    // jsdom reports a light system preference; force dark for a deterministic start.
    const original = window.matchMedia;
    window.matchMedia = ((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
      dispatchEvent: () => true,
    })) as typeof window.matchMedia;

    try {
      render(<App />);
      expect(document.documentElement.getAttribute('data-color-mode')).toBe('dark');

      fireEvent.click(screen.getByRole('button', { name: 'Switch to light mode' }));
      expect(document.documentElement.getAttribute('data-color-mode')).toBe('light');
      expect(localStorage.getItem('chatforkColorMode')).toBe('light');
      expect(await screen.findByRole('button', { name: 'Switch to dark mode' })).toBeTruthy();
    } finally {
      window.matchMedia = original;
      document.documentElement.removeAttribute('data-color-mode');
      document.documentElement.style.removeProperty('color-scheme');
    }
  });
});

describe('App new chat', () => {
  it('opens the starter grid when a new chat is created', () => {
    render(<App />);
    expect(screen.queryByText('What should we build?')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'New chat' }));
    expect(screen.getByText('What should we build?')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Interactive React Component/ })).toBeTruthy();
  });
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
