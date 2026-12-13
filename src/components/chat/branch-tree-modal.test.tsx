import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ChatNode, ChatTreeState } from '../../types/chat';
import { BranchTreeModal } from './branch-tree-modal';

// Vitest runs with globals: false, so RTL auto-cleanup must be registered explicitly.
afterEach(cleanup);

function node(id: string, parentId: string | null, childrenIds: string[], content: string): ChatNode {
  return {
    id,
    parentId,
    childrenIds,
    role: parentId === null ? 'user' : 'assistant',
    content,
    createdAt: 1,
    metadata: { status: 'completed' },
  };
}

const state: ChatTreeState = {
  nodes: {
    u1: node('u1', null, ['a1', 'a2'], 'Show me what ChatFork can do'),
    a1: node('a1', 'u1', [], 'First answer'),
    a2: node('a2', 'u1', [], 'Second answer'),
  },
  rootIds: ['u1'],
  activeLeafId: 'a2',
  activeArtifactId: null,
};

const activeThread = [state.nodes['u1'], state.nodes['a2']].filter((item) => item !== undefined);

describe('BranchTreeModal', () => {
  it('renders nothing when closed', () => {
    const { container } = render(
      <BranchTreeModal
        state={state}
        activeThread={activeThread}
        isOpen={false}
        onClose={vi.fn()}
        onSelectNode={vi.fn()}
      />,
    );
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(container.querySelector('svg')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Export JSON' })).toBeNull();
  });

  it('renders the graph, highlights the active path and jumps on node click', () => {
    const onSelectNode = vi.fn();
    const { container } = render(
      <BranchTreeModal
        state={state}
        activeThread={activeThread}
        isOpen
        onClose={vi.fn()}
        onSelectNode={onSelectNode}
      />,
    );

    const dialog = screen.getByRole('dialog', { name: 'Conversation Tree' });
    expect(dialog.textContent).toContain('3 messages');
    expect(dialog.textContent).toContain('2 branches');
    expect(container.querySelectorAll('[data-tree-edges] path')).toHaveLength(2);

    const active = screen.getByRole('button', { name: 'assistant: Second answer' });
    expect(active.getAttribute('aria-current')).toBe('true');

    const other = screen.getByRole('button', { name: 'assistant: First answer' });
    expect(other.getAttribute('aria-current')).toBeNull();
    fireEvent.click(other);
    expect(onSelectNode).toHaveBeenCalledWith('a1');
  });

  it('downloads the normalized tree from the header export button', () => {
    const createObjectURL = vi.fn().mockReturnValue('blob:chatfork');
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: createObjectURL });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: revokeObjectURL });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);

    render(
      <BranchTreeModal
        state={state}
        activeThread={activeThread}
        isOpen
        onClose={vi.fn()}
        onSelectNode={vi.fn()}
        exportJson={JSON.stringify(state, null, 2)}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Export JSON' }));

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(createObjectURL.mock.calls[0]?.[0]).toBeInstanceOf(Blob);
    expect(click).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:chatfork');
    click.mockRestore();
  });

  it('closes via the close button and the Escape key', () => {
    const onClose = vi.fn();
    render(
      <BranchTreeModal
        state={state}
        activeThread={activeThread}
        isOpen
        onClose={onClose}
        onSelectNode={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Close tree map' }));
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });

  it('traps Tab focus in the dialog and restores it to the trigger on close', () => {
    const trigger = document.createElement('button');
    document.body.appendChild(trigger);
    trigger.focus();

    const props = {
      state,
      activeThread,
      onClose: vi.fn(),
      onSelectNode: vi.fn(),
    };
    const { rerender } = render(<BranchTreeModal {...props} isOpen />);

    const dialog = screen.getByRole('dialog', { name: 'Conversation Tree' });
    expect(document.activeElement).toBe(dialog);

    fireEvent.keyDown(window, { key: 'Tab', shiftKey: true });
    expect(dialog.contains(document.activeElement)).toBe(true);

    const buttons = Array.from(dialog.querySelectorAll('button'));
    const first = buttons[0];
    const last = buttons[buttons.length - 1];
    expect(first).toBeDefined();
    expect(last).toBeDefined();
    last?.focus();
    fireEvent.keyDown(window, { key: 'Tab' });
    expect(document.activeElement).toBe(first ?? null);

    rerender(<BranchTreeModal {...props} isOpen={false} />);
    expect(document.activeElement).toBe(trigger);
    trigger.remove();
  });
});
