import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { formatReasoningDuration } from '../../lib/reasoning-utils';
import { ReasoningBlock } from './reasoning-block';

// Vitest runs with globals: false, so RTL auto-cleanup must be registered explicitly.
afterEach(cleanup);

describe('formatReasoningDuration', () => {
  it('formats milliseconds into the familiar label', () => {
    expect(formatReasoningDuration(1800)).toBe('Thought for 1.8s');
    expect(formatReasoningDuration(250)).toBe('Thought for 0.3s');
    expect(formatReasoningDuration(undefined)).toBe('Reasoning');
    expect(formatReasoningDuration(-1)).toBe('Reasoning');
  });
});

describe('ReasoningBlock', () => {
  it('opens automatically while streaming reasoning', () => {
    render(<ReasoningBlock reasoning="First, inspect the tree shape." durationMs={1800} isStreaming />);

    expect(screen.getByText('Thought for 1.8s')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Thought for 1.8s/ }).getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('region', { name: 'Assistant reasoning' }).textContent).toContain(
      'First, inspect the tree shape.',
    );
  });

  it('collapses when the answer completes and can be reopened by the user', () => {
    const { rerender } = render(
      <ReasoningBlock reasoning="Trace" durationMs={1200} isStreaming />,
    );

    rerender(<ReasoningBlock reasoning="Trace" durationMs={1200} isStreaming={false} />);

    const toggle = screen.getByRole('button', { name: /Thought for 1.2s/ });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
  });

  it('starts collapsed for a completed response without a duration', () => {
    render(<ReasoningBlock reasoning="Trace" />);

    expect(screen.getByText('Reasoning')).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Assistant reasoning' })).toBeNull();
  });
});
