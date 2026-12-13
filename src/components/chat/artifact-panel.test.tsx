import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Artifact } from '../../types/chat';
import { ArtifactPanel } from './artifact-panel';

const htmlArtifact: Artifact = {
  id: 'artifact_html',
  title: 'Landing Page',
  type: 'html',
  content: '<h1>Hello</h1>',
  version: 2,
  createdAt: 1,
};

const codeArtifact: Artifact = {
  id: 'artifact_code',
  title: 'Counter.tsx',
  type: 'code',
  language: 'tsx',
  content: 'const count = 1;\nexport default count;',
  version: 1,
  createdAt: 2,
};

const revisedArtifact: Artifact = {
  id: 'artifact_revised',
  title: 'WelcomeCard.html',
  type: 'html',
  content: '<h1>Hello</h1>\n<p>Refined</p>',
  previousContent: '<h1>Hello</h1>',
  version: 2,
  createdAt: 3,
};

const projectArtifact: Artifact = {
  id: 'artifact_project',
  title: 'CounterProject',
  type: 'code',
  language: 'tsx',
  content: 'export default function App() { return null; }',
  files: [
    { path: 'src/App.tsx', content: 'export default function App() { return null; }', language: 'tsx' },
    { path: 'src/useCounter.ts', content: 'export const useCounter = () => 1;', language: 'ts' },
    { path: 'src/styles.css', content: '.cf-app { color: blue; }', language: 'css' },
  ],
  previousContent: 'export default function App() { return null; }',
  previousFiles: [
    { path: 'src/App.tsx', content: 'export default function App() { return null; }', language: 'tsx' },
    { path: 'src/useCounter.ts', content: 'export const useCounter = () => 0;', language: 'ts' },
    { path: 'src/styles.css', content: '.cf-app { color: blue; }', language: 'css' },
  ],
  version: 2,
  createdAt: 4,
};

// Vitest runs without global test hooks, so RTL's auto-cleanup is not registered.
afterEach(cleanup);

beforeEach(() => {
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText: vi.fn().mockResolvedValue(undefined) },
  });
});

