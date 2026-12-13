import type { Artifact, ArtifactFile, Attachment } from '../types/chat';

export interface SlashCommand {
  id: string;
  label: string;
  description: string;
  prompt: string;
}

export interface QuickAction {
  id: string;
  label: string;
  hint?: string | undefined;
}

/** Iterative follow-ups shown above the composer in the playground. */
export const QUICK_ACTIONS: readonly QuickAction[] = [
  {
    id: 'refine-theme',
    label: 'Refine card theme',
    hint: 'Creates a new artifact version with a live diff',
  },
  {
    id: 'refine-component',
    label: 'Refine component',
    hint: 'Revisions the live React artifact so Preview, Code and Diff all update',
  },
  {
    id: 'break-component',
    label: 'Simulate error',
    hint: 'Breaks the React preview so you can try the one-click Fix with AI loop',
  },
];

export interface DemoResponse {
  text: string;
  artifact: Artifact | null;
  /** Optional chain-of-thought trace streamed above the answer. */
  reasoning?: string | undefined;
  reasoningDurationMs?: number | undefined;
}

/** Ready-made file chip so attachment rendering is visible without a real upload. */
export function createSampleAttachment(): Attachment {
  return {
    id: 'attachment_sample_brief',
    name: 'product-brief.md',
    type: 'file',
    url: '',
    size: 2480,
  };
}

export const SLASH_COMMANDS: readonly SlashCommand[] = [
  {
    id: 'html',
    label: '/artifact-html',
    description: 'Generate an interactive HTML widget',
    prompt: '/artifact-html',
  },
  {
    id: 'svg',
    label: '/artifact-svg',
    description: 'Design a vector logo',
    prompt: '/artifact-svg',
  },
  {
    id: 'code',
    label: '/artifact-code',
    description: 'Compile a live React + Tailwind component',
    prompt: '/artifact-code',
  },
  {
    id: 'markdown',
    label: '/artifact-markdown',
    description: 'Write a Markdown guide',
    prompt: '/artifact-markdown',
  },
  {
    id: 'explain',
    label: '/explain',
    description: 'Explain how branching works',
    prompt: '/explain',
  },
  {
    id: 'reasoning',
    label: '/reasoning',
    description: 'Show a collapsible reasoning trace',
    prompt: '/reasoning',
  },
  {
    id: 'project',
    label: '/project',
    description: 'Generate a three-file React mini-app',
    prompt: '/project',
  },
];

const HTML_WIDGET = `
  <div style="max-width:420px;border:1px solid #e4e4e7;border-radius:16px;padding:20px;font-family:system-ui">
    <h2 style="margin:0 0 4px;font-size:18px;letter-spacing:-0.02em">Interactive counter</h2>
    <p style="margin:0 0 18px;color:#71717a;font-size:13px">Scripts run in an opaque-origin sandbox.</p>
    <div style="display:flex;align-items:center;gap:12px">
      <button id="dec" style="width:36px;height:36px;border:1px solid #d4d4d8;border-radius:9px;background:#fff;cursor:pointer">−</button>
      <span id="value" style="font-size:28px;font-weight:600;min-width:48px;text-align:center">0</span>
      <button id="inc" style="width:36px;height:36px;border:1px solid #d4d4d8;border-radius:9px;background:#fff;cursor:pointer">+</button>
    </div>
  </div>
  <script>
    let count = 0;
    const value = document.getElementById('value');
    const render = () => { value.textContent = String(count); };
    document.getElementById('inc').addEventListener('click', () => { count += 1; render(); });
    document.getElementById('dec').addEventListener('click', () => { count -= 1; render(); });
  </script>
`;

const SVG_LOGO = `
<svg viewBox="0 0 240 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="ChatFork logo">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#818cf8"/>
      <stop offset="100%" stop-color="#34d399"/>
    </linearGradient>
  </defs>
  <rect x="20" y="20" width="200" height="200" rx="48" fill="url(#g)"/>
  <path d="M78 72v58a42 42 0 0 0 42 42h42" fill="none" stroke="#fff" stroke-width="16" stroke-linecap="round"/>
  <circle cx="78" cy="66" r="12" fill="#fff"/>
  <circle cx="162" cy="66" r="12" fill="#fff"/>
  <circle cx="162" cy="172" r="12" fill="#fff"/>
</svg>`;

