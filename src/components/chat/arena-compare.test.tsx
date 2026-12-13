import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ChatNode } from '../../types/chat';
import { ArenaCompare } from './arena-compare';

afterEach(cleanup);

function reply(id: string, model: string, tps: number, content: string): ChatNode {
  return {
    id,
    parentId: 'u1',
    childrenIds: [],
    role: 'assistant',
    content,
    createdAt: 1,
    metadata: { status: 'completed', model, tokensPerSecond: tps },
  };
}

const nodes = [
  reply('a1', 'gpt-4o', 24.5, 'First answer with a clear explanation.'),
  reply('a2', 'gemini-2.5-flash', 61.2, 'Second answer with a different approach.'),
];

describe('ArenaCompare', () => {
  it('renders two replies side by side with model and throughput metadata', () => {
    const { container } = render(
      <ArenaCompare nodes={nodes} activeNodeId="a1" onPickWinner={vi.fn()} />,
    );

    const arena = screen.getByRole('region', { name: 'Model arena comparison' });
    expect(arena.textContent).toContain('gpt-4o');
    expect(arena.textContent).toContain('24.5 tok/s');
    expect(arena.textContent).toContain('gemini-2.5-flash');
    expect(arena.textContent).toContain('61.2 tok/s');
    expect(container.querySelectorAll('[class*="sm:grid-cols-2"]')).toHaveLength(1);
  });

  it('marks the current winner disabled and picks the other reply', () => {
    const onPickWinner = vi.fn();
    render(<ArenaCompare nodes={nodes} activeNodeId="a1" onPickWinner={onPickWinner} />);

    const current = screen.getByRole('button', { name: 'Current winner' });
    expect(current.hasAttribute('disabled')).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Pick reply 2' }));
    expect(onPickWinner).toHaveBeenCalledWith('a2');
  });

  it('renders nothing when there are fewer than two assistant replies', () => {
    const single = reply('solo', 'gpt-4o', 12, 'Only reply');
    const { container } = render(
      <ArenaCompare nodes={[single]} activeNodeId="solo" onPickWinner={vi.fn()} />,
    );
    expect(container.querySelector('section')).toBeNull();
  });
});