describe('ArtifactPanel', () => {
  it('defaults to Preview for html and switches between Preview and Code', () => {
    const { container } = render(<ArtifactPanel artifact={htmlArtifact} onClose={vi.fn()} />);

    expect(screen.getByRole('tab', { name: 'Preview' }).getAttribute('aria-selected')).toBe('true');
    expect(container.querySelector('iframe')).not.toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: 'Code' }));
    expect(screen.getByRole('tab', { name: 'Code' }).getAttribute('aria-selected')).toBe('true');
    expect(container.querySelector('iframe')).toBeNull();
    expect(container.querySelector('pre')).not.toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: 'Preview' }));
    expect(screen.getByRole('tab', { name: 'Preview' }).getAttribute('aria-selected')).toBe('true');
    expect(container.querySelector('iframe')).not.toBeNull();
  });

  it('defaults to a live React Preview for TSX code, with Code still available', () => {
    const { container } = render(<ArtifactPanel artifact={codeArtifact} onClose={vi.fn()} />);

    expect(screen.getByRole('tab', { name: 'Preview' }).getAttribute('aria-selected')).toBe('true');
    expect(container.querySelector('iframe')).not.toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: 'Code' }));
    expect(screen.getByRole('tabpanel').textContent).toContain('const count = 1;');
  });

  it('keeps non-React code artifacts on the Code tab', () => {
    const python: Artifact = { ...codeArtifact, id: 'artifact_python', language: 'python', content: 'print(1)' };
    const { container } = render(<ArtifactPanel artifact={python} onClose={vi.fn()} />);

    expect(screen.getByRole('tab', { name: 'Code' }).getAttribute('aria-selected')).toBe('true');
    expect(container.querySelector('iframe')).toBeNull();
    expect(screen.getByRole('tabpanel').textContent).toContain('print(1)');
  });

  it('shows a Fix with AI banner only for structured messages from its own sandbox', () => {
    const onFixError = vi.fn();
    const { container } = render(
      <ArtifactPanel artifact={codeArtifact} onClose={vi.fn()} onFixError={onFixError} />,
    );
    const iframe = container.querySelector('iframe');
    expect(iframe).not.toBeNull();

    // An unrelated window posting a matching payload must be ignored.
    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          data: { type: 'CHATFORK_SANDBOX_ERROR', message: 'spoofed' },
          source: window,
        }),
      );
    });
    expect(screen.queryByRole('alert')).toBeNull();

    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          data: { type: 'CHATFORK_SANDBOX_ERROR', message: 'Cannot read features.map' },
          source: iframe?.contentWindow ?? null,
        }),
      );
    });

    const banner = screen.getByRole('alert');
    expect(banner.textContent).toContain('Cannot read features.map');
    fireEvent.click(screen.getByRole('button', { name: /Fix with AI/ }));
    expect(onFixError).toHaveBeenCalledWith('Cannot read features.map');
  });

  it('shows the error message without a Fix button when no callback is supplied', () => {
    const { container } = render(<ArtifactPanel artifact={codeArtifact} onClose={vi.fn()} />);
    const iframe = container.querySelector('iframe');

    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          data: { type: 'CHATFORK_SANDBOX_ERROR', message: 'render failed' },
          source: iframe?.contentWindow ?? null,
        }),
      );
    });

    expect(screen.getByRole('alert').textContent).toContain('render failed');
    expect(screen.queryByRole('button', { name: /Fix with AI/ })).toBeNull();
  });

  it('copies the content and shows instant checkmark feedback', async () => {
    render(<ArtifactPanel artifact={htmlArtifact} onClose={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Copy' }));

    await waitFor(() => {
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith(htmlArtifact.content);
    });
    expect(await screen.findByRole('button', { name: 'Copied' })).toBeTruthy();
    expect(screen.getByTitle('Copied').textContent).toBe('');
  });

  it('calls onClose when the close button is clicked', () => {
    const onClose = vi.fn();
    render(<ArtifactPanel artifact={htmlArtifact} onClose={onClose} />);

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('renders nothing when no artifact is selected', () => {
    const { container } = render(<ArtifactPanel artifact={null} onClose={vi.fn()} />);

    expect(container.querySelector('aside')).toBeNull();
    expect(screen.queryByRole('tablist')).toBeNull();
  });

  it('hides the Diff tab for artifacts without history', () => {
    render(<ArtifactPanel artifact={htmlArtifact} onClose={vi.fn()} />);
    expect(screen.queryByRole('tab', { name: /Diff/ })).toBeNull();
  });

  it('switches project files and computes the diff for the selected file', () => {
    const { container } = render(<ArtifactPanel artifact={projectArtifact} onClose={vi.fn()} />);

    const group = screen.getByRole('group', { name: 'Project files' });
    expect(group.querySelectorAll('button')).toHaveLength(3);
    expect(screen.getByRole('button', { name: 'src/App.tsx' }).getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: 'src/useCounter.ts' }));

    expect(screen.getByRole('button', { name: 'src/useCounter.ts' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('tabpanel').textContent).toContain('export const useCounter = () => 1;');

    const diffTab = screen.getByRole('tab', { name: /Diff/ });
    expect(diffTab.textContent).toContain('+1');
    fireEvent.click(diffTab);
    expect(container.querySelector('[data-diff-type="removed"]')?.textContent).toContain('() => 0');
    expect(container.querySelector('[data-diff-type="added"]')?.textContent).toContain('() => 1');
  });

  it('downloads the whole project bundle as a ZIP', () => {
    const createObjectURL = vi.fn().mockReturnValue('blob:project');
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: createObjectURL });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: revokeObjectURL });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);

    render(<ArtifactPanel artifact={projectArtifact} onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Download bundle' }));

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    const blob = createObjectURL.mock.calls[0]?.[0] as Blob;
    expect(blob.type).toBe('application/zip');
    expect(click).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:project');
    click.mockRestore();
  });

  it('shows a Diff tab with counts and renders the unified diff', () => {
    const { container } = render(<ArtifactPanel artifact={revisedArtifact} onClose={vi.fn()} />);

    const diffTab = screen.getByRole('tab', { name: /Diff/ });
    expect(diffTab.textContent).toContain('+1');
    expect(diffTab.textContent).toContain('−0');
    expect(screen.getByRole('tab', { name: 'Preview' }).getAttribute('aria-selected')).toBe('true');

    fireEvent.click(diffTab);

    expect(diffTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tabpanel').textContent).toContain('+1 added');
    expect(container.querySelector('[aria-label="Artifact diff"]')).not.toBeNull();
    expect(container.querySelector('[data-diff-type="added"]')?.textContent).toContain('Refined');
    expect(container.querySelector('iframe')).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: 'Code' }));
    expect(container.querySelector('pre')).not.toBeNull();
  });
});