/** Compiled in-browser by Babel; Tailwind classes are picked up by the CDN build. */
const TSX_COMPONENT = `import { useState } from 'react';

export interface PricingCardProps {
  title?: string;
}

export default function PricingCard({ title = 'ChatFork Pro' }: PricingCardProps) {
  const [annual, setAnnual] = useState(true);
  const price = annual ? 9 : 12;

  return (
    <div className="mx-auto max-w-sm rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold tracking-tight text-zinc-900">{title}</h2>
        <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-medium text-indigo-700">Live React</span>
      </div>
      <p className="mt-1 text-sm text-zinc-500">Compiled in your browser — no build step, no backend.</p>
      <div className="mt-5 flex items-end gap-1">
        <span className="text-4xl font-bold tracking-tight text-zinc-900">\${price}</span>
        <span className="mb-1 text-sm text-zinc-500">/ month</span>
      </div>
      <button
        type="button"
        onClick={() => setAnnual((value) => !value)}
        className="mt-5 w-full rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-700"
      >
        {annual ? 'Annual billing · save 25%' : 'Monthly billing'}
      </button>
      <ul className="mt-4 space-y-1.5 text-sm text-zinc-600">
        <li>Unlimited conversation branches</li>
        <li>Live sandboxed artifacts</li>
        <li>Zero vendor lock-in</li>
      </ul>
    </div>
  );
}`;

/** A believable v2 diff: dark surface, new copy and a slightly different price. */
const TSX_COMPONENT_REFINED = `import { useState } from 'react';

export interface PricingCardProps {
  title?: string;
}

export default function PricingCard({ title = 'ChatFork Team' }: PricingCardProps) {
  const [annual, setAnnual] = useState(true);
  const price = annual ? 7 : 10;

  return (
    <div className="mx-auto max-w-sm rounded-2xl border border-zinc-700 bg-zinc-900 p-6 shadow-lg">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold tracking-tight text-white">{title}</h2>
        <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-300">Team plan</span>
      </div>
      <p className="mt-1 text-sm text-zinc-400">Refined in v2 — same live compilation.</p>
      <div className="mt-5 flex items-end gap-1">
        <span className="text-4xl font-bold tracking-tight text-white">\${price}</span>
        <span className="mb-1 text-sm text-zinc-400">/ seat / month</span>
      </div>
      <button
        type="button"
        onClick={() => setAnnual((value) => !value)}
        className="mt-5 w-full rounded-lg bg-emerald-500 px-4 py-2 text-sm font-medium text-zinc-950 transition-colors hover:bg-emerald-400"
      >
        {annual ? 'Annual billing · save 30%' : 'Monthly billing'}
      </button>
      <ul className="mt-4 space-y-1.5 text-sm text-zinc-300">
        <li>Everything in Pro</li>
        <li>Shared team branches</li>
        <li>Priority artifact previews</li>
      </ul>
    </div>
  );
}`;

/** Throws during render so the sandbox error boundary + Fix with AI loop is demoable. */
const TSX_COMPONENT_BROKEN = `import { useState } from 'react';

export default function BrokenPricingCard() {
  const [annual, setAnnual] = useState(true);
  const features = undefined;

  return (
    <div className="rounded-2xl border border-rose-200 bg-white p-6">
      <h2 className="text-lg font-semibold">Broken pricing card</h2>
      <ul>{features.map((feature) => <li key={feature}>{feature}</li>)}</ul>
      <button type="button" onClick={() => setAnnual((value) => !value)}>
        Toggle billing
      </button>
    </div>
  );
}`;

/** Follow-up prompt sent by the "Fix with AI" button after a sandbox runtime error. */
export const FIX_ARTIFACT_COMMAND = '/fix-artifact';

export function buildFixPrompt(errorMessage: string): string {
  return `${FIX_ARTIFACT_COMMAND} ${errorMessage.replace(/\s+/g, ' ').trim()}`;
}

const MARKDOWN_GUIDE = `# Conversation Branching

ChatFork models a chat as a **tree**, not a list. Every node keeps a \`parentId\`
and an append-ordered \`childrenIds\` array.

## Why it matters

- Editing a message creates a *sibling* instead of overwriting history.
- The \`< 1 / 2 >\` pill moves between sibling branches.
- \`activeLeafId\` + parent links reconstruct the active thread in O(depth).

## Streaming contract

\`\`\`ts
updateMessage(assistantId, {
  content: partial,
  metadata: { status: 'streaming', tokensPerSecond: 24.5 },
});
\`\`\`

Metadata is shallow-merged, so a token patch never erases the model name.

1. Append an empty assistant node.
2. Push tokens as they arrive.
3. Attach the artifact on completion.

> Zero provider lock-in: adapters normalize payloads at the edge.`;

