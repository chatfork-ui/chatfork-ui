import { describe, expect, it } from 'vitest';
import type { Artifact } from '../types/chat';
import { applyArtifactPatch, revisionArtifact } from './artifact-history';

const bundle: Artifact = {
  id: 'a1',
  title: 'CounterProject',
  type: 'code',
  language: 'tsx',
  content: 'export default function App() { return null; }',
  files: [
    { path: 'src/App.tsx', content: 'export default function App() { return null; }', language: 'tsx' },
    { path: 'src/useCounter.ts', content: 'export const useCounter = () => 1;', language: 'ts' },
  ],
  version: 1,
  createdAt: 1,
};

describe('artifact history', () => {
  it('revisions one file, keeps the rest and snapshots the whole bundle', () => {
    const next = revisionArtifact(
      bundle,
      'export default function App() { return <b>v2</b>; }',
      undefined,
      'src/App.tsx',
    );

    expect(next.version).toBe(2);
    expect(next.previousContent).toBe(bundle.content);
    expect(next.previousFiles).toEqual(bundle.files);
    expect(next.files?.[0]?.content).toContain('v2');
    expect(next.files?.[1]?.content).toBe('export const useCounter = () => 1;');
    expect(next.content).toBe(next.files?.[0]?.content);
  });

  it('keeps legacy single-file artifacts working', () => {
    const single: Artifact = {
      id: 'a2',
      title: 'Counter.tsx',
      type: 'code',
      language: 'tsx',
      content: 'const n = 1;',
      version: 1,
      createdAt: 1,
    };
    const next = revisionArtifact(single, 'const n = 2;', 'Renamed.tsx');

    expect(next.title).toBe('Renamed.tsx');
    expect(next.content).toBe('const n = 2;');
    expect(next.previousContent).toBe('const n = 1;');
    expect(next.files).toBeUndefined();
  });

  it('snapshots patch bundles only on an explicit version bump', () => {
    const streaming = applyArtifactPatch(bundle, { ...bundle, content: 'partial' });
    expect(streaming?.previousContent).toBeUndefined();

    const bumped = applyArtifactPatch(bundle, {
      ...bundle,
      version: 2,
      content: 'partial',
      files: [{ path: 'src/App.tsx', content: 'partial', language: 'tsx' }],
    });
    expect(bumped?.previousContent).toBe(bundle.content);
    expect(bumped?.previousFiles).toEqual(bundle.files);
  });
});
