---
name: chatfork-ui
description: Install and wire ChatFork UI — a shadcn-compatible, provider-agnostic React registry for branching AI conversations and sandboxed live artifacts. Use when adding a chat UI, conversation branching, Claude-style artifact canvas, SSE streaming, or an AI chat workspace to a React 19 + Tailwind v4 project.
version: 0.1.0
license: MIT
---

# ChatFork UI Skill

Add a production-grade branching chat workspace with live artifacts to a React app in three steps. The registry installs **source files you own** — no runtime SDK, no hosted service, no provider lock-in.

## When to use

- The user wants an AI chat interface, conversation branching / edit-to-fork, or a split-screen artifact canvas.
- The user asks to stream from OpenAI, Gemini, Vercel AI SDK or a custom REST/SSE endpoint into a chat UI.
- The project uses React 19, Tailwind CSS v4 and shadcn CLI conventions.
- The user wants conversations and artifacts persisted to Postgres, Supabase, Prisma/Drizzle or a REST API, with a sync indicator.
- The user needs file/image attachments, a collapsible reasoning trace, or a multi-thread conversation sidebar.

## 1. Install

```bash
npx shadcn@latest add https://chatfork-ui.github.io/chatfork-ui/r/chatfork-ui.json
```

This is a `registry:block`: it writes `src/types/chat.ts`, `src/hooks/*`, `src/lib/*`, `src/components/chat/*` and installs `framer-motion`, `lucide-react`, `clsx`, `tailwind-merge`. Relative imports are preserved, so keep the folder layout. If tasks are configured, ensure CSS uses `@import "tailwindcss"` and TS strict mode with `exactOptionalPropertyTypes`.

Verify the install: `npm run typecheck` should pass with zero `any` and no missing-optional-property errors.

## 2. Wire `useChatTree` + `ChatWorkspace`

Everything is prop-driven. The engine holds no transport knowledge.

```tsx
import { ChatWorkspace, useChatTree } from '@/components/chat';

export function Chat() {
  const tree = useChatTree({ persistKey: 'my-chat' }); // optional localStorage hydration

  return (
    <ChatWorkspace
      thread={tree.activeThread}
      activeArtifact={tree.activeArtifact}
      getBranchInfo={tree.getBranchInfo}
      isStreaming={false}
      onSend={(content) => {
        const userId = tree.appendMessage(tree.state.activeLeafId, 'user', content);
        tree.appendMessage(userId, 'assistant', '');
      }}
      onStop={() => undefined}
      onSelectArtifact={tree.setActiveArtifact}
      onCloseArtifact={() => tree.setActiveArtifact(null)}
      onEditAndBranch={tree.editAndBranch}
      onSwitchBranch={tree.switchBranch}
    />
  );
}
```

Rules of the engine:

- `state.nodes` is a normalized `Record<string, ChatNode>`; `childrenIds` is append-ordered; `activeThread` walks `parentId` up from `activeLeafId`.
- `appendMessage` returns the new node id **synchronously** — streaming adapters need it in the same tick.
- `updateMessage(id, { content, artifact, metadata })` shallow-merges metadata, so a streaming patch of `tokensPerSecond` never wipes `model` or `status`.
- `editAndBranch` creates a **sibling** sharing the same `parentId`; never overwrite node content in place when the user edits.
- `updateArtifactWithHistory(nodeId, content, title?)` bumps `v1 → v2` and snapshots `previousContent`, enabling the unified **Diff** tab.
- `exportTreeJson()` returns the pretty-printed normalized `ChatTreeState` for inspection or download.

### Production persistence (optional)

The core imports no database client. Implement `ChatStorageAdapter` (`load`, `save`, optional `delete`) and pass it with a `conversationId`; the hook hydrates asynchronously and mirrors every commit. `persistKey` still works synchronously and can be combined with an adapter.

```tsx
import { createRestApiAdapter, useChatTree } from '@/components/chat';

const storageAdapter = createRestApiAdapter({
  baseUrl: '/api/conversations',
  headers: { Authorization: `Bearer ${token}` },
  debounceMs: 600, // batch streaming commits into one POST
  onError: (error) => console.error('Sync failed', error),
});

const tree = useChatTree({ conversationId: 'conv_123', storageAdapter });
// tree.isSyncing / tree.syncError drive a cloud-sync indicator
```