const REASONING_TRACE = `The user wants to understand how a branching chat differs from a flat log.
First, confirm the normalized shape: nodes keyed by id, each with parentId and childrenIds.
Then explain that editing a message inserts a sibling rather than mutating the original.
Finally, note that the active thread is derived by walking parent links from activeLeafId — O(depth), no stored duplicate list.`;

const PROJECT_APP = `import { useState } from 'react';

// Inlined so the single-file sandbox preview runs immediately.
// useCounter.ts is the extracted version for a real project.
export default function App() {
  const [count, setCount] = useState(0);
  const step = count === 0 ? 'Start clicking' : count > 5 ? 'On a roll!' : 'Keep going';

  return (
    <main className="mx-auto max-w-sm rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
      <p className="text-[11px] font-medium uppercase tracking-widest text-indigo-500">Mini app</p>
      <h1 className="mt-1 text-xl font-semibold tracking-tight text-zinc-900">Counter project</h1>
      <p className="mt-1 text-sm text-zinc-500">Three files, one artifact, zero lock-in.</p>
      <div className="mt-6 flex items-center justify-between rounded-xl bg-zinc-50 px-4 py-3">
        <span className="font-mono text-2xl font-semibold text-zinc-900">{count}</span>
        <span className="text-xs text-zinc-500">{step}</span>
      </div>
      <div className="mt-4 flex gap-2">
        <button type="button" onClick={() => setCount((value) => value - 1)} className="flex-1 rounded-lg border border-zinc-200 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50">Decrease</button>
        <button type="button" onClick={() => setCount((value) => value + 1)} className="flex-1 rounded-lg bg-indigo-600 py-2 text-sm font-medium text-white hover:bg-indigo-700">Increase</button>
      </div>
    </main>
  );
}`;

const PROJECT_HOOK = `import { useCallback, useState } from 'react';

/** Extracted counter state for the mini app. */
export function useCounter(initial = 0) {
  const [count, setCount] = useState(initial);
  const increment = useCallback(() => setCount((value) => value + 1), []);
  const decrement = useCallback(() => setCount((value) => value - 1), []);
  const reset = useCallback(() => setCount(initial), [initial]);

  return { count, increment, decrement, reset };
}`;

const PROJECT_STYLES = `/* Extracted styles for the mini app; the preview uses Tailwind classes. */
.cf-app {
  max-width: 24rem;
  margin: 0 auto;
  padding: 1.5rem;
  border: 1px solid #e4e4e7;
  border-radius: 1rem;
  background: #ffffff;
}

.cf-app h1 { font-size: 1.25rem; font-weight: 600; letter-spacing: -0.02em; }
.cf-app .cf-count { font-family: ui-monospace, monospace; font-size: 1.5rem; }
`;

/** Builds a real multi-file bundle while keeping `content` as the previewable primary file. */
function buildProjectArtifact(): Artifact {
  const files: readonly ArtifactFile[] = [
    { path: 'src/App.tsx', content: PROJECT_APP, language: 'tsx' },
    { path: 'src/useCounter.ts', content: PROJECT_HOOK, language: 'ts' },
    { path: 'src/styles.css', content: PROJECT_STYLES, language: 'css' },
  ];
  artifactCounter += 1;

  return {
    id: `artifact_project_${artifactCounter}`,
    title: 'CounterProject',
    type: 'code',
    language: 'tsx',
    content: PROJECT_APP,
    files: [...files],
    version: 1,
    createdAt: artifactCounter,
  };
}

