import type { Artifact, ArtifactFile, ArtifactType } from '../types/chat';

export type ArtifactTab = 'preview' | 'code' | 'diff';

export const ARTIFACT_TYPE_LABEL: Record<ArtifactType, string> = {
  code: 'Code',
  html: 'HTML',
  markdown: 'Markdown',
  svg: 'SVG',
};

/** Language hints map to real extensions; unknown languages stay safely plain text. */
const LANGUAGE_EXTENSIONS: Record<string, string> = {
  tsx: 'tsx',
  jsx: 'jsx',
  ts: 'ts',
  typescript: 'ts',
  js: 'js',
  javascript: 'js',
  json: 'json',
  py: 'py',
  python: 'py',
  rb: 'rb',
  ruby: 'rb',
  rs: 'rs',
  rust: 'rs',
  go: 'go',
  java: 'java',
  kt: 'kt',
  c: 'c',
  cpp: 'cpp',
  cs: 'cs',
  css: 'css',
  scss: 'scss',
  html: 'html',
  xml: 'xml',
  svg: 'svg',
  sh: 'sh',
  bash: 'sh',
  sql: 'sql',
  yaml: 'yaml',
  yml: 'yaml',
  md: 'md',
  markdown: 'md',
};

const MIME_BY_EXTENSION: Record<string, string> = {
  html: 'text/html;charset=utf-8',
  svg: 'image/svg+xml;charset=utf-8',
  md: 'text/markdown;charset=utf-8',
  css: 'text/css;charset=utf-8',
  json: 'application/json;charset=utf-8',
  js: 'text/javascript;charset=utf-8',
};

export function getFileExtension(artifact: Artifact): string {
  switch (artifact.type) {
    case 'html':
      return 'html';
    case 'svg':
      return 'svg';
    case 'markdown':
      return 'md';
    case 'code':
      return LANGUAGE_EXTENSIONS[artifact.language?.toLowerCase() ?? ''] ?? 'txt';
    default:
      return 'txt';
  }
}

export function getMimeType(artifact: Artifact): string {
  return MIME_BY_EXTENSION[getFileExtension(artifact)] ?? 'text/plain;charset=utf-8';
}

