<p align="center">
  <img src="docs/media/social-banner.png" alt="ChatFork UI v1.4.0 — zero-lock-in branching chat and live React artifacts" width="100%" />
</p>

<h1 align="center">ChatFork UI</h1>

<p align="center">
  <strong>Zero-lock-in branching chat &amp; live React artifacts for React.</strong><br />
  A shadcn-compatible UI registry you own: copy the source, bring any LLM provider.
</p>

<p align="center">
  <a href="https://opensource.org/license/mit"><img src="https://img.shields.io/badge/license-MIT-818cf8" alt="MIT license" /></a>
  <a href="https://react.dev"><img src="https://img.shields.io/badge/React-19-61dafb" alt="React 19" /></a>
  <a href="https://tailwindcss.com"><img src="https://img.shields.io/badge/Tailwind-v4-38bdf8" alt="Tailwind CSS v4" /></a>
  <a href="https://www.typescriptlang.org"><img src="https://img.shields.io/badge/TypeScript-strict-3178c6" alt="Strict TypeScript" /></a>
</p>

<p align="center">
  <a href="#quick-install"><strong>Get started</strong></a> ·
  <a href="#docs-guides"><strong>Docs guides</strong></a> ·
  <a href="https://github.com/chatfork-ui/chatfork-ui"><strong>GitHub</strong></a>
</p>

<br />

ChatFork models a conversation as a **tree**, not a list, and renders generated TSX/JSX in an **opaque-origin sandbox**. It ships as source files — no SDK, no hosted service, no vendor lock-in.

## See it in action

<p align="center">
  <video src="docs/media/chatfork-demo.mp4" controls muted playsinline width="100%"></video>
</p>

<p align="center">
  <sub>29-second walkthrough: Welcome Grid → live React artifact → Fix with AI → unified Diff → multi-file ZIP → Arena &amp; Tree Map → light/dark and accent themes. <a href="docs/media/chatfork-demo.webm">WebM version</a></sub>
</p>

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/media/hero-playground.png" alt="ChatFork UI playground with branching chat beside a live React pricing component" width="100%" />
      <p align="center"><sub>Live React artifact in the split-screen canvas</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/media/code-diff-view.png" alt="Unified diff tab showing added and removed lines between artifact revisions" width="100%" />
      <p align="center"><sub>Unified diff across artifact revisions</sub></p>
    </td>
  </tr>
  <tr>
    <td valign="top">
      <img src="docs/media/branch-tree-map.png" alt="Interactive conversation tree map with three branches" width="100%" />
      <p align="center"><sub>Interactive Tree Map with live branches</sub></p>
    </td>
    <td valign="top">
      <img src="docs/media/arena-compare.png" alt="Model arena comparing two sibling assistant replies side by side" width="100%" />
      <p align="center"><sub>Model Arena with side-by-side replies</sub></p>
    </td>
  </tr>
</table>

---

## Why ChatFork UI?

<table>
  <tr>
    <td width="33%" valign="top"><strong>🌳 Tree branching</strong><br />Editing a message creates a sibling. Branch pills and an interactive Tree Map move between timelines; the whole tree fits in one shareable URL.</td>
    <td width="33%" valign="top"><strong>⚡ Live JSX sandbox</strong><br />Babel + React 19 + Tailwind compile in-browser. Runtime errors surface a one-click <em>Fix with AI</em> prompt — no build step.</td>
    <td width="33%" valign="top"><strong>🧩 Multi-file ZIP projects</strong><br />One artifact can hold <code>App.tsx</code>, <code>useCounter.ts</code> and <code>styles.css</code>; switch files, diff each one, download a real ZIP.</td>
  </tr>
  <tr>
    <td valign="top"><strong>🔀 Unified Diff</strong><br />Revisions snapshot <code>previousContent</code> / <code>previousFiles</code>; a GitHub-style tab shows +added / −removed with a pure LCS engine.</td>
    <td valign="top"><strong>🏆 Model Arena</strong><br />Sibling replies get a side-by-side compare with model and tok/s metadata. Pick a winner to switch the active branch.</td>
    <td valign="top"><strong>🎨 Light, dark &amp; accents</strong><br />Persistent Sun/Moon toggle, five live accent presets, and an accessible Settings dialog for model, prompt, interface and data.</td>
  </tr>
  <tr>
    <td valign="top"><strong>🗄️ DB adapters</strong><br />A Better-Auth-style <code>ChatStorageAdapter</code> contract with localStorage, REST and in-memory implementations; PostgreSQL schema included.</td>
    <td valign="top"><strong>🔒 Safe by construction</strong><br />HTML/SVG in an opaque-origin iframe with CSP; Markdown parsed into React nodes; attachment URLs allow-listed; share payloads hardened.</td>
    <td valign="top"><strong>🤖 Agent-ready</strong><br /><code>/llms.txt</code> and <code>/SKILL.md</code> teach Cursor, Claude Code, Windsurf and OpenCode how to install and wire the registry.</td>
  </tr>
</table>

### How it compares