const RESPONSES: Record<string, () => DemoResponse> = {
  '/artifact-html': () => ({
    text: 'Here is an interactive HTML widget. The counter buttons run inside the sandboxed iframe — click them to try it out.',
    artifact: buildArtifact('InteractiveCounter.html', 'html', HTML_WIDGET, undefined),
  }),
  '/artifact-svg': () => ({
    text: 'I designed a vector logo for you. Toggle the transparency grid in the preview to inspect the edges.',
    artifact: buildArtifact('ChatForkLogo.svg', 'svg', SVG_LOGO, undefined),
  }),
  '/artifact-code': () => ({
    text: 'Here is a live React pricing card with Tailwind styling. It compiles in-browser inside the sandbox — click the billing button, then use Refine component to see Preview, Code and Diff update together.',
    artifact: buildArtifact('PricingCard.tsx', 'code', TSX_COMPONENT, 'tsx'),
  }),
  '/project': () => ({
    text: 'Here is a three-file React mini-app. Use the file switcher to inspect App.tsx, useCounter.ts and styles.css, check Code or Diff per file, and download the whole project as a ZIP.',
    artifact: buildProjectArtifact(),
  }),
  [FIX_ARTIFACT_COMMAND]: () => ({
    text: 'Fixed: the missing feature list is gone and the component renders again. I replaced the broken revision with a guarded version — the preview should be live now.',
    artifact: buildArtifact('PricingCard.tsx', 'code', TSX_COMPONENT, 'tsx'),
  }),
  '/artifact-markdown': () => ({
    text: 'Here is a short guide to the branching model, rendered with our dependency-free Markdown parser.',
    artifact: buildArtifact('Branching-Guide.md', 'markdown', MARKDOWN_GUIDE, undefined),
  }),
  '/explain': () => ({
    text: 'Each message is a node in a tree. Editing a user message creates a sibling rather than mutating the original, so the `< 1 / 2 >` pill lets you move between alternate timelines. The active thread is rebuilt by walking parent links up from the active leaf.',
    artifact: null,
  }),
  '/reasoning': () => ({
    text: 'A conversation tree stores each message once in a normalized `nodes` map. Editing a message appends a sibling node instead of overwriting history, and the active thread is derived by walking `parentId` links up from `activeLeafId`. That is why branching, diffs and the Tree Map all read from the same immutable state.',
    artifact: null,
    reasoning: REASONING_TRACE,
    reasoningDurationMs: 1800,
  }),
};

let artifactCounter = 0;

/** Demo-only id factory: deterministic, avoids impure calls during render. */
function buildArtifact(
  title: string,
  type: Artifact['type'],
  content: string,
  language: string | undefined,
): Artifact {
  artifactCounter += 1;
  return {
    ...(language !== undefined ? { language } : {}),
    id: `artifact_demo_${artifactCounter}`,
    title,
    type,
    content: content.trim(),
    version: 1,
    createdAt: artifactCounter,
  };
}

/** Ready-to-open artifact for the initial welcome message in the demo. */
export function createWelcomeArtifact(): Artifact {
  const content = `
    <div style="max-width:420px;border:1px solid #e4e4e7;border-radius:16px;padding:20px;font-family:system-ui">
      <h2 style="margin:0 0 4px;font-size:18px;letter-spacing:-0.02em">Hello from ChatFork 👋</h2>
      <p style="margin:0 0 18px;color:#71717a;font-size:13px">Rendered in a sandboxed iframe.</p>
      <div style="display:flex;align-items:center;gap:12px">
        <button id="dec" style="width:36px;height:36px;border:1px solid #d4d4d8;border-radius:9px;background:#fff;cursor:pointer">−</button>
        <span id="value" style="font-size:28px;font-weight:600;min-width:48px;text-align:center">0</span>
        <button id="inc" style="width:36px;height:36px;border:1px solid #d4d4d8;border-radius:9px;background:#fff;cursor:pointer">+</button>
      </div>
    </div>
    <script>
      let count = 0;
      const value = document.getElementById('value');
      const render = () => { value.textContent = String(count); };
      document.getElementById('inc').addEventListener('click', () => { count += 1; render(); });
      document.getElementById('dec').addEventListener('click', () => { count -= 1; render(); });
    </script>
  `;
  return buildArtifact('WelcomeCard.html', 'html', content, undefined);
}

interface CardPalette {
  bg: string;
  fg: string;
  muted: string;
  accent: string;
  border: string;
}

const DEFAULT_PALETTE: CardPalette = {
  bg: '#18181b',
  fg: '#fafafa',
  muted: '#a1a1aa',
  accent: '#818cf8',
  border: '#3f3f46',
};

const REFINED_PALETTES: readonly CardPalette[] = [
  DEFAULT_PALETTE,
  { bg: '#0c1a17', fg: '#ecfdf5', muted: '#6ee7b7', accent: '#34d399', border: '#134e4a' },
  { bg: '#1c1917', fg: '#fef3c7', muted: '#fcd34d', accent: '#fbbf24', border: '#78350f' },
];

/**
 * Produces the next revision of the welcome card. Each call changes the palette,
 * so the `Diff` tab always has something meaningful to show.
 */
