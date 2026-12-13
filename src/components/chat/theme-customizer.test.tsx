import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeCustomizer } from './theme-customizer';

// Vitest runs with globals: false, so RTL auto-cleanup must be registered explicitly.
afterEach(cleanup);

let writeText: ReturnType<typeof vi.fn>;

beforeEach(() => {
  writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText },
  });
});

describe('ThemeCustomizer', () => {
  it('opens a popover with all five accent presets', () => {
    render(<ThemeCustomizer value="indigo" onChange={vi.fn()} />);

    expect(screen.queryByRole('listbox')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Theme' }));

    expect(screen.getByRole('listbox', { name: 'Accent presets' })).toBeTruthy();
    expect(screen.getAllByRole('option')).toHaveLength(5);
    expect(screen.getByRole('option', { name: 'Indigo' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('option', { name: 'Monochrome' }).getAttribute('aria-selected')).toBe('false');
  });

  it('reports the selected preset', () => {
    const onChange = vi.fn();
    render(<ThemeCustomizer value="indigo" onChange={onChange} />);

    fireEvent.click(screen.getByRole('button', { name: 'Theme' }));
    fireEvent.click(screen.getByRole('option', { name: 'Emerald' }));

    expect(onChange).toHaveBeenCalledWith('emerald');
  });

  it('copies the matching CSS snippet with instant feedback', async () => {
    render(<ThemeCustomizer value="rose" onChange={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Theme' }));
    fireEvent.click(screen.getByRole('button', { name: 'Copy CSS snippet' }));

    expect(writeText).toHaveBeenCalledTimes(1);
    expect(String(writeText.mock.calls[0]?.[0])).toContain('chatfork-ui accent · Rose');
    expect(await screen.findByRole('button', { name: 'Copied CSS!' })).toBeTruthy();
  });
});
