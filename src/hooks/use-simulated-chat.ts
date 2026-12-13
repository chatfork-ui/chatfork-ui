import { useCallback, useEffect, useRef, useState } from 'react';
import { createDemoResponse, tokenize } from '../lib/demo-responses';
import type { Attachment, ChatTreeState } from '../types/chat';
import { useChatTree, type UseChatTreeResult } from './use-chat-tree';

export interface SimulatedChat extends UseChatTreeResult {
  isStreaming: boolean;
  sendMessage: (content: string, attachments?: readonly Attachment[]) => void;
  stopGenerating: () => void;
}

export interface SimulatedChatOptions {
  /** False keeps the canvas closed when a reply attaches an artifact. Defaults to true. */
  autoOpenArtifacts?: boolean | undefined;
  /** Model label written to streamed assistant metadata. */
  model?: string | undefined;
  /** Custom instructions; when set, the simulated reply acknowledges them. */
  systemPrompt?: string | undefined;
}

const TOKEN_INTERVAL_MS = 32;
const SIMULATED_MODEL = 'playground-local';
const SIMULATED_TPS = 24.5;

/**
 * Local, key-free stand-in for a real provider adapter.
 *
 * It only speaks the `useChatTree` contract (append + streaming updates), which is
 * exactly what an OpenAI/Gemini/Vercel AI SDK adapter would do at the edge.
 */
export function useSimulatedChat(
  initialState?: ChatTreeState,
  options?: SimulatedChatOptions,
): SimulatedChat {
  const tree = useChatTree(initialState);
  const { appendMessage, updateMessage, setActiveArtifact } = tree;
  const activeLeafId = tree.state.activeLeafId;
  const autoOpenArtifacts = options?.autoOpenArtifacts ?? true;
  const model = options?.model ?? SIMULATED_MODEL;
  const systemPrompt = options?.systemPrompt;

  const [isStreaming, setIsStreaming] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const streamingNodeIdRef = useRef<string | null>(null);
  // Read at stream completion so toggling the setting mid-reply still applies.
  const autoOpenRef = useRef(autoOpenArtifacts);

  useEffect(() => {
    autoOpenRef.current = autoOpenArtifacts;
  }, [autoOpenArtifacts]);

  const clearTimer = useCallback((): void => {
    if (timerRef.current !== null) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearTimer(), [clearTimer]);

  const stopGenerating = useCallback((): void => {
    clearTimer();
    const id = streamingNodeIdRef.current;
    if (id !== null) updateMessage(id, { metadata: { status: 'completed' } });
    streamingNodeIdRef.current = null;
    setIsStreaming(false);
  }, [clearTimer, updateMessage]);

  const sendMessage = useCallback(
    (content: string, attachments: readonly Attachment[] = []): void => {
      const trimmed = content.trim();
      // Attachment-only sends are first-class: the acknowledgement names the files.
      if ((trimmed === '' && attachments.length === 0) || timerRef.current !== null) return;

      const userId = appendMessage(
        activeLeafId,
        'user',
        trimmed,
        undefined,
        attachments.length > 0 ? [...attachments] : undefined,
      );
      const assistantId = appendMessage(userId, 'assistant', '');
      updateMessage(assistantId, { metadata: { status: 'streaming', model } });

      // The playground has no provider, so a custom system prompt is echoed as a
      // short acknowledgement instead of silently doing nothing.
      const custom =
        systemPrompt !== undefined && systemPrompt.trim() !== '' ? systemPrompt.trim() : null;
      const base = createDemoResponse(trimmed, attachments);
      const response =
        custom !== null
          ? {
              ...base,
              text: `${base.text}\n\n*(Following your custom instructions: “${custom.slice(0, 120)}”)*`,
            }
          : base;
      // Reasoning is attached before the first token so the accordion opens while
      // the model "thinks" and folds away the moment status flips to completed.
      if (response.reasoning !== undefined) {
        updateMessage(assistantId, {
          reasoning: response.reasoning,
          ...(response.reasoningDurationMs !== undefined
            ? { reasoningDurationMs: response.reasoningDurationMs }
            : {}),
        });
      }
      const tokens = tokenize(response.text);
      let cursor = 0;
      let accumulated = '';

      streamingNodeIdRef.current = assistantId;
      setIsStreaming(true);

      timerRef.current = setInterval(() => {
        const token = tokens[cursor];
        if (token === undefined) {
          clearTimer();
          updateMessage(assistantId, {
            metadata: { status: 'completed', tokensPerSecond: SIMULATED_TPS },
            ...(response.artifact !== null ? { artifact: response.artifact } : {}),
          });
          // Opening the canvas here closes the "Fix with AI" loop: a repaired
          // artifact replaces the broken preview as soon as it is attached.
          if (response.artifact !== null && autoOpenRef.current) {
            setActiveArtifact(response.artifact.id);
          }
          streamingNodeIdRef.current = null;
          setIsStreaming(false);
          return;
        }

        accumulated += token;
        cursor += 1;
        updateMessage(assistantId, { content: accumulated });
      }, TOKEN_INTERVAL_MS);
    },
    [activeLeafId, appendMessage, clearTimer, model, setActiveArtifact, systemPrompt, updateMessage],
  );

  return { ...tree, isStreaming, sendMessage, stopGenerating };
}
