# ChatFork UI docs

A compact index of the guides, blueprints and media that ship with the repository. Start in the [root README](../README.md) for the product overview, install command and API tour.

## Getting started

1. Install the registry: `npx shadcn@latest add https://chatfork-ui.github.io/chatfork-ui/r/chatfork-ui.json`
2. Mount `ChatWorkspace` with a `useChatTree()` result — see [Quick start](../README.md#quick-start).
3. Connect a provider with `streamToChatTree`, or explore locally with `npm run dev` (no API keys needed).

## Guides

| Guide | Purpose |
| --- | --- |
| [Database schema](database-schema.sql) | PostgreSQL / Supabase DDL for `conversations`, `chat_nodes` and `artifacts`; parent indexes, RLS policies and a Next.js route blueprint for the REST storage adapter. |
| [Server blueprints](server-blueprints/) | Complete, dependency-free Next.js App Router handlers that normalize upstream streams into ChatFork's SSE protocol. |
| [Media assets](media/) | v1.4.0 social banner, walkthrough video (MP4/WebM) and four 2880×1800 screenshots used in the README. |

### Server blueprints

| File | Provider | Configuration |
| --- | --- | --- |
| [`server-blueprints/nextjs-openai-route.ts`](server-blueprints/nextjs-openai-route.ts) | OpenAI or any compatible endpoint | Set `OPENAI_API_KEY`; adjust `MODEL` / `API_URL`. |
| [`server-blueprints/nextjs-gemini-route.ts`](server-blueprints/nextjs-gemini-route.ts) | Google Gemini `streamGenerateContent` | Set `GEMINI_API_KEY`; adjust `MODEL`. |
| [`server-blueprints/ollama-local-route.ts`](server-blueprints/ollama-local-route.ts) | Ollama, fully local | `ollama serve` + `ollama pull llama3.2`. |

Copy one into `app/api/chat/route.ts`, then point the client adapter at `/api/chat`:

```ts
await streamToChatTree({ url: '/api/chat', prompt, tree, signal: abort.signal });
```

All three blueprints forward `request.signal`, stream plain `data:` frames and ask the model to emit `<artifact>` blocks. See the [artifact protocol](../README.md#artifact-protocol) for the tag shape.

### Media assets

| Asset | Dimensions / duration |
| --- | --- |
| [`media/social-banner.png`](media/social-banner.png) | 1280×640 GitHub social preview / X banner |
| [`media/chatfork-demo.mp4`](media/chatfork-demo.mp4) | 29 s, 1440×900 H.264 walkthrough |
| [`media/chatfork-demo.webm`](media/chatfork-demo.webm) | 29 s, 1440×900 VP8 walkthrough |
| [`media/hero-playground.png`](media/hero-playground.png) | 2880×1800 live React canvas |
| [`media/code-diff-view.png`](media/code-diff-view.png) | 2880×1800 unified diff |
| [`media/branch-tree-map.png`](media/branch-tree-map.png) | 2880×1800 conversation Tree Map |
| [`media/arena-compare.png`](media/arena-compare.png) | 2880×1800 Model Arena |

## AI coding agents

Point your agent at [`public/llms.txt`](../public/llms.txt) for a concise overview, or [`public/SKILL.md`](../public/SKILL.md) for the full installation and wiring skill. Both describe the same path: install the registry → mount `ChatWorkspace` with `useChatTree` → stream through `streamToChatTree` with `<artifact>` tags.
