import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { formatConversationTime } from '../../lib/conversation-utils';
import { ConversationSidebar, type ConversationSummary } from './conversation-sidebar';

// Vitest runs with globals: false, so RTL auto-cleanup must be registered explicitly.
afterEach(cleanup);

const conversations: readonly ConversationSummary[] = [
  { id: 'c1', title: 'Playground tour', preview: 'Show me what ChatFork can do', updatedAt: Date.now() },
  { id: 'c2', title: 'Live React artifacts', preview: 'Compile a pricing card', updatedAt: Date.now() - 3_600_000 },
];

function renderSidebar(overrides: Partial<Parameters<typeof ConversationSidebar>[0]> = {}) {
  const onToggle = vi.fn();
  const onSelect = vi.fn();
  const onNew = vi.fn();
  const onDelete = vi.fn();
  const result = render(
    <ConversationSidebar
      conversations={conversations}
      activeId="c1"
      isOpen
      onToggle={onToggle}
      onSelect={onSelect}
      onNew={onNew}
      onDelete={onDelete}
      {...overrides}
    />,
  );
  return { ...result, onToggle, onSelect, onNew, onDelete };
}

describe('formatConversationTime', () => {
  it('renders compact relative timestamps', () => {
    expect(formatConversationTime(Date.now())).toBe('now');
    expect(formatConversationTime(Date.now() - 5 * 60_000)).toBe('5m');
    expect(formatConversationTime(Date.now() - 2 * 3_600_000)).toBe('2h');
    expect(formatConversationTime(Date.now() - 2 * 86_400_000)).toBe('2d');
    expect(formatConversationTime(undefined)).toBe('');
  });
});

describe('ConversationSidebar', () => {
  it('lists conversations and marks the active one', () => {
    renderSidebar();

    expect(screen.getByRole('navigation', { name: 'Conversations' })).toBeTruthy();
    const active = screen.getByTitle('Playground tour');
    expect(active.getAttribute('aria-current')).toBe('page');
    expect(screen.getByTitle('Live React artifacts').getAttribute('aria-current')).toBeNull();
  });

  it('supports new chat, selection and deletion', () => {
    const { onNew, onSelect, onDelete } = renderSidebar();

    fireEvent.click(screen.getByRole('button', { name: 'New chat' }));
    fireEvent.click(screen.getByTitle('Live React artifacts'));
    fireEvent.click(screen.getByRole('button', { name: 'Delete conversation Live React artifacts' }));

    expect(onNew).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith('c2');
    expect(onDelete).toHaveBeenCalledWith('c2');
  });

  it('collapses to an icon rail and restores on toggle', () => {
    const { onToggle } = renderSidebar();

    fireEvent.click(screen.getByRole('button', { name: 'Collapse conversations' }));
    expect(onToggle).toHaveBeenCalledTimes(1);

    cleanup();
    const { onToggle: reopen } = renderSidebar({ isOpen: false });
    expect(screen.getByRole('button', { name: 'Expand conversations' })).toBeTruthy();
    expect(screen.queryByText('Playground tour')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Expand conversations' }));
    expect(reopen).toHaveBeenCalledTimes(1);
  });

  it('hides delete actions when no handler is supplied', () => {
    renderSidebar({ onDelete: undefined });

    expect(screen.queryByRole('button', { name: /Delete conversation/ })).toBeNull();
  });

  it('filters conversations by title as the user types', () => {
    renderSidebar();

    fireEvent.change(screen.getByRole('searchbox', { name: 'Search conversations' }), {
      target: { value: 'REACT' },
    });

    expect(screen.getByTitle('Live React artifacts')).toBeTruthy();
    expect(screen.queryByTitle('Playground tour')).toBeNull();
  });

  it('filters conversations by preview text and shows a clear empty state', () => {
    const { onSelect } = renderSidebar();

    fireEvent.change(screen.getByRole('searchbox', { name: 'Search conversations' }), {
      target: { value: 'pricing card' },
    });
    expect(screen.getByTitle('Live React artifacts')).toBeTruthy();

    fireEvent.change(screen.getByRole('searchbox', { name: 'Search conversations' }), {
      target: { value: 'no such chat' },
    });
    expect(screen.getByText(/No chats match/)).toBeTruthy();
    expect(screen.queryByTitle('Live React artifacts')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(screen.getByTitle('Playground tour')).toBeTruthy();
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('hides the search field in the collapsed rail', () => {
    renderSidebar({ isOpen: false });

    expect(screen.queryByRole('searchbox', { name: 'Search conversations' })).toBeNull();
  });

  it('closes the mobile drawer on backdrop click, Escape and thread selection', () => {
    const { onToggle, onSelect } = renderSidebar({ isDrawer: true });

    fireEvent.click(screen.getByRole('button', { name: 'Close conversation drawer' }));
    expect(onToggle).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onToggle).toHaveBeenCalledTimes(2);

    fireEvent.click(screen.getByTitle('Live React artifacts'));
    expect(onSelect).toHaveBeenCalledWith('c2');
    expect(onToggle).toHaveBeenCalledTimes(3);
  });

  it('keeps the rail open on thread selection outside drawer mode', () => {
    const { onToggle } = renderSidebar();
    fireEvent.click(screen.getByTitle('Live React artifacts'));
    expect(onToggle).not.toHaveBeenCalled();
  });
});