Other zero-dependency factories: `createLocalStorageAdapter(prefix?)` and `createMemoryAdapter(seed?)` (SSR/tests). The REST adapter targets `GET/POST/DELETE /api/conversations/:id`, treats 404 as a new conversation, rejects malformed state, and exposes `flush(id?)` / `cancel(id?)`. Validate server payloads with the exported `isChatTreeState(value)` guard. For Postgres/Supabase, copy `docs/database-schema.sql` — it defines `conversations`, `chat_nodes`, `artifacts`, `parent_id` indexes, RLS policies and a Next.js route blueprint. Never add a database SDK to the registry files.

Optional extras from the barrel: `BranchTreeModal` (interactive conversation graph with active-path highlight, focus trap and focus restore), `MarkdownView` (typed markdown with copyable fenced code), `ThemeCustomizer` (live accent presets via CSS custom properties), `QuickAction` chips via `quickActions`/`onQuickAction`, and slash commands via `commands`/`onCommand`. `Escape` stops streaming when no dialog, popover or text field owns the key.

Universal chat building blocks: `ChatNode` optionally carries `attachments?: Attachment[]`, `reasoning?: string` and `reasoningDurationMs?: number`. `PromptInput` handles file picker, drag-and-drop and clipboard image paste, then calls `onSend(content, attachments)`; pass `initialAttachments` for restored drafts. `MessageBubble` renders thumbnails/file pills with `safeAttachmentUrl()` allow-listing, and `ReasoningBlock` shows a `"Thought for X.Xs"` accordion that opens while `metadata.status === 'streaming'` and folds on completion. `ChatWorkspace` accepts a `sidebar` slot for `ConversationSidebar` (`ConversationSummary[]`, New Chat, active highlight, delete, collapse). Exported helpers: `attachmentFromFile`, `formatAttachmentSize`, `safeAttachmentUrl`, `formatReasoningDuration`, `formatConversationTime`.

Live React preview: a `code` artifact with `language: "tsx"` / `"jsx"` compiles inside the same opaque-origin iframe (Babel standalone + React 19 import map + Tailwind browser build, shimmer until ready). A 12-second watchdog posts `SANDBOX_RUNTIME_TIMEOUT_MESSAGE` if runtime assets fail or stall. Pass `onFixError={(message) => send('/fix-artifact ' + message)}` to surface a **Fix with AI** banner when the sandbox posts `{ type: 'CHATFORK_SANDBOX_ERROR', message }`. Only trust messages from the panel's own iframe. Shareable links come from `buildShareUrl(state, href)` / `decodeTreeFromHash(hash)` in `src/lib/url-share.ts` (gzip + base64url in the fragment, no backend).

## 3. Connect a real LLM stream

```tsx
import { useRef, useState } from 'react';
import { ChatWorkspace, useChatTree } from '@/components/chat';
import { streamToChatTree } from '@/lib/adapters/sse-adapter';

export function Chat() {
  const tree = useChatTree();
  const [isStreaming, setIsStreaming] = useState(false);
  const controller = useRef<AbortController | null>(null);

  const send = async (prompt: string) => {
    const abort = new AbortController();
    controller.current = abort;
    setIsStreaming(true);
    try {
      await streamToChatTree({
        url: '/api/chat',
        prompt,
        tree,               // a useChatTree result satisfies ChatTreeSink
        signal: abort.signal,
        buildRequest: (text) => ({
          body: JSON.stringify({ model: 'gpt-4o', messages: [{ role: 'user', content: text }], stream: true }),
        }),
      });
    } finally {
      setIsStreaming(false);
    }
  };

  return (
    <ChatWorkspace
      thread={tree.activeThread}
      activeArtifact={tree.activeArtifact}
      getBranchInfo={tree.getBranchInfo}
      isStreaming={isStreaming}
      onSend={(content) => void send(content)}
      onStop={() => controller.current?.abort()}
      onSelectArtifact={tree.setActiveArtifact}
      onCloseArtifact={() => tree.setActiveArtifact(null)}
      onEditAndBranch={tree.editAndBranch}
      onSwitchBranch={tree.switchBranch}
    />
  );
}
```

