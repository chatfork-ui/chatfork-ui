/** Formats a duration as the familiar "Thought for 1.8s" label. */
export function formatReasoningDuration(durationMs: number | undefined): string {
  if (durationMs === undefined || !Number.isFinite(durationMs) || durationMs < 0) return 'Reasoning';
  return `Thought for ${(durationMs / 1000).toFixed(1)}s`;
}