/** Strips path/hostile characters from a title before it becomes a download name. */
export function getFileName(artifact: Artifact): string {
  const extension = getFileExtension(artifact);
  const base =
    artifact.title
      .trim()
      .replace(/[\\/:*?"<>|\s]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'artifact';

  return base.toLowerCase().endsWith(`.${extension}`) ? base : `${base}.${extension}`;
}

/** Turns a bundle into per-file views; a single-file artifact becomes one synthetic file. */
export function getArtifactFiles(artifact: Artifact): readonly ArtifactFile[] {
  if (artifact.files !== undefined) return artifact.files;
  return [
    {
      path: getFileName(artifact),
      content: artifact.content,
      ...(artifact.language !== undefined ? { language: artifact.language } : {}),
    },
  ];
}

/** Removes path traversal and host-specific prefixes before a path becomes a download name. */
export function sanitizeFilePath(path: string): string {
  const normalized = path.replace(/\\/g, '/').replace(/^[a-zA-Z]:/, '').replace(/^\/+/, '');
  const safe = normalized
    .split('/')
    .filter((segment) => segment !== '' && segment !== '.' && segment !== '..')
    .join('/');
  return safe === '' ? 'file.txt' : safe;
}

/** Language hint from a file path, used when the bundle omits one. */
export function getFileLanguage(file: ArtifactFile): string | undefined {
  const fromPath = file.path.split('.').pop()?.toLowerCase() ?? '';
  if (file.language !== undefined) return file.language;
  return LANGUAGE_EXTENSIONS[fromPath] === fromPath ? fromPath : undefined;
}

/** Bundles may mix HTML/CSS/TSX; each file picks the matching preview surface. */
export function getFileArtifactType(artifact: Artifact, file: ArtifactFile): ArtifactType {
  if (artifact.files === undefined) return artifact.type;
  const extension = file.path.split('.').pop()?.toLowerCase() ?? '';
  if (extension === 'html' || extension === 'htm') return 'html';
  if (extension === 'svg') return 'svg';
  if (extension === 'md' || extension === 'markdown') return 'markdown';
  return 'code';
}

/** Derives a renderable single-file artifact without inheriting the bundle's history. */
export function toFileArtifact(artifact: Artifact, file: ArtifactFile): Artifact {
  const language = getFileLanguage(file);
  return {
    id: `${artifact.id}:${file.path}`,
    title: file.path,
    type: getFileArtifactType(artifact, file),
    content: file.content,
    version: artifact.version,
    createdAt: artifact.createdAt,
    ...(language !== undefined ? { language } : {}),
  };
}

export function getFileMimeType(file: ArtifactFile): string {
  const extension = file.path.split('.').pop()?.toLowerCase() ?? '';
  return MIME_BY_EXTENSION[extension] ?? 'text/plain;charset=utf-8';
}

/** Code artifacts have nothing to preview, so they open on the code tab. */
export function getDefaultTab(type: ArtifactType): ArtifactTab {
  return type === 'code' ? 'code' : 'preview';
}

const LIVE_CODE_LANGUAGES: ReadonlySet<string> = new Set(['tsx', 'jsx']);

/** TSX/JSX code artifacts get a live React canvas; other languages stay plain code. */
export function isLiveCodeArtifact(artifact: Artifact): boolean {
  return artifact.type === 'code' && LIVE_CODE_LANGUAGES.has((artifact.language ?? '').toLowerCase());
}

/** Live React artifacts open on Preview; every other artifact keeps the legacy default. */
export function getDefaultTabForArtifact(artifact: Artifact): ArtifactTab {
  return isLiveCodeArtifact(artifact) ? 'preview' : getDefaultTab(artifact.type);
}

/** Structured message posted from the sandbox document to the host panel. */
export const SANDBOX_ERROR_MESSAGE_TYPE = 'CHATFORK_SANDBOX_ERROR';

/** Reported when Babel/React/Tailwind cannot load before the watchdog fires. */
export const SANDBOX_RUNTIME_TIMEOUT_MESSAGE =
  'Preview timed out loading runtime assets — check network or view Code tab';
const SANDBOX_RUNTIME_TIMEOUT_MS = 12000;

export interface SandboxErrorMessage {
  type: typeof SANDBOX_ERROR_MESSAGE_TYPE;
  message: string;
}

/** Validates untrusted `message` events before they reach UI state or an AI prompt. */
export function isSandboxErrorMessage(value: unknown): value is SandboxErrorMessage {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return record['type'] === SANDBOX_ERROR_MESSAGE_TYPE && typeof record['message'] === 'string';
}

/**
 * CSP for documents whose markup is fully untrusted. External network access is
 * blocked; only inline scripts/styles and inline/blob images are allowed. The
 * React canvas is exempt because it intentionally loads Babel/React from CDNs.
 */
export const SANDBOX_CSP =
  "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data: blob:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none';";
const SANDBOX_CSP_META = `<meta http-equiv="Content-Security-Policy" content="${SANDBOX_CSP}">`;

/** Base styles injected into every HTML preview so AI markup looks crisp immediately. */
const PREVIEW_BASE_STYLES = `
  :root { color-scheme: light; }
  *, *::before, *::after { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; min-height: 100%; }
  body {
    padding: 20px;
    color: #18181b;
    background: #ffffff;
    font: 14px/1.65 ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
  }
  h1, h2, h3 { line-height: 1.25; letter-spacing: -0.02em; }
  a { color: #4f46e5; }
  img, svg, canvas, video { max-width: 100%; }
  pre, code, kbd { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12.5px; }
  pre { overflow: auto; padding: 14px; border-radius: 10px; background: #f4f4f5; }
  button, input, textarea { font: inherit; }
`;

/**
 * Wraps raw artifact markup in a standalone document for `srcDoc`.
 * The caller renders this only inside `sandbox="allow-scripts"` (no allow-same-origin),
 * which gives generated scripts a unique opaque origin that cannot reach the host.
 */
export function buildHtmlSrcDoc(content: string): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">${SANDBOX_CSP_META}<meta name="viewport" content="width=device-width, initial-scale=1"><style>${PREVIEW_BASE_STYLES}</style></head><body>${content}</body></html>`;
}

const CHECKER_GRID = `
  background-color: #fafafa;
  background-image:
    linear-gradient(45deg, #e4e4e7 25%, transparent 25%),
    linear-gradient(-45deg, #e4e4e7 25%, transparent 25%),
    linear-gradient(45deg, transparent 75%, #e4e4e7 75%),
    linear-gradient(-45deg, transparent 75%, #e4e4e7 75%);
  background-size: 16px 16px;
  background-position: 0 0, 0 8px, 8px -8px, -8px 0;
`;

/** Centers SVG output on a responsive canvas, optionally over a transparency grid. */
export function buildSvgSrcDoc(content: string, showGrid: boolean): string {
  const background = showGrid ? CHECKER_GRID : 'background: #ffffff;';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">${SANDBOX_CSP_META}<style>
    html, body { margin: 0; height: 100%; }
    body { ${background} display: flex; align-items: center; justify-content: center; padding: 24px; }
    body > svg { width: 100%; height: 100%; max-width: 100%; max-height: 100%; }
  </style></head><body>${content}</body></html>`;
}

/**
 * JSON-embeds source without allowing a literal `</script>` to break out of the
 * inline module. `\u003c` decodes back to `<` when the browser parses the string.
 */
function embedSource(value: string): string {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}

/**
 * Standalone document that compiles a TSX/JSX artifact in the browser and renders
 * the exported React component. Everything runs inside `sandbox="allow-scripts"`
 * with an opaque origin: Babel, React, ReactDOM and Tailwind are loaded from CDNs,
 * no host DOM/storage is reachable, and runtime failures are reported to the host
 * through a structured `postMessage`.
 */
export function buildReactSrcDoc(content: string, language: 'tsx' | 'jsx'): string {
  const presets =
    language === 'tsx'
      ? `[['typescript', { isTSX: true, allExtensions: true }], 'react']`
      : `['react']`;
  const source = embedSource(content);
  const errorType = embedSource(SANDBOX_ERROR_MESSAGE_TYPE);
  const timeoutMessage = embedSource(SANDBOX_RUNTIME_TIMEOUT_MESSAGE);
  const timeoutHandler = `window.__cfFail('${SANDBOX_RUNTIME_TIMEOUT_MESSAGE}')`;

  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  :root { color-scheme: light; }
  *, *::before, *::after { box-sizing: border-box; }
  html, body { margin: 0; min-height: 100%; }
  body { padding: 20px; color: #18181b; background: #ffffff; font: 14px/1.65 ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif; }
  #cf-loading { position: fixed; inset: 0; z-index: 10; display: flex; align-items: center; justify-content: center; background: #ffffff; }
  .cf-shimmer { width: 240px; height: 16px; border-radius: 999px; background: linear-gradient(90deg, #f4f4f5 25%, #e4e4e7 50%, #f4f4f5 75%); background-size: 200% 100%; animation: cf-shimmer 1.2s linear infinite; }
  @keyframes cf-shimmer { from { background-position: 200% 0; } to { background-position: -200% 0; } }
  .cf-crash { padding: 16px; border: 1px solid #fecdd3; border-radius: 12px; background: #fff1f2; color: #9f1239; }
</style>
<script>
  (function () {
    var timeoutMessage = ${timeoutMessage};
    var runtimeTimer = null;
    var clearRuntimeTimer = function () {
      if (runtimeTimer !== null) { clearTimeout(runtimeTimer); runtimeTimer = null; }
    };
    var report = function (value) {
      clearRuntimeTimer();
      var detail = (value && value.message) || value || 'Unknown preview error';
      window.parent.postMessage({ type: ${errorType}, message: String(detail) }, '*');
      var loading = document.getElementById('cf-loading');
      if (loading) loading.style.display = 'none';
    };
    window.__cfFail = report;
    window.__cfReady = clearRuntimeTimer;
    window.addEventListener('error', function (event) {
      report(event.error && event.error.message ? event.error.message : event.message);
    });
    window.addEventListener('unhandledrejection', function (event) { report(event.reason); });
    runtimeTimer = setTimeout(function () { report(timeoutMessage); }, ${SANDBOX_RUNTIME_TIMEOUT_MS});
  })();
</script>
<script type="importmap">
{"imports":{"react":"https://esm.sh/react@19","react-dom/client":"https://esm.sh/react-dom@19/client?external=react"}}
</script>
<script src="https://cdn.jsdelivr.net/npm/@babel/standalone@7/babel.min.js" onerror="${timeoutHandler}"></script>
<script src="https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4" onerror="${timeoutHandler}"></script>
</head>
<body>
<div id="cf-loading"><div class="cf-shimmer"></div></div>
<div id="root"></div>
<script type="module">
(function () {
  var source = ${source};
  var language = ${embedSource(language)};
  var presets = ${presets};
  var hideLoading = function () {
    var loading = document.getElementById('cf-loading');
    if (loading) loading.remove();
  };
  void (async function () {
    try {
      if (!window.Babel) throw new Error('Babel failed to load');
      // The import map pins both modules to one React instance (no invalid-hook-call).
      var React = (await import('react')).default;
      var ReactDomClient = await import('react-dom/client');
      var compiled = window.Babel.transform(source, {
        presets: presets,
        plugins: ['transform-modules-commonjs'],
        filename: 'Component.' + language,
      }).code;
      var moduleObject = { exports: {} };
      var requireShim = function (name) {
        if (name === 'react') return React;
        if (name === 'react-dom' || name === 'react-dom/client') return ReactDomClient;
        throw new Error('Unsupported import: ' + name);
      };
      var factory = new Function('React', 'module', 'exports', 'require', compiled + '\\n//# sourceURL=chatfork-artifact.js');
      factory(React, moduleObject, moduleObject.exports, requireShim);

      var exported = moduleObject.exports;
      var named = Object.keys(exported).filter(function (key) {
        return key !== '__esModule' && typeof exported[key] === 'function';
      })[0];
      var Component = typeof exported.default === 'function'
        ? exported.default
        : (named === undefined ? null : exported[named]);
      if (typeof Component !== 'function') throw new Error('No React component export found');

      class Boundary extends React.Component {
        constructor(props) { super(props); this.state = { failed: false }; }
        static getDerivedStateFromError() { return { failed: true }; }
        componentDidCatch(error) { window.__cfFail(error); }
        render() {
          if (this.state.failed) return React.createElement('div', { className: 'cf-crash' }, 'Preview crashed — use Fix with AI below.');
          return this.props.children;
        }
      }

      var root = ReactDomClient.createRoot(document.getElementById('root'));
      root.render(React.createElement(Boundary, null, React.createElement(Component)));
      requestAnimationFrame(hideLoading);
      window.__cfReady();
    } catch (error) {
      window.__cfFail(error);
      hideLoading();
    }
  })();
})();
</script>
</body></html>`;
}
