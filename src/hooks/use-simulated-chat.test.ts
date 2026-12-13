import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Attachment } from '../types/chat';
import { useSimulatedChat, type SimulatedChat } from './use-simulated-chat';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  localStorage.clear();
});

const media: readonly Attachment[] = [
  { id: 'a1', name: 'clip.mp4', type: 'video', url: 'blob:http://localhost/clip' },
  { id: 'a2', name: 'brief.md', type: 'file', url: '' },
];

function streamToCompletion(send: (chat: SimulatedChat) => void) {
  vi.useFakeTimers();
  const hook = renderHook(() => useSimulatedChat());
  act(() => {
    send(hook.result.current);
  });
  act(() => {
    vi.advanceTimersByTime(30_000);
  });
  return hook;
}

describe('useSimulatedChat attachment replies', () => {
  it('accepts an attachment-only send and names the files and their types', () => {
    const { result } = streamToCompletion((chat) => chat.sendMessage('', media));

    const nodes = Object.values(result.current.state.nodes);
    const user = nodes.find((node) => node.role === 'user');
    const reply = nodes.find((node) => node.role === 'assistant');

    expect(user?.attachments).toEqual([...media]);
    expect(reply?.content).toContain('clip.mp4');
    expect(reply?.content).toContain('brief.md');
    expect(reply?.content).toContain('video');
    expect(reply?.content).toContain('document');
    expect(reply?.metadata.status).toBe('completed');
    expect(result.current.isStreaming).toBe(false);
  });

  it('includes the user note when files are sent with text', () => {
    const { result } = streamToCompletion((chat) => chat.sendMessage('Summarise these', media));

    const reply = Object.values(result.current.state.nodes).find(
      (node) => node.role === 'assistant',
    );
    expect(reply?.content).toContain('Summarise these');
    expect(reply?.content).toContain('clip.mp4');
  });

  it('acknowledges a custom system prompt in streamed replies', () => {
    vi.useFakeTimers();
    const { result } = renderHook(() =>
      useSimulatedChat(undefined, { systemPrompt: 'Always answer in haikus.' }),
    );

    act(() => {
      result.current.sendMessage('Hello');
    });
    act(() => {
      vi.advanceTimersByTime(30_000);
    });

    const reply = Object.values(result.current.state.nodes).find(
      (node) => node.role === 'assistant',
    );
    expect(reply?.content).toContain('Always answer in haikus.');
    expect(reply?.metadata.status).toBe('completed');
  });

  it('leaves the default system prompt unacknowledged', () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useSimulatedChat());

    act(() => {
      result.current.sendMessage('Hello');
    });
    act(() => {
      vi.advanceTimersByTime(30_000);
    });

    const reply = Object.values(result.current.state.nodes).find(
      (node) => node.role === 'assistant',
    );
    expect(reply?.content).not.toContain('Following your custom instructions');
  });

  it('honours the configured model and autoOpenArtifacts=false', () => {
    vi.useFakeTimers();
    const { result } = renderHook(() =>
      useSimulatedChat(undefined, {
        autoOpenArtifacts: false,
        model: 'claude-3-7-sonnet',
      }),
    );

    act(() => {
      result.current.sendMessage('/artifact-html');
    });
    act(() => {
      vi.advanceTimersByTime(30_000);
    });

    const reply = Object.values(result.current.state.nodes).find(
      (node) => node.role === 'assistant',
    );
    expect(reply?.artifact).toBeDefined();
    expect(reply?.metadata.model).toBe('claude-3-7-sonnet');
    expect(result.current.activeArtifact).toBeNull();
  });
});
