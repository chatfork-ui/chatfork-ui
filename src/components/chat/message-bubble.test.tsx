import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ChatNode } from '../../types/chat';
import { MessageBubble } from './message-bubble';

// Vitest runs with globals: false, so RTL auto-cleanup must be registered explicitly.
afterEach(cleanup);

function assistant(content: string): ChatNode {
  return {
    id: 'a1',
    parentId: 'u1',
    childrenIds: [],
    role: 'assistant',
    content,
    createdAt: 2,
    metadata: { status: 'completed' },
  };
}

function renderBubble(node: ChatNode) {
  return render(
    <MessageBubble
      node={node}
      branchInfo={null}
      isActiveArtifact={false}
      onSelectArtifact={vi.fn()}
      onEditAndBranch={vi.fn()}
      onSwitchBranch={vi.fn()}
    />,
  );
}

describe('MessageBubble', () => {
  it('renders fenced code with a copy button and checkmark feedback', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    renderBubble(assistant('Run this:\n\n```bash\nnpm run build\n```\n\nThen ship it.'));

    expect(screen.getByText('bash')).toBeTruthy();
    expect(screen.getByText('npm run build')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Copy code' }));

    await waitFor(() => expect(writeText).toHaveBeenCalledWith('npm run build'));
    expect(await screen.findByRole('button', { name: 'Copied' })).toBeTruthy();
  });

  it('keeps plain assistant prose without a copy button', () => {
    renderBubble(assistant('Just a normal answer.'));

    expect(screen.getByText('Just a normal answer.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Copy code' })).toBeNull();
  });

  it('renders image thumbnails and file pills for attached files', () => {
    const node = assistant('Here is the screenshot.');
    node.attachments = [
      { id: 'att1', name: 'shot.png', type: 'image', url: 'data:image/png;base64,aGVsbG8=' },
      { id: 'att2', name: 'brief.md', type: 'file', url: '', size: 2480 },
    ];

    renderBubble(node);

    const list = screen.getByRole('list', { name: 'Attachments' });
    expect(screen.getByRole('img', { name: 'shot.png' })).toBeTruthy();
    expect(list.textContent).toContain('brief.md');
    expect(list.textContent).toContain('2 KB');
    // An empty/untrusted URL must not leak into an href.
    expect(list.querySelectorAll('a')).toHaveLength(1);
  });

  it('hides the tok/s badge when token metrics are disabled', () => {
    const node = assistant('Measured reply.');
    node.metadata = { status: 'completed', model: 'gpt-4o', tokensPerSecond: 24.5 };
    const props = {
      node,
      branchInfo: null,
      isActiveArtifact: false,
      onSelectArtifact: vi.fn(),
      onEditAndBranch: vi.fn(),
      onSwitchBranch: vi.fn(),
    };

    const { rerender } = render(<MessageBubble {...props} showTokenMetrics />);
    expect(screen.getByText('24.5 tok/s')).toBeTruthy();

    rerender(<MessageBubble {...props} showTokenMetrics={false} />);
    expect(screen.queryByText('24.5 tok/s')).toBeNull();
    expect(screen.getByText('gpt-4o')).toBeTruthy();
  });

  it('renders native video and audio players for allow-listed media URLs', () => {
    const node = assistant('Media attached');
    node.attachments = [
      { id: 'v1', name: 'demo.mp4', type: 'video', url: 'blob:http://localhost/demo' },
      { id: 'a1', name: 'voice.mp3', type: 'audio', url: 'https://example.com/voice.mp3' },
    ];

    const { container } = renderBubble(node);

    const video = container.querySelector('video');
    const audio = container.querySelector('audio');
    expect(video).not.toBeNull();
    expect(video?.getAttribute('src')).toBe('blob:http://localhost/demo');
    expect(video?.hasAttribute('controls')).toBe(true);
    expect(video?.getAttribute('aria-label')).toBe('demo.mp4');
    expect(audio).not.toBeNull();
    expect(audio?.getAttribute('src')).toBe('https://example.com/voice.mp3');
    expect(audio?.hasAttribute('controls')).toBe(true);
    expect(audio?.getAttribute('aria-label')).toBe('voice.mp3');
  });

  it('falls back to a file pill when a media URL is not allow-listed', () => {
    const node = assistant('Media attached');
    node.attachments = [
      { id: 'v2', name: 'unsafe.mp4', type: 'video', url: 'javascript:alert(1)' },
    ];

    const { container } = renderBubble(node);

    expect(container.querySelector('video')).toBeNull();
    expect(screen.getByRole('list', { name: 'Attachments' }).textContent).toContain('unsafe.mp4');
  });

  it('toggles an inline arena for assistant replies with siblings', () => {
    const current = assistant('Answer A');
    const other = { ...assistant('Answer B'), id: 'a2' };
    const onPickWinner = vi.fn();

    render(
      <MessageBubble
        node={current}
        branchInfo={{
          currentIndex: 1,
          totalBranches: 2,
          hasPrev: false,
          hasNext: true,
          siblingIds: ['a1', 'a2'],
        }}
        isActiveArtifact={false}
        onSelectArtifact={vi.fn()}
        onEditAndBranch={vi.fn()}
        onSwitchBranch={vi.fn()}
        getNode={(id) => (id === 'a1' ? current : id === 'a2' ? other : undefined)}
        onPickWinner={onPickWinner}
      />,
    );

    expect(screen.queryByRole('region', { name: 'Model arena comparison' })).toBeNull();
    const toggle = screen.getByRole('button', { name: 'Arena Compare' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('region', { name: 'Model arena comparison' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Pick reply 2' }));
    expect(onPickWinner).toHaveBeenCalledWith('a2');
  });

  it('shows a collapsible reasoning accordion above the answer', () => {
    const node = assistant('Final answer.');
    node.reasoning = 'Consider the tree shape first.';
    node.reasoningDurationMs = 1800;

    renderBubble(node);

    expect(screen.getByText('Thought for 1.8s')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Thought for 1.8s/ }).getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(screen.getByRole('button', { name: /Thought for 1.8s/ }));
    expect(screen.getByRole('region', { name: 'Assistant reasoning' }).textContent).toContain(
      'Consider the tree shape first.',
    );
  });
});
