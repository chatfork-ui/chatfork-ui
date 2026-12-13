import { describe, expect, it } from 'vitest';
import {
  buildFixPrompt,
  createDemoResponse,
  createSampleAttachment,
  FIX_ARTIFACT_COMMAND,
  SLASH_COMMANDS,
} from './demo-responses';

describe('demo-responses', () => {
  it('generates a live TSX artifact with real JSX interpolations', () => {
    const response = createDemoResponse('/artifact-code');

    expect(response.artifact?.language).toBe('tsx');
    expect(response.artifact?.content).toContain('useState');
    expect(response.artifact?.content).toContain('${price}');
    expect(response.artifact?.content).toContain('setAnnual');
  });

  it('builds a single-line repair prompt for a sandbox error', () => {
    expect(buildFixPrompt('Cannot read\n  features.map')).toBe(
      `${FIX_ARTIFACT_COMMAND} Cannot read features.map`,
    );
  });

  it('replies to a repair prompt with a healthy React artifact', () => {
    const response = createDemoResponse(buildFixPrompt('features is undefined'));

    expect(response.artifact?.type).toBe('code');
    expect(response.artifact?.language).toBe('tsx');
    expect(response.artifact?.content).toContain('export default function PricingCard');
    expect(response.artifact?.content).not.toContain('features.map');
  });

  it('ships a /reasoning command with a streamed trace and duration', () => {
    expect(SLASH_COMMANDS.some((command) => command.label === '/reasoning')).toBe(true);

    const response = createDemoResponse('/reasoning');
    expect(response.reasoning).toContain('normalized');
    expect(response.reasoningDurationMs).toBe(1800);
    expect(response.artifact).toBeNull();
  });

  it('generates a three-file project artifact with a previewable primary file', () => {
    expect(SLASH_COMMANDS.some((command) => command.label === '/project')).toBe(true);

    const artifact = createDemoResponse('/project').artifact;
    expect(artifact?.files?.map((file) => file.path)).toEqual([
      'src/App.tsx',
      'src/useCounter.ts',
      'src/styles.css',
    ]);
    expect(artifact?.content).toBe(artifact?.files?.[0]?.content);
    expect(artifact?.files?.[1]?.content).toContain('useCounter');
  });

  it('provides a serializable sample file attachment', () => {
    const attachment = createSampleAttachment();
    expect(attachment.type).toBe('file');
    expect(attachment.name).toBe('product-brief.md');
    expect(attachment.size).toBe(2480);
  });
});
