import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Attachment } from '../../types/chat';
import {
  MAX_ATTACHMENT_BYTES,
  MAX_ATTACHMENT_COUNT,
  PromptInput,
} from './prompt-input';

// Vitest runs with globals: false, so RTL auto-cleanup must be registered explicitly.
afterEach(cleanup);

const brief: Attachment = {
  id: 'a1',
  name: 'product-brief.md',
  type: 'file',
  url: '',
  size: 2480,
};

function renderInput(overrides: Partial<Parameters<typeof PromptInput>[0]> = {}) {
  const onSend = vi.fn();
  const result = render(
    <PromptInput onSend={onSend} onStop={vi.fn()} isStreaming={false} {...overrides} />,
  );
  return { ...result, onSend };
}

describe('PromptInput attachments', () => {
  it('shows removable preview chips for pre-filled attachments', () => {
    renderInput({ initialAttachments: [brief] });

    const list = screen.getByRole('list', { name: 'Attachments' });
    expect(list.textContent).toContain('product-brief.md');
    expect(list.textContent).toContain('2 KB');

    fireEvent.click(screen.getByRole('button', { name: 'Remove product-brief.md' }));
    expect(screen.queryByRole('list', { name: 'Attachments' })).toBeNull();
  });

  it('adds files from the picker and sends them with the message', () => {
    const { onSend } = renderInput({ initialAttachments: [brief] });
    const file = new File(['data'], 'schema.sql', { type: 'application/sql' });

    fireEvent.change(screen.getByLabelText('File picker'), { target: { files: [file] } });
    expect(screen.getByRole('list', { name: 'Attachments' }).textContent).toContain('schema.sql');

    fireEvent.change(screen.getByRole('textbox', { name: 'Message input' }), {
      target: { value: 'Review this' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send message' }));

    expect(onSend).toHaveBeenCalledTimes(1);
    const [content, attachments] = onSend.mock.calls[0] as [string, Attachment[]];
    expect(content).toBe('Review this');
    expect(attachments).toHaveLength(2);
    expect(attachments.map((item) => item.name)).toEqual(['product-brief.md', 'schema.sql']);
    expect(screen.queryByRole('list', { name: 'Attachments' })).toBeNull();
  });

  it('accepts pasted clipboard images', () => {
    renderInput();
    const image = new File(['png'], 'pasted.png', { type: 'image/png' });

    fireEvent.paste(screen.getByRole('textbox', { name: 'Message input' }), {
      clipboardData: {
        items: [{ kind: 'file', type: 'image/png', getAsFile: () => image }],
      },
    });

    expect(screen.getByRole('list', { name: 'Attachments' }).textContent).toContain('pasted.png');
  });

  it('accepts dropped files', () => {
    renderInput();
    const file = new File(['data'], 'dropped.json', { type: 'application/json' });

    fireEvent.drop(screen.getByRole('textbox', { name: 'Message input' }), {
      dataTransfer: { types: ['Files'], files: [file] },
    });

    expect(screen.getByRole('list', { name: 'Attachments' }).textContent).toContain('dropped.json');
  });

  it('skips files over 10 MB and explains why', () => {
    const oversized = new File(['tiny'], 'huge.png', { type: 'image/png' });
    Object.defineProperty(oversized, 'size', { value: MAX_ATTACHMENT_BYTES + 1 });

    renderInput();
    fireEvent.change(screen.getByLabelText('File picker'), { target: { files: [oversized] } });

    expect(screen.queryByRole('list', { name: 'Attachments' })).toBeNull();
    expect(screen.getByRole('alert').textContent).toContain('huge.png');
    expect(screen.getByRole('alert').textContent).toContain('10 MB');
  });

  it('caps the attachment count and keeps only the first allowed files', () => {
    const files = Array.from(
      { length: MAX_ATTACHMENT_COUNT + 1 },
      (_, index) => new File(['data'], `file-${index}.txt`, { type: 'text/plain' }),
    );

    renderInput();
    fireEvent.change(screen.getByLabelText('File picker'), { target: { files } });

    const list = screen.getByRole('list', { name: 'Attachments' });
    expect(list.children).toHaveLength(MAX_ATTACHMENT_COUNT);
    expect(list.textContent).toContain('file-0.txt');
    expect(list.textContent).not.toContain(`file-${MAX_ATTACHMENT_COUNT}.txt`);
    expect(screen.getByRole('alert').textContent).toContain(`${MAX_ATTACHMENT_COUNT} files`);
  });
});
