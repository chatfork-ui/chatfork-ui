# ChatFork UI

**Zero-lock-in branching chat and Claude-style live artifacts for React.**
A shadcn-compatible UI registry you own: copy the source into your app, bring any LLM provider.

[![MIT](https://img.shields.io/badge/license-MIT-818cf8)](https://opensource.org/license/mit)
[![React 19](https://img.shields.io/badge/React-19-61dafb)](https://react.dev)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind-v4-38bdf8)](https://tailwindcss.com)
[![TypeScript strict](https://img.shields.io/badge/TypeScript-strict-3178c6)](https://www.typescriptlang.org)

<br />

ChatFork models a conversation as a **tree**, not a list, and renders generated code/HTML/SVG/Markdown in a **sandboxed artifact canvas**. It ships as source files, not a runtime dependency — there is no SDK, no hosted service and no vendor lock-in.

## See it in action

<p align="center">
  <img src="docs/media/hero-playground.png" alt="ChatFork UI playground with branching chat beside a live React pricing component rendered in the artifact sandbox" width="100%" />
</p>

<video src="docs/media/chatfork-demo.mp4" controls muted playsinline width="100%"></video>

<p align="center">
  <sub>29-second walkthrough: live React preview → runtime error → one-click Fix with AI → unified diff → branch and Tree Map → accent themes. <a href="docs/media/chatfork-demo.webm">WebM version</a></sub>
</p>

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/media/code-diff-view.png" alt="Unified diff tab showing added and removed lines between artifact revisions" width="100%" />
      <p align="center"><sub>Unified diff across artifact revisions</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/media/branch-tree-map.png" alt="Interactive conversation tree map with a newly created branch highlighted" width="100%" />
      <p align="center"><sub>Interactive Tree Map with a new branch</sub></p>
    </td>
  </tr>
</table>

---

## Features

- **Conversation branching** — editing a message creates a sibling instead of overwriting history. Move between timelines with the `< 1 / 2 >` pill.
- **Live artifacts** — Claude-style split-screen canvas with Preview/Code tabs, version badges, copy and download.
- **Copyable inline code** — fenced code blocks in assistant replies get a language header and one-click Copy with checkmark feedback.
- **Rich attachments** — file picker, drag-and-drop and clipboard image paste; images, video, audio and files get removable chips, and messages render image thumbnails, native `<video>`/`<audio>` players or file pills. Attachment-only sends work with an empty draft, and staged `blob:` URLs are revoked when a chip is removed. URLs are allow-listed before reaching `src`/`href`.
- **Collapsible reasoning** — an optional `reasoning` trace renders as a `"Thought for X.Xs"` accordion above the answer, auto-expanded while streaming and folded away on completion.
- **Conversation sidebar** — optional collapsible thread rail with New Chat, active-thread highlight and delete action, so a complete multi-thread app ships out of the box.
- **Live React artifacts** — TSX/JSX code compiles in-browser (Babel + React 19 + Tailwind) inside the opaque-origin iframe; a 12-second watchdog reports missing runtime assets instead of hanging on a shimmer. Python/SQL/JSON stay in the line-numbered code viewer.
- **Runtime error recovery** — `window.onerror`, rejected promises and React render errors post a structured sandbox message; a bottom banner offers **Fix with AI** to send a repair prompt.
- **Shareable links** — the whole conversation tree is gzip-compressed into the URL fragment, so one copied link restores every branch and artifact with zero backend.
- **Secure by construction** — HTML/SVG render in an `<iframe sandbox="allow-scripts">` with an opaque origin; Markdown is parsed into React nodes (no `dangerouslySetInnerHTML`), and unsafe link schemes are downgraded.
- **Provider-agnostic** — the headless `useChatTree` engine speaks plain node data. OpenAI, Gemini, Vercel AI SDK or a custom REST/SSE endpoint all normalize at the edge.
- **Zero-config persistence** — `useChatTree({ persistKey })` hydrates and mirrors the whole tree to `localStorage`, safe under SSR, denied storage and corrupt JSON.
- **Pluggable database adapters** — a Better-Auth-style `ChatStorageAdapter` contract with zero-dependency localStorage, REST and in-memory implementations; `isSyncing` / `syncError` power cloud-sync indicators without adding a database runtime to the core.
- **Multi-file project artifacts** — one artifact can carry `files: ArtifactFile[]` (e.g. `App.tsx`, `useCounter.ts`, `styles.css`); switch files in the canvas, inspect Code/Diff per file, and download the whole bundle as a dependency-free ZIP. `content` stays the primary file, so every single-file consumer keeps working.
- **Artifact version history & diff** — revisions bump `v1 → v2` and keep `previousContent`; a GitHub-style unified **Diff** tab shows `+added / −removed` with a pure LCS engine. Bundles snapshot `previousFiles` per revision.
- **Model arena** — assistant replies with sibling branches get an inline **Arena Compare** toggle: two columns with model and `tok/s`, plus **Pick Winner** to switch the active branch.
- **Conversation Tree Map** — an interactive node graph with active-path highlighting and keyboard focus trapping/restoration; click any node to jump straight to that branch, or download the graph with **Export JSON**.
- **Light & dark mode** — a Sun/Moon toggle with `localStorage` persistence and system-preference fallback. One root attribute remaps the entire neutral ramp; accents stay vivid in both themes, with text shades darkened on light surfaces.
- **Instant conversation search** — filter the thread rail by title or preview text as you type, with a clear button and an empty state.
- **Live accent customizer** — a Palette popover with five presets (Indigo, Emerald, Violet, Rose, Monochrome) applied through CSS custom properties, plus a one-click CSS snippet copy.
- **Chat Settings modal** — an accessible `⚙️` dialog (Escape, focus trap, focus restoration) with Model & Instructions and Interface & Data tabs. Model, system prompt, temperature, auto-open artifacts and `tok/s` visibility persist to `localStorage` and apply live; clearing local history needs an explicit confirmation and keeps your preferences.
- **AI-agent ready** — `/llms.txt` and `/SKILL.md` let Cursor, Claude Code, Windsurf and OpenCode install and wire the registry autonomously.
- **Streaming-first** — token-by-token content updates, a pulsing cursor, `model` / `tok/s` metadata, and Stop generating (button or `Escape` when no dialog/popover is open).
- **Smart auto-scroll** — sticks to the bottom during streaming unless you scroll away; a floating button brings you back.
- **Responsive split layout** — a true side-by-side flex split on desktop (`lg:flex-row`) that compresses the chat column; on small screens the conversation rail becomes an accessible slide-over drawer (backdrop, Escape and selection all close it) and the header collapses to brand, sidebar toggle, Install CLI and a `More` menu. Touch targets stay ≥36 px.
- **New-chat starter grid** — an empty thread opens a Linear-inspired four-card grid (React component, multi-file ZIP, reasoning trace, SVG artwork) wired to real slash commands.
- **Strict TypeScript** — `strict`, `exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`, zero `any`, React 19 Compiler-clean.

---

## Install

One command, no account required:

```bash
npx shadcn@latest add https://chatfork-ui.github.io/chatfork-ui/r/chatfork-ui.json
```

The registry item is a `registry:block` that installs `src/types/chat.ts`, `src/hooks/*`, `src/lib/*` and `src/components/chat/*`, and adds `framer-motion`, `lucide-react`, `clsx` and `tailwind-merge` as dependencies. Files keep their relative imports, so targets preserve the folder layout.

To serve your own copy, point the CLI at your deployment's `/r/chatfork-ui.json` and regenerate it after edits:

```bash
npm run build:registry
```

---

## Quick start

Import from the public barrel — everything is prop-driven, and the engine holds no transport knowledge.

```tsx
import { ChatWorkspace, useChatTree } from '@/components/chat';

export function Chat() {
  const tree = useChatTree();

  return (
    <ChatWorkspace
      thread={tree.activeThread}
      activeArtifact={tree.activeArtifact}
      getBranchInfo={tree.getBranchInfo}
      isStreaming={false}
      onSend={(content) => {
        const userId = tree.appendMessage(tree.state.activeLeafId, 'user', content);
        tree.appendMessage(userId, 'assistant', 'Connect a provider to stream here.');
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

Need only a piece? `MessageBubble`, `ArtifactPanel`, `ArtifactCard`, `ArtifactSandbox`, `BranchSwitcher`, `PromptInput` and `CodeViewer` are exported individually with their prop types.

### The engine

```ts
const id = tree.appendMessage(parentId, 'assistant', '');
tree.updateMessage(id, { content: partial, metadata: { status: 'streaming', tokensPerSecond: 24.5 } });
tree.editAndBranch(userNodeId, 'A different question'); // creates a sibling
tree.switchBranch(nodeId, 'next');                     // walks to the latest descendant
tree.setActiveArtifact(artifactId);                     // opens the canvas
```

`activeThread` walks parent links up from `activeLeafId`; artifacts are indexed in O(1) via `useMemo`. All transitions are immutable.

### Persistence & revisions

```ts
const tree = useChatTree({ persistKey: 'my-chat' }); // hydrates on mount, saves on every commit

tree.updateArtifactWithHistory(nodeId, revisedHtml, 'WelcomeCard.html'); // v1 → v2, snapshots previousContent
tree.setActiveLeaf(nodeId); // jump to a branch (descends to its latest descendant)
```

`updateMessage` also snapshots `previousContent` when an adapter sends an explicit `version` bump; streaming patches keep version 1, so they never inflate the counter. `computeLineDiff(oldText, newText)` is exported from `src/lib/diff.ts` if you want the diff rows yourself.

### Database adapters (production persistence)

The core never imports a database client. Pass any `ChatStorageAdapter` plus a `conversationId` and the hook hydrates from `load()` on mount, then mirrors every commit through `save()`:

```tsx
import { createRestApiAdapter, useChatTree } from '@/components/chat';

const storageAdapter = createRestApiAdapter({
  baseUrl: '/api/conversations',
  headers: { Authorization: `Bearer ${token}` },
  debounceMs: 600, // rapid streaming updates collapse into one POST
  onError: (error) => console.error('Conversation sync failed', error),
});

const tree = useChatTree({ conversationId: 'conv_123', storageAdapter });
// tree.isSyncing -> boolean   tree.syncError -> string | null
```

| Factory | Where to use it |
| --- | --- |
| `createLocalStorageAdapter(prefix?)` | Browser-only persistence with a custom key prefix; SSR/denied storage degrades safely. |
| `createRestApiAdapter({ baseUrl, headers?, debounceMs?, fetchImpl?, onError? })` | Any `GET/POST/DELETE /api/conversations/:id` backend — Next.js App Router, FastAPI, Express or Supabase Edge Functions. |
| `createMemoryAdapter(seed?)` | SSR, tests and ephemeral sessions; `clear()` resets it. |

`persistKey` remains synchronous and fully backwards-compatible; when both are supplied, `persistKey` hydrates first and the adapter hydrates asynchronously. An adapter that returns `null` means "new conversation" — the initial seed is kept. Local edits made before a slow `load()` resolves are never overwritten. The REST adapter treats HTTP 404 as "not found", rejects on malformed state, and exposes `flush()` / `cancel()` for unmount or route changes. `isChatTreeState(value)` is exported so server routes can validate incoming JSON with the same guard.

A copy-pasteable PostgreSQL / Supabase schema (`conversations`, `chat_nodes`, `artifacts`, foreign keys, `parent_id` indexes, RLS policies and a Next.js route blueprint) lives in [`docs/database-schema.sql`](docs/database-schema.sql).

### Inspect the graph

```ts
const json = tree.exportTreeJson(); // pretty-printed ChatTreeState, read synchronously
```

`exportTreeJson()` returns the current normalized `nodes` / `rootIds` / `activeLeafId` / `activeArtifactId` snapshot — useful for debugging adapters, writing fixtures or shipping a conversation to your own backend. The **Tree Map** dialog has an **Export JSON** button that downloads this snapshot as `chatfork-conversation.json`; pass `exportJson={tree.exportTreeJson()}` to `BranchTreeModal` to enable it.

### Accent presets

```tsx
import { ThemeCustomizer, useAccentTheme } from '@/components/chat';

const accent = useAccentTheme(); // applies CSS custom properties to :root
<ThemeCustomizer value={accent.presetId} onChange={accent.setPresetId} />;
```

`useAccentTheme` sets `--cf-accent-100 … 500` and remaps Tailwind's `--color-indigo-*` onto them, so every `indigo-*` accent surface in the registry changes live with no component edits. `buildAccentSnippet(preset)` from `src/lib/accent-presets.ts` produces the matching CSS for your own stylesheet.

### Live React artifacts & error recovery

A `code` artifact whose `language` is `tsx` or `jsx` opens on **Preview** and compiles in the sandbox: Babel standalone transforms the source, an import map pins React 19 and ReactDOM to a single instance, the Tailwind browser build styles the output, and a shimmer covers the canvas until the first frame renders. `export default` (or the first named function export) is mounted. No build step, no server.

```tsx
<ChatWorkspace
  // ...the usual props
  onFixError={(message) => send(`/fix-artifact ${message}`)}
/>
```

`onFixError` is optional and flows through `ChatWorkspace` → `ArtifactPanel` → `ArtifactSandbox`. The sandbox reports `window.onerror`, `unhandledrejection` and React render failures as `{ type: 'CHATFORK_SANDBOX_ERROR', message }`; the host only accepts messages from its own iframe. The playground ships `/artifact-code` (interactive pricing toggle), **Refine component** (new revision + diff) and **Simulate error** → **Fix with AI** so the full loop is demoable offline.

### Attachments, reasoning & conversation history

The domain model carries three optional fields per node: `attachments?: Attachment[]`, `reasoning?: string` and `reasoningDurationMs?: number`. Everything stays plain JSON, so database adapters persist them untouched.

```tsx
import {
  ChatWorkspace,
  ConversationSidebar,
  ReasoningBlock,
  type Attachment,
  type ConversationSummary,
} from '@/components/chat';

<ChatWorkspace
  // ...the usual props
  onSend={(content, attachments: readonly Attachment[]) => send(content, attachments)}
  initialAttachments={[{ id: 'a1', name: 'brief.md', type: 'file', url: '', size: 2480 }]}
  sidebar={
    <ConversationSidebar
      conversations={threads}
      activeId={activeId}
      isOpen={sidebarOpen}
      onToggle={() => setSidebarOpen((open) => !open)}
      onSelect={setActiveId}
      onNew={createThread}
      onDelete={deleteThread}
    />
  }
/>
```

`PromptInput` handles the picker, drop zone and clipboard image paste itself, then passes the resulting `Attachment[]` as the second `onSend` argument; `MessageBubble` renders image thumbnails and file pills, using `safeAttachmentUrl()` to allow-list `http(s)`, `blob:` and image `data:` URLs. `ReasoningBlock` shows `formatReasoningDuration()` in a collapsible accordion — driven by `metadata.status === 'streaming'`, so it opens while the model thinks and folds when the answer completes. Try `/reasoning` in the playground.

### Multi-file projects & the model arena

A project artifact keeps `content` as its primary file for backwards compatibility and adds `files` for the rest. The panel renders a file switcher above the tabs; Code and Diff are computed against that file's entry in `previousFiles`.

```ts
const artifact: Artifact = {
  id: 'project_counter',
  title: 'CounterProject',
  type: 'code',
  language: 'tsx',
  content: files[0]?.content ?? '', // primary file, mirrored for old renderers
  files,
  version: 1,
  createdAt: Date.now(),
};

tree.updateArtifactWithHistory(nodeId, newAppSource, undefined, 'src/App.tsx');
// v2: previousContent + previousFiles are snapshotted automatically.
```

`createZip()` in `src/lib/zip.ts` is a ~90-line STORE-method writer (CRC-32 included), so the **Download bundle** button produces a real `.zip` with no runtime dependency. Paths are sanitized before archiving to block `../` traversal.

For branch comparison, `ArenaCompare` takes two sibling `ChatNode`s and a `onPickWinner(nodeId)` callback. `MessageBubble` reveals the toggle automatically when `getNode` and `onPickWinner` are supplied through `ChatWorkspace` and the assistant node has more than one sibling.

```tsx
<ChatWorkspace
  // ...the usual props
  getNode={(id) => tree.state.nodes[id]}
  onPickWinner={tree.setActiveLeaf}
/>
```

---

### Shareable links

```ts
import { buildShareUrl, decodeTreeFromHash } from '@/components/chat';

const url = await buildShareUrl(tree.state, window.location.href);
const restored = await decodeTreeFromHash(new URL(url).hash); // ChatTreeState | null
```

`encodeTreeToHash` / `decodeTreeFromHash` gzip the normalized tree with `CompressionStream` and encode it as base64url; older runtimes fall back to plain base64url. The fragment never reaches a server, and malformed hashes decode to `null` instead of throwing. The playground's **Share** button copies the link and hydrates from it on load; **Reset Demo** clears it.

---

## Copy-paste server routes

`docs/server-blueprints/` contains three complete, dependency-free Next.js App Router handlers. Each one streams plain SSE `data:` frames to `streamToChatTree`, forwards cancellation through `request.signal`, and instructs the model to emit `<artifact>` tags.

| Blueprint | Provider | Setup |
| --- | --- | --- |
| `nextjs-openai-route.ts` | OpenAI / any compatible endpoint | `OPENAI_API_KEY`, change `MODEL` / `API_URL` |
| `nextjs-gemini-route.ts` | Google Gemini `streamGenerateContent` | `GEMINI_API_KEY`, change `MODEL` |
| `ollama-local-route.ts` | Ollama, 100% free and local | `ollama serve` + `ollama pull llama3.2` |

Copy one to `app/api/chat/route.ts`, then point the adapter at `/api/chat`:

```ts
await streamToChatTree({ url: '/api/chat', prompt, tree, signal: abort.signal });
```

The routes normalize upstream framing (OpenAI SSE, Gemini SSE, Ollama NDJSON) into the same client protocol, including multi-line deltas and `[DONE]`. No SDK, no server-side dependency, no vendor-specific client code.

---

## Connect a real LLM stream

`streamToChatTree` is a zero-dependency SSE/Fetch adapter. It appends the user + assistant nodes, streams deltas into `updateMessage`, extracts `<artifact>` blocks, and handles cancellation with `AbortController`.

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
        tree, // a useChatTree result satisfies ChatTreeSink
        signal: abort.signal,
        model: 'gpt-4o',
        buildRequest: (text) => ({
          headers: { Authorization: `Bearer ${import.meta.env.VITE_API_KEY}` },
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

Out of the box the default `parseEvent` understands OpenAI `choices[0].delta.content`, Gemini `candidates[0].content.parts[0].text`, Vercel AI SDK / `{ text }` shapes, plain-text `data:` frames and `[DONE]`. Override `parseEvent` for anything else, or `fetchImpl` for a custom transport.

### Artifact protocol

Ask your model to wrap generated content in an `<artifact>` tag. The parser works incrementally across chunk boundaries, strips the markup from the visible message, and streams the body into the canvas with a stable id:

```xml
<artifact type="html" title="Counter.html" language="html">
  <button id="inc">+</button>
  <script>document.getElementById('inc').onclick = () => alert('hi')</script>
</artifact>
```

`type` accepts `code | html | markdown | svg`; `title` and `language` drive the file extension, MIME type and Code/Preview default tab.

---

## Architecture

| Layer | Files | Responsibility |
| --- | --- | --- |
| Types | `src/types/chat.ts` | Serializable, provider-neutral domain model |
| Engine | `src/hooks/use-chat-tree.ts` | Immutable tree transitions, thread reconstruction, artifact index |
| Adapters | `src/lib/adapters/sse-adapter.ts`, `src/hooks/use-simulated-chat.ts` | Normalize a provider into `appendMessage` / `updateMessage` |
| Storage | `src/lib/adapters/storage-adapter.ts`, `docs/database-schema.sql` | Provider-agnostic tree persistence: memory, localStorage, debounced REST |
| Renderers | `src/components/chat/artifact-sandbox.tsx`, `markdown.ts`, `markdown-view.tsx`, `code-viewer.tsx`, `diff-viewer.tsx` | Safe, dependency-free previews and diffs |
| Chat UI | `prompt-input.tsx`, `message-bubble.tsx`, `reasoning-block.tsx`, `conversation-sidebar.tsx`, `arena-compare.tsx` | Attachments, reasoning accordion, thread rail and model arena |
| Projects | `src/lib/artifact-history.ts`, `zip.ts`, `artifact-panel.tsx` | Multi-file bundles, per-file revisions and ZIP export |
| Tree Map | `src/lib/branch-layout.ts`, `src/components/chat/branch-tree-modal.tsx` | Pure DFS layout + interactive node graph |
| Theming | `src/lib/accent-presets.ts`, `src/hooks/use-accent-theme.ts`, `theme-customizer.tsx` | Accent presets as CSS custom properties |
| Live React | `src/lib/artifact-utils.ts`, `src/components/chat/artifact-sandbox.tsx` | In-browser Babel/React compilation, opaque-origin canvas, structured error reporting |
| Sharing | `src/lib/url-share.ts` | gzip/base64url tree serialization into URL fragments |
| UI | `src/components/chat/*` | Composer, bubbles, branch nav, split-screen canvas |

## AI coding agents

ChatFork ships two discovery files at the site root so coding agents can install and wire the registry without hand-holding:

| File | Purpose |
| --- | --- |
| `/llms.txt` | Concise project overview, install command, engine API, adapter snippet and the `<artifact>` protocol |
| `/SKILL.md` | Step-by-step agent skill with frontmatter, wiring rules, guardrails and verification steps |

Point your agent at either file, or add `https://chatfork-ui.github.io/chatfork-ui/llms.txt` as a documentation source in Cursor, Claude Code, Windsurf or OpenCode. Both describe the same three-step path: `npx shadcn@latest add …` → `useChatTree` + `ChatWorkspace` → `streamToChatTree` with `<artifact>` tags.

**Security note:** the sandboxed iframe grants `allow-scripts` but never `allow-same-origin`. Adding both would let generated code reach the host origin — don't. HTML/SVG previews also inject a `Content-Security-Policy` that blocks external network access; share links reject prototype-polluting keys and payloads over 2 MB; the composer caps attachments at 8 files / 10 MB each.

---

## Development

```bash
npm run dev            # interactive playground, no API keys needed
npm run build:registry # sync sources into public/r/chatfork-ui.json
npm run typecheck
npm run lint
npm run build
npm test
```

The playground simulates token streaming, generates real HTML/SVG/TSX/Markdown artifacts, and supports slash commands (`/artifact-html`, `/artifact-svg`, `/artifact-code`, `/artifact-markdown`, `/project`, `/explain`). Type `/` in the composer, hit **Refine card theme** to create a new artifact version and open the **Diff** tab, run `/project` to inspect and download a three-file app, edit a user message then open **Arena** to compare sibling replies, switch accents with **Theme**, open **Tree Map** to jump between branches or export the graph, and use **Reset Demo** in the top bar to start over.

## License

MIT — copy it, fork it, ship it.
