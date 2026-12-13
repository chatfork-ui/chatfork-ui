import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useChatTree } from '../../hooks/use-chat-tree';
import { SLASH_COMMANDS } from '../../lib/demo-responses';
import type { Artifact, ChatNode, ChatTreeState } from '../../types/chat';
import { ChatWorkspace } from './chat-workspace';

// Vitest runs with globals: false, so RTL auto-cleanup must be registered explicitly.
afterEach(cleanup);

const SEED_ARTIFACT: Artifact = {
  id: 'artifact_seed',
  title: 'WelcomeCard.html',
  type: 'html',
  content: '<h1>Welcome</h1>',
  version: 1,
  createdAt: 1,
};

function createSeed(): ChatTreeState {
  const user: ChatNode = {
    id: 'u1',
    parentId: null,
    childrenIds: ['a1'],
    role: 'user',
    content: 'Hello there',
    createdAt: 1,
    metadata: { status: 'completed' },
  };
  const assistant: ChatNode = {
    id: 'a1',
    parentId: 'u1',
    childrenIds: [],
    role: 'assistant',
    content: 'Here is your artifact.',
    artifact: SEED_ARTIFACT,
    createdAt: 2,
    metadata: { status: 'completed', model: 'test-model' },
  };

  return {
    nodes: { [user.id]: user, [assistant.id]: assistant },
    rootIds: [user.id],
    activeLeafId: assistant.id,
    activeArtifactId: null,
  };
}

/** Synchronous adapter: no timers, so branch/edit assertions are deterministic. */
function Harness() {
  const tree = useChatTree(createSeed());

  return (
    <ChatWorkspace
      thread={tree.activeThread}
      activeArtifact={tree.activeArtifact}
      getBranchInfo={tree.getBranchInfo}
      isStreaming={false}
      onSend={(content) => {
        const userId = tree.appendMessage(tree.state.activeLeafId, 'user', content);
        tree.appendMessage(userId, 'assistant', `Echo: ${content}`);
      }}
      onStop={() => undefined}
      onSelectArtifact={tree.setActiveArtifact}
      onCloseArtifact={() => tree.setActiveArtifact(null)}
      onEditAndBranch={tree.editAndBranch}
      onSwitchBranch={tree.switchBranch}
      commands={SLASH_COMMANDS}
    />
  );
}

describe('ChatWorkspace', () => {
  it('sends a message with Enter and appends it to the thread', () => {
    render(<Harness />);

    const input = screen.getByRole('textbox', { name: 'Message input' });
    fireEvent.change(input, { target: { value: 'New question' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(screen.getByText('New question')).toBeTruthy();
    expect(screen.getByText('Echo: New question')).toBeTruthy();
  });

  it('edits inline to create a 2 / 2 branch and switches back to 1 / 2', () => {
    render(<Harness />);

    const [firstEdit] = screen.getAllByRole('button', { name: 'Edit' });
    expect(firstEdit).toBeDefined();
    if (firstEdit === undefined) return;
    fireEvent.click(firstEdit);

    const editor = screen.getByRole('textbox', { name: 'Edit message' });
    fireEvent.change(editor, { target: { value: 'Edited question' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save & Branch' }));

    expect(screen.getByText('Edited question')).toBeTruthy();
    expect(screen.getByText('2 / 2')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Previous branch' }).hasAttribute('disabled')).toBe(false);
    expect(screen.getByRole('button', { name: 'Next branch' }).hasAttribute('disabled')).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Previous branch' }));

    expect(screen.getByText('1 / 2')).toBeTruthy();
    expect(screen.getByText('Hello there')).toBeTruthy();
    expect(screen.getByText('Here is your artifact.')).toBeTruthy();
  });

  it('opens an artifact card in the lazy-loaded side-by-side canvas', async () => {
    const { container } = render(<Harness />);

    fireEvent.click(screen.getByRole('button', { name: /WelcomeCard\.html/ }));

    expect(await screen.findByRole('tab', { name: 'Preview' })).toBeTruthy();
    expect(container.querySelector('aside')).not.toBeNull();
    expect(screen.getByRole('tab', { name: 'Preview' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('button', { name: /WelcomeCard\.html/ }).getAttribute('aria-pressed')).toBe('true');
  });

  it('opens the slash palette and fills the composer when a command is picked', () => {
    render(<Harness />);

    const input = screen.getByRole('textbox', { name: 'Message input' });
    fireEvent.change(input, { target: { value: '/' } });

    expect(screen.getByRole('listbox', { name: 'Slash commands' })).toBeTruthy();
    fireEvent.click(screen.getByRole('option', { name: /artifact-svg/ }));

    const refreshed = screen.getByRole('textbox', { name: 'Message input' });
    expect(refreshed instanceof HTMLTextAreaElement && refreshed.value).toBe('/artifact-svg');
    expect(screen.queryByRole('listbox', { name: 'Slash commands' })).toBeNull();
  });

  it('shows a four-card welcome grid for an empty thread and sends the picked starter', () => {
    const onSend = vi.fn();
    render(
      <ChatWorkspace
        thread={[]}
        activeArtifact={null}
        getBranchInfo={() => null}
        isStreaming={false}
        onSend={onSend}
        onStop={() => undefined}
        onSelectArtifact={vi.fn()}
        onCloseArtifact={vi.fn()}
        onEditAndBranch={vi.fn()}
        onSwitchBranch={vi.fn()}
      />,
    );

    expect(screen.getByText('What should we build?')).toBeTruthy();
    const cards = screen.getAllByRole('button', { name: /Interactive React Component|Multi-File App \+ ZIP|Reasoning Trace Demo|SVG Vector Artwork/ });
    expect(cards).toHaveLength(4);

    fireEvent.click(screen.getByRole('button', { name: /Multi-File App \+ ZIP/ }));
    expect(onSend).toHaveBeenCalledWith('/project', []);
    expect(screen.queryByText('What should we build?')).toBeTruthy();
  });

  it('stops streaming on Escape when no overlay or field owns the key', () => {
    const onStop = vi.fn();
    render(
      <ChatWorkspace
        thread={[]}
        activeArtifact={null}
        getBranchInfo={() => null}
        isStreaming
        onSend={vi.fn()}
        onStop={onStop}
        onSelectArtifact={vi.fn()}
        onCloseArtifact={vi.fn()}
        onEditAndBranch={vi.fn()}
        onSwitchBranch={vi.fn()}
      />,
    );

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onStop).toHaveBeenCalledTimes(1);
  });

  it('does not stop streaming when Escape comes from the composer', () => {
    const onStop = vi.fn();
    render(
      <ChatWorkspace
        thread={[]}
        activeArtifact={null}
        getBranchInfo={() => null}
        isStreaming
        onSend={vi.fn()}
        onStop={onStop}
        onSelectArtifact={vi.fn()}
        onCloseArtifact={vi.fn()}
        onEditAndBranch={vi.fn()}
        onSwitchBranch={vi.fn()}
      />,
    );

    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Message input' }), { key: 'Escape' });
    expect(onStop).not.toHaveBeenCalled();
  });
});