`streamToChatTree` handles SSE framing, `[DONE]`, `AbortController` cancellation, incremental `<artifact>` extraction across chunk boundaries, streaming metadata and tok/s. Its default `parseEvent` covers OpenAI `choices[0].delta.content`, Gemini `candidates[0].content.parts[0].text`, Vercel AI SDK / `{ text }` and plain-text `data:` frames. Supply `parseEvent` for other JSON shapes or `fetchImpl` for a custom transport.

### Artifact protocol

Instruct the model to wrap generated content in an `<artifact>` tag:

```xml
<artifact type="html" title="Counter.html" language="html">
  <button id="inc">+</button>
  <script>document.getElementById('inc').onclick = () => alert('hi')</script>
</artifact>
```

`type` accepts `code | html | markdown | svg`. `title` and `language` drive the file extension, MIME type and the default Preview/Code tab. The adapter strips the markup from the visible message and streams the body into the canvas with one stable artifact id.

## Multi-file projects

For generated apps, set `files: ArtifactFile[]` on the artifact and mirror `files[0].content` into `content` for backwards compatibility. `ArtifactPanel` adds a file switcher; Code/Diff use the selected file's `previousFiles` entry. Revise one file with `tree.updateArtifactWithHistory(nodeId, source, undefined, 'src/App.tsx')`. `createZip()` in `src/lib/zip.ts` builds the bundle download. `/project` in the playground produces a three-file React mini-app.

## Model arena

To let users compare sibling replies, pass `getNode={(id) => tree.state.nodes[id]}` and `onPickWinner={tree.setActiveLeaf}` to `ChatWorkspace`. `MessageBubble` then shows an **Arena Compare** toggle for assistant nodes with `totalBranches > 1`. `onPickWinner` must use `setActiveLeaf` (not `updateMessage`) so the chosen branch becomes the active thread.

## Server blueprints

Copy one file from `docs/server-blueprints/` to `app/api/chat/route.ts`:

| File | Provider | Required setup |
| --- | --- | --- |
| `nextjs-openai-route.ts` | OpenAI-compatible | `OPENAI_API_KEY` |
| `nextjs-gemini-route.ts` | Gemini streaming | `GEMINI_API_KEY` |
| `ollama-local-route.ts` | Local Ollama | `ollama serve` + `ollama pull llama3.2` |

All three emit plain SSE `data:` frames (one line per delta line) plus `[DONE]`, forward `request.signal`, and instruct the model to emit `<artifact>` tags. Client code stays identical: `streamToChatTree({ url: '/api/chat', prompt, tree, signal })`.

## Guardrails

- **Never** add `allow-same-origin` to the artifact iframe's `sandbox="allow-scripts"` — that combination lets generated code reach the host origin.
- Do not use `dangerouslySetInnerHTML` for markdown; parse into React nodes via `src/lib/markdown.ts`.
- Always pass attachment URLs through `safeAttachmentUrl()`; never put an untrusted URL directly in `src` or `href`.
- Keep provider normalization at the edge (the adapter); components must stay SDK-free and prop-driven.
- Preserve strict TS: `exactOptionalPropertyTypes` means `artifact: undefined` is not assignable to `Artifact`; use `?: T | undefined` for patches.
- Component tests need explicit `afterEach(cleanup)` when Vitest runs with `globals: false`.
- Keep storage adapters provider-agnostic and dependency-free; the hook owns sync state, the adapter owns I/O. An adapter `load()` returning `null` means "new conversation" — never overwrite a user's local edits with an empty snapshot.

## Reference

- `llms.txt` — concise project overview and API surface.
- `src/components/chat/index.ts` — the authoritative public barrel.
- `src/lib/adapters/storage-adapter.ts` — persistence contract and the three factories.
- `docs/database-schema.sql` — Postgres/Supabase schema and REST route blueprint.
- `docs/server-blueprints/` — copy-paste OpenAI, Gemini and Ollama streaming routes.
- `README.md` — features, architecture, development scripts.