| Capability | ChatFork UI | Vercel AI Elements | assistant-ui |
| --- | --- | --- | --- |
| Distribution | shadcn registry — source you own | shadcn-style registry via `npx ai-elements` | CLI/source primitives you own |
| State model | Headless `useChatTree`: normalized **tree**, immutable transitions | AI SDK `useChat` message list | Runtime + primitives with thread/branch navigation |
| Live React artifacts | Built-in in-browser Babel/React/Tailwind sandbox + self-heal | Bring your own renderer | Generative UI via tool-call UIs; no built-in JSX sandbox |
| Unified diff &amp; versions | Built-in per-file Diff tab with LCS engine | Not included | Not included |
| Multi-file ZIP projects | First-class `files[]` bundles, per-file history, dependency-free ZIP | Not included | Bring your own export |
| Model Arena | Built-in sibling compare + **Pick Winner** | Not included | Not included |
| Conversation Tree Map | Built-in node graph with jump-to-branch and JSON export | Not included | Branch picker, not a graph |
| Persistence | Pluggable adapters + SQL schema + share links | App-managed via AI SDK persistence | Runtime adapters / Assistant Cloud |
| Styling | Tailwind v4, light/dark, live accents, Settings UI | Unstyled shadcn primitives | Unstyled headless primitives |
| Best fit | Artifact-first playgrounds with zero backend and zero lock-in | AI SDK-native chat surfaces | Runtime-agnostic agent chat with rich tool UIs |

---

## Quick install

One command, no account required:

```bash
npx shadcn@latest add https://chatfork-ui.github.io/chatfork-ui/r/chatfork-ui.json
```

The `registry:block` installs `src/types/chat.ts`, `src/hooks/*`, `src/lib/*` and `src/components/chat/*`, adds `framer-motion`, `lucide-react`, `clsx` and `tailwind-merge`, and preserves relative folder layout. To serve your own copy, regenerate the registry after edits:

```bash
npm run build:registry
```

### Quick start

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
      getNode={(id) => tree.state.nodes[id]}
      onPickWinner={tree.setActiveLeaf}
    />
  );
}
```

Everything is prop-driven; the engine holds no transport knowledge. Exported pieces include `MessageBubble`, `ArtifactPanel`, `ArtifactSandbox`, `BranchSwitcher`, `PromptInput`, `CodeViewer`, `ArenaCompare` and `BranchTreeModal`.

Connect a provider with the zero-dependency SSE adapter (OpenAI, Gemini, Vercel AI SDK shapes, plain text or Ollama NDJSON through a blueprint):

```ts
await streamToChatTree({ url: '/api/chat', prompt, tree, signal: abort.signal });
```

Persist anywhere with an adapter:

```tsx
import { createRestApiAdapter, useChatTree } from '@/components/chat';

const tree = useChatTree({
  conversationId: 'conv_123',
  storageAdapter: createRestApiAdapter({ baseUrl: '/api/conversations', debounceMs: 600 }),
});
// tree.isSyncing · tree.syncError
```

---

## Docs guides

| Guide | What you'll find |
| --- | --- |
| [`docs/README.md`](docs/README.md) | Curated index of every guide, blueprint and media asset in `docs/`. |
| [`docs/database-schema.sql`](docs/database-schema.sql) | PostgreSQL / Supabase tables for conversations, nodes and artifacts, with indexes, RLS policies and a Next.js route blueprint. |
| [`docs/server-blueprints/`](docs/server-blueprints/) | Copy-paste Next.js App Router chat routes: OpenAI-compatible, Google Gemini and local Ollama. |
| [`public/llms.txt`](public/llms.txt) | Compact project overview for coding agents. |
| [`public/SKILL.md`](public/SKILL.md) | Step-by-step agent skill with wiring rules and verification steps. |

### Artifact protocol

Ask your model to wrap generated content in an `<artifact>` tag. The parser streams the body into the canvas and strips the markup from the visible reply:

```xml
<artifact type="code" title="PricingCard.tsx" language="tsx">
  export default function PricingCard() { return <button>Upgrade</button> }
</artifact>
```

`type` accepts `code | html | markdown | svg`. For live preview, use `type="code"` with `language="tsx"` or `"jsx"`.

### Project structure

| Layer | Files |
| --- | --- |
| Types | `src/types/chat.ts` |
| Engine | `src/hooks/use-chat-tree.ts` |
| Adapters | `src/lib/adapters/sse-adapter.ts`, `src/hooks/use-simulated-chat.ts` |
| Storage | `src/lib/adapters/storage-adapter.ts`, `docs/database-schema.sql` |
| Canvas | `artifact-sandbox.tsx`, `artifact-panel.tsx`, `code-viewer.tsx`, `diff-viewer.tsx`, `zip.ts` |
| Chat UI | `prompt-input.tsx`, `message-bubble.tsx`, `arena-compare.tsx`, `branch-tree-modal.tsx`, `settings-modal.tsx` |
| Theming | `src/lib/accent-presets.ts`, `src/hooks/use-color-mode.ts`, `theme-customizer.tsx` |

> **Security note:** the iframe grants `allow-scripts` but never `allow-same-origin`. Adding both lets generated code reach the host origin — don't. Share links reject prototype-polluting keys and payloads over 2 MB; the composer caps attachments at 8 files / 10 MB each.

---

## Development

```bash
npm install
npm run dev            # interactive playground, no API keys needed
npm run build:registry # sync sources into public/r/chatfork-ui.json
npm run typecheck
npm run lint
npm run build
npm test
```

MIT licensed. Built for React 19, TypeScript strict and Tailwind CSS v4.

<p align="center">
  <sub>Zero lock-in. Copy the source, bring your model, own the conversation tree.</sub>
</p>