export function refineWelcomeCard(version: number): string {
  const palette =
    REFINED_PALETTES[Math.max(version - 1, 0) % REFINED_PALETTES.length] ?? DEFAULT_PALETTE;
  const nextVersion = version + 1;

  return `
    <div style="max-width:420px;border:1px solid ${palette.border};border-radius:16px;padding:20px;background:${palette.bg};color:${palette.fg};font-family:system-ui">
      <h2 style="margin:0 0 4px;font-size:18px;letter-spacing:-0.02em">Hello from ChatFork 👋</h2>
      <p style="margin:0 0 18px;color:${palette.muted};font-size:13px">Refined theme · version ${nextVersion} · still sandboxed.</p>
      <div style="display:flex;align-items:center;gap:12px">
        <button id="dec" style="width:36px;height:36px;border:1px solid ${palette.border};border-radius:9px;background:transparent;color:${palette.fg};cursor:pointer">−</button>
        <span id="value" style="font-size:28px;font-weight:600;min-width:48px;text-align:center;color:${palette.accent}">0</span>
        <button id="inc" style="width:36px;height:36px;border:1px solid ${palette.accent};border-radius:9px;background:${palette.accent};color:${palette.bg};cursor:pointer">+</button>
      </div>
    </div>
    <script>
      let count = 0;
      const value = document.getElementById('value');
      const render = () => { value.textContent = String(count); };
      document.getElementById('inc').addEventListener('click', () => { count += 1; render(); });
      document.getElementById('dec').addEventListener('click', () => { count -= 1; render(); });
    </script>
  `.trim();
}

/** Alternates the live React artifact between two designs so every revision has a diff. */
export function refinePricingComponent(version: number): string {
  return version % 2 === 1 ? TSX_COMPONENT_REFINED : TSX_COMPONENT;
}

/** Deliberately invalid revision used by the "Simulate error" playground action. */
export function breakPricingComponent(): string {
  return TSX_COMPONENT_BROKEN;
}

function joinNames(names: readonly string[]): string {
  if (names.length === 0) return '';
  if (names.length === 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1] ?? ''}`;
}

/** Human acknowledgement that names the actual uploads so attachment-only sends feel answered. */
export function createAttachmentResponse(
  prompt: string,
  attachments: readonly Attachment[],
): DemoResponse {
  const counts: Record<Attachment['type'], number> = { image: 0, video: 0, audio: 0, file: 0 };
  const names: string[] = [];
  for (const attachment of attachments) {
    counts[attachment.type] += 1;
    names.push(`\`${attachment.name}\``);
  }

  const kinds: string[] = [];
  if (counts.image > 0) kinds.push(`${counts.image} image${counts.image === 1 ? '' : 's'}`);
  if (counts.video > 0) kinds.push(`${counts.video} video${counts.video === 1 ? '' : 's'}`);
  if (counts.audio > 0) kinds.push(`${counts.audio} audio clip${counts.audio === 1 ? '' : 's'}`);
  if (counts.file > 0) kinds.push(`${counts.file} document${counts.file === 1 ? '' : 's'}`);

  const noun = attachments.length === 1 ? 'file is' : 'files are';
  const pronoun = attachments.length === 1 ? 'it' : 'them';
  const note = prompt.trim() === '' ? '' : ` Your note was: "${prompt.trim()}".`;
  return {
    text: `I received ${joinNames(names)} — ${kinds.join(' and ')}. The ${noun} attached to your message above, so I can reference ${pronoun} while we work.${note} This playground stays local: wire a provider adapter to send the file contents to a real model.`,
    artifact: null,
  };
}

/** Maps a prompt (slash command or free text) to a deterministic streamed response. */
export function createDemoResponse(
  prompt: string,
  attachments: readonly Attachment[] = [],
): DemoResponse {
  if (attachments.length > 0) return createAttachmentResponse(prompt, attachments);

  const key = prompt.trim().toLowerCase().split(/\s+/)[0] ?? '';
  const build = RESPONSES[key];
  if (build !== undefined) return build();

  return {
    text: `You said: "${prompt.trim()}". This playground runs entirely in your browser — no API key, no network call. Try /artifact-html, /artifact-svg, /artifact-code or /explain to see a live artifact.`,
    artifact: null,
  };
}

/** Splits text into stream-sized chunks while preserving whitespace. */
export function tokenize(text: string): string[] {
  return text.match(/\S+\s*|\s+/g) ?? [];
}
