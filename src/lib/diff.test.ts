import { describe, expect, it } from 'vitest';
import { computeLineDiff } from './diff';

describe('computeLineDiff', () => {
  it('returns only unchanged rows for identical text', () => {
    const diff = computeLineDiff('a\nb\nc', 'a\nb\nc');
    expect(diff.added).toBe(0);
    expect(diff.removed).toBe(0);
    expect(diff.lines).toEqual([
      { type: 'unchanged', content: 'a', oldLineNumber: 1, newLineNumber: 1 },
      { type: 'unchanged', content: 'b', oldLineNumber: 2, newLineNumber: 2 },
      { type: 'unchanged', content: 'c', oldLineNumber: 3, newLineNumber: 3 },
    ]);
  });

  it('marks added lines with new line numbers', () => {
    const diff = computeLineDiff('a\nb', 'a\nb\nc');
    expect(diff.added).toBe(1);
    expect(diff.removed).toBe(0);
    expect(diff.lines.at(-1)).toEqual({
      type: 'added',
      content: 'c',
      oldLineNumber: null,
      newLineNumber: 3,
    });
  });

  it('marks removed lines with old line numbers', () => {
    const diff = computeLineDiff('a\nb\nc', 'a\nc');
    expect(diff.removed).toBe(1);
    expect(diff.added).toBe(0);
    expect(diff.lines).toContainEqual({
      type: 'removed',
      content: 'b',
      oldLineNumber: 2,
      newLineNumber: null,
    });
    expect(diff.lines.at(-1)?.newLineNumber).toBe(2);
  });

  it('emits removals before additions for a replacement', () => {
    const diff = computeLineDiff('a\nb\nc', 'a\nx\nc');
    expect(diff.lines.map((line) => line.type)).toEqual([
      'unchanged',
      'removed',
      'added',
      'unchanged',
    ]);
    expect(diff.added).toBe(1);
    expect(diff.removed).toBe(1);
  });

  it('normalizes CRLF and ignores a trailing newline', () => {
    const diff = computeLineDiff('a\r\nb\n', 'a\r\nb');
    expect(diff.lines).toHaveLength(2);
    expect(diff.added).toBe(0);
    expect(diff.removed).toBe(0);
  });

  it('handles empty inputs on either side', () => {
    expect(computeLineDiff('', '')).toEqual({ lines: [], added: 0, removed: 0 });
    expect(computeLineDiff('', 'x')).toEqual({
      lines: [{ type: 'added', content: 'x', oldLineNumber: null, newLineNumber: 1 }],
      added: 1,
      removed: 0,
    });
    expect(computeLineDiff('x', '').removed).toBe(1);
  });

  it('falls back to a coarse diff instead of allocating a huge DP table', () => {
    const big = Array.from({ length: 1100 }, (_, index) => `line ${index}`).join('\n');
    const diff = computeLineDiff(big, `${big}\nextra`);
    expect(diff.removed).toBe(1100);
    expect(diff.added).toBe(1101);
  });
});
