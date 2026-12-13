export type DiffLineType = 'unchanged' | 'added' | 'removed';

export interface DiffLine {
  type: DiffLineType;
  content: string;
  /** 1-based line number in the old text; null for added lines. */
  oldLineNumber: number | null;
  /** 1-based line number in the new text; null for removed lines. */
  newLineNumber: number | null;
}

export interface LineDiff {
  /** Unified, ordered diff rows (GitHub-style: removals before additions). */
  lines: DiffLine[];
  added: number;
  removed: number;
}

/** Above this many DP cells we fall back to a coarse whole-block replacement. */
const MAX_CELLS = 1_000_000;

function splitLines(text: string): string[] {
  const normalized = text.replace(/\r\n/g, '\n');
  if (normalized === '') return [];
  const lines = normalized.split('\n');
  // A trailing newline terminates the last line; it is not an empty extra line.
  if (lines[lines.length - 1] === '') lines.pop();
  return lines;
}

function coarseDiff(before: string[], after: string[]): LineDiff {
  const lines: DiffLine[] = before.map((content, index) => ({
    type: 'removed',
    content,
    oldLineNumber: index + 1,
    newLineNumber: null,
  }));
  after.forEach((content, index) => {
    lines.push({ type: 'added', content, oldLineNumber: null, newLineNumber: index + 1 });
  });
  return { lines, added: after.length, removed: before.length };
}

/**
 * Pure LCS line diff — no dependencies, no DOM.
 *
 * A flat `Uint32Array` DP table keeps memory bounded and avoids `undefined`
 * indexing under `noUncheckedIndexedAccess`. Ties prefer removals first so the
 * unified view matches GitHub/Linear ordering.
 */
export function computeLineDiff(oldText: string, newText: string): LineDiff {
  const before = splitLines(oldText);
  const after = splitLines(newText);
  const n = before.length;
  const m = after.length;

  if ((n + 1) * (m + 1) > MAX_CELLS) return coarseDiff(before, after);

  const width = m + 1;
  const table = new Uint32Array((n + 1) * width);
  const cell = (i: number, j: number): number => table[i * width + j] ?? 0;

  for (let i = n - 1; i >= 0; i -= 1) {
    for (let j = m - 1; j >= 0; j -= 1) {
      const oldLine = before[i];
      const newLine = after[j];
      table[i * width + j] =
        oldLine !== undefined && oldLine === newLine
          ? 1 + cell(i + 1, j + 1)
          : Math.max(cell(i + 1, j), cell(i, j + 1));
    }
  }

  const lines: DiffLine[] = [];
  let added = 0;
  let removed = 0;
  let i = 0;
  let j = 0;

  while (i < n || j < m) {
    const oldLine = before[i];
    const newLine = after[j];

    if (oldLine !== undefined && newLine !== undefined && oldLine === newLine) {
      lines.push({ type: 'unchanged', content: oldLine, oldLineNumber: i + 1, newLineNumber: j + 1 });
      i += 1;
      j += 1;
    } else if (i < n && (j === m || cell(i + 1, j) >= cell(i, j + 1))) {
      lines.push({ type: 'removed', content: oldLine ?? '', oldLineNumber: i + 1, newLineNumber: null });
      removed += 1;
      i += 1;
    } else {
      lines.push({ type: 'added', content: newLine ?? '', oldLineNumber: null, newLineNumber: j + 1 });
      added += 1;
      j += 1;
    }
  }

  return { lines, added, removed };
}
