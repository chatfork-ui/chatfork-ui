import {
  useRef,
  useState,
  type ClipboardEvent,
  type DragEvent,
  type KeyboardEvent,
} from 'react';
import { ArrowUp, Command, Paperclip, Square, X } from 'lucide-react';
import { useAutoResize } from '../../hooks/use-auto-resize';
import type { SlashCommand } from '../../lib/demo-responses';
import {
  attachmentFromFile,
  formatAttachmentSize,
  safeAttachmentUrl,
} from '../../lib/attachment-utils';
import { cn } from '../../lib/utils';
import type { Attachment } from '../../types/chat';

export interface PromptInputProps {
  /** Text is passed separately from attachments so adapters stay in control of the payload. */
  onSend: (content: string, attachments: readonly Attachment[]) => void;
  onStop: () => void;
  isStreaming: boolean;
  commands?: readonly SlashCommand[] | undefined;
  onCommand?: ((command: SlashCommand) => void) | undefined;
  /** Pre-filled chips, e.g. a demo attachment or a restored draft. */
  initialAttachments?: readonly Attachment[] | undefined;
}

/** Floating glass composer with attachments, auto-grow textarea, slash palette and Send/Stop. */
export function PromptInput({
  onSend,
  onStop,
  isStreaming,
  commands,
  onCommand,
  initialAttachments,
}: PromptInputProps) {
  const [draft, setDraft] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [attachments, setAttachments] = useState<Attachment[]>(() => [
    ...(initialAttachments ?? []),
  ]);
  const [isDragging, setIsDragging] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useAutoResize(textareaRef, draft);

  const available = commands ?? [];
  const query = draft.trim().toLowerCase();
  // Explicit flag prevents the palette from reopening after a command fills the input.
  const showPalette =
    paletteOpen && query.startsWith('/') && !query.includes(' ') && available.length > 0;
  const filtered = showPalette ? available.filter((command) => command.label.startsWith(query)) : [];
  const selectedIndex = Math.min(activeIndex, Math.max(filtered.length - 1, 0));

  const addFiles = (files: readonly File[]): void => {
    if (files.length === 0) return;
    const additions = files.map(attachmentFromFile);
    setAttachments((current) => [...current, ...additions]);
  };

  const removeAttachment = (id: string): void => {
    setAttachments((current) => current.filter((attachment) => attachment.id !== id));
  };

  const handleSend = (): void => {
    const value = draft.trim();
    if ((value === '' && attachments.length === 0) || isStreaming) return;
    onSend(value, attachments);
    setDraft('');
    setAttachments([]);
    setActiveIndex(0);
    setPaletteOpen(false);
  };

  const pickCommand = (command: SlashCommand): void => {
    setActiveIndex(0);
    setPaletteOpen(false);
    // With an `onCommand` handler the palette triggers immediately; otherwise it pre-fills.
    setDraft(onCommand === undefined ? command.prompt : '');
    if (onCommand !== undefined) onCommand(command);
    textareaRef.current?.focus();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>): void => {
    if (showPalette && filtered.length > 0) {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        setActiveIndex((index) => Math.min(index + 1, filtered.length - 1));
        return;
      }
      if (event.key === 'ArrowUp') {
        event.preventDefault();
        setActiveIndex((index) => Math.max(index - 1, 0));
        return;
      }
      if (event.key === 'Enter') {
        event.preventDefault();
        const command = filtered[selectedIndex];
        if (command !== undefined) pickCommand(command);
        return;
      }
    }

    if (event.key === 'Escape') {
      setDraft('');
      setPaletteOpen(false);
      return;
    }
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      handleSend();
    }
  };

  const handlePaste = (event: ClipboardEvent<HTMLTextAreaElement>): void => {
    const items = event.clipboardData?.items;
    if (items === undefined) return;
    const files: File[] = [];
    for (const item of Array.from(items)) {
      if (item.kind !== 'file' || !item.type.startsWith('image/')) continue;
      const file = item.getAsFile();
      if (file !== null) files.push(file);
    }
    if (files.length === 0) return;
    event.preventDefault();
    addFiles(files);
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>): void => {
    if (!Array.from(event.dataTransfer.types).includes('Files')) return;
    event.preventDefault();
    setIsDragging(true);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>): void => {
    event.preventDefault();
    setIsDragging(false);
    addFiles(Array.from(event.dataTransfer.files));
  };

  return (
    <div className="relative shrink-0 px-4 pb-4">
      <div
        onDragOver={handleDragOver}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={cn(
          'relative mx-auto w-full max-w-3xl rounded-2xl border bg-neutral-900/85 p-2 shadow-2xl shadow-black/40 backdrop-blur-xl transition-colors',
          isDragging ? 'border-indigo-400/70 ring-2 ring-indigo-400/20' : 'border-white/10',
        )}
      >
        {isDragging && (
          <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-2xl bg-indigo-500/10 text-xs font-medium text-indigo-200">
            Drop files to attach
          </div>
        )}

        {showPalette && filtered.length > 0 && (
          <div
            role="listbox"
            aria-label="Slash commands"
            className="absolute bottom-full left-0 mb-2 w-full overflow-hidden rounded-xl border border-white/10 bg-neutral-900/95 shadow-2xl shadow-black/50 backdrop-blur-xl"
          >
            <p className="border-b border-white/10 px-3 py-2 font-mono text-[10px] uppercase tracking-widest text-neutral-500">
              Commands
            </p>
            {filtered.map((command, index) => (
              <button
                key={command.id}
                type="button"
                role="option"
                aria-selected={index === selectedIndex}
                onClick={() => pickCommand(command)}
                className={cn(
                  'flex w-full items-center gap-3 px-3 py-2 text-left transition-colors',
                  index === selectedIndex ? 'bg-white/10' : 'hover:bg-white/5',
                )}
              >
                <span className="font-mono text-xs text-indigo-300">{command.label}</span>
                <span className="truncate text-xs text-neutral-500">{command.description}</span>
              </button>
            ))}
          </div>
        )}

        {attachments.length > 0 && (
          <div role="list" aria-label="Attachments" className="flex flex-wrap gap-2 px-1 pb-1 pt-1">
            {attachments.map((attachment) => (
              <div
                key={attachment.id}
                role="listitem"
                className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 py-1 pl-1 pr-1.5"
              >
                {attachment.type === 'image' && safeAttachmentUrl(attachment.url) !== null ? (
                  <img
                    src={safeAttachmentUrl(attachment.url) ?? undefined}
                    alt={attachment.name}
                    className="size-8 rounded object-cover"
                  />
                ) : (
                  <span className="flex size-8 items-center justify-center rounded bg-white/5 text-neutral-400">
                    <Paperclip className="size-3.5" aria-hidden="true" />
                  </span>
                )}
                <span className="max-w-32 truncate text-[11px] text-neutral-300">{attachment.name}</span>
                {attachment.size !== undefined && (
                  <span className="font-mono text-[10px] text-neutral-600">
                    {formatAttachmentSize(attachment.size)}
                  </span>
                )}
                <button
                  type="button"
                  aria-label={`Remove ${attachment.name}`}
                  title="Remove attachment"
                  onClick={() => removeAttachment(attachment.id)}
                  className="flex size-5 items-center justify-center rounded text-neutral-500 transition-colors hover:bg-white/10 hover:text-neutral-100 focus-visible:outline-2 focus-visible:outline-indigo-400"
                >
                  <X className="size-3" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="flex items-end gap-2">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            aria-label="File picker"
            className="hidden"
            onChange={(event) => {
              addFiles(Array.from(event.target.files ?? []));
              event.target.value = '';
            }}
          />
          <button
            type="button"
            aria-label="Attach files"
            title="Attach files or paste an image"
            onClick={() => fileInputRef.current?.click()}
            className="flex size-9 shrink-0 items-center justify-center rounded-xl text-neutral-500 transition-colors hover:bg-white/5 hover:text-neutral-200 focus-visible:outline-2 focus-visible:outline-indigo-400"
          >
            <Paperclip className="size-4" aria-hidden="true" />
          </button>
          <textarea
            ref={textareaRef}
            aria-label="Message input"
            rows={1}
            placeholder="Ask anything, type / for commands, or drop a file"
            value={draft}
            onChange={(event) => {
              const value = event.target.value;
              setDraft(value);
              setActiveIndex(0);
              setPaletteOpen(value.startsWith('/'));
            }}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            className="max-h-48 min-h-10 flex-1 resize-none overflow-hidden bg-transparent px-1 py-2 text-sm leading-6 text-neutral-100 outline-none placeholder:text-neutral-600"
          />

          {isStreaming ? (
            <button
              type="button"
              aria-label="Stop generating"
              onClick={onStop}
              className="flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 text-xs font-medium text-neutral-200 transition-colors hover:bg-white/10"
            >
              <Square className="size-3" aria-hidden="true" />
              Stop
            </button>
          ) : (
            <button
              type="button"
              aria-label="Send message"
              onClick={handleSend}
              disabled={draft.trim() === '' && attachments.length === 0}
              className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-indigo-500 text-white transition-colors hover:bg-indigo-400 disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-neutral-600"
            >
              <ArrowUp className="size-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex items-center justify-between px-3 pt-1 text-[10px] text-neutral-600">
          <span>Enter to send · Shift+Enter for newline · drop or paste images</span>
          <span className="flex items-center gap-1">
            <Command className="size-3" aria-hidden="true" />/ for commands
          </span>
        </div>
      </div>
    </div>
  );
}
