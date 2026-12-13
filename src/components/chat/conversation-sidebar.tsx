import { MessageSquarePlus, PanelLeftClose, PanelLeftOpen, Trash2 } from 'lucide-react';
import { formatConversationTime } from '../../lib/conversation-utils';
import { cn } from '../../lib/utils';

export interface ConversationSummary {
  id: string;
  title: string;
  preview?: string | undefined;
  /** Epoch milliseconds, used for the compact relative timestamp. */
  updatedAt?: number | undefined;
}

export interface ConversationSidebarProps {
  conversations: readonly ConversationSummary[];
  activeId?: string | null | undefined;
  isOpen: boolean;
  onToggle: () => void;
  onSelect: (id: string) => void;
  onNew: () => void;
  onDelete?: ((id: string) => void) | undefined;
  className?: string | undefined;
}

/** Collapsible thread list: New Chat, active highlight and optional delete action. */
export function ConversationSidebar({
  conversations,
  activeId,
  isOpen,
  onToggle,
  onSelect,
  onNew,
  onDelete,
  className,
}: ConversationSidebarProps) {
  return (
    <aside
      aria-label="Conversation history"
      className={cn(
        'flex shrink-0 flex-col overflow-hidden border-r border-white/10 bg-neutral-950/60 transition-[width] duration-300 ease-in-out',
        isOpen ? 'w-60' : 'w-12',
        className,
      )}
    >
      <div className={cn('flex h-12 shrink-0 items-center gap-1 px-2', isOpen ? 'justify-between' : 'justify-center')}>
        {isOpen && <span className="text-[11px] font-semibold uppercase tracking-widest text-neutral-500">Chats</span>}
        <button
          type="button"
          aria-label={isOpen ? 'Collapse conversations' : 'Expand conversations'}
          aria-expanded={isOpen}
          title={isOpen ? 'Collapse sidebar' : 'Expand sidebar'}
          onClick={onToggle}
          className="flex size-8 items-center justify-center rounded-lg text-neutral-400 transition-colors hover:bg-white/5 hover:text-neutral-100 focus-visible:outline-2 focus-visible:outline-indigo-400"
        >
          {isOpen ? <PanelLeftClose className="size-4" aria-hidden="true" /> : <PanelLeftOpen className="size-4" aria-hidden="true" />}
        </button>
      </div>

      <div className={cn('px-2 pb-2', !isOpen && 'flex justify-center')}>
        <button
          type="button"
          aria-label="New chat"
          title="New chat"
          onClick={onNew}
          className={cn(
            'flex h-9 items-center justify-center gap-2 rounded-lg border border-indigo-400/25 bg-indigo-500/10 text-xs font-medium text-indigo-200 transition-colors hover:bg-indigo-500/20 focus-visible:outline-2 focus-visible:outline-indigo-400',
            isOpen ? 'w-full px-3' : 'size-9',
          )}
        >
          <MessageSquarePlus className="size-4 shrink-0" aria-hidden="true" />
          {isOpen && <span>New Chat</span>}
        </button>
      </div>

      <nav aria-label="Conversations" className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        <ul className="space-y-1">
          {conversations.map((conversation) => {
            const active = conversation.id === activeId;
            return (
              <li key={conversation.id} className="relative">
                <button
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  title={conversation.title}
                  onClick={() => onSelect(conversation.id)}
                  className={cn(
                    'w-full rounded-lg px-2.5 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-indigo-400',
                    isOpen ? 'pr-8' : 'flex justify-center px-1',
                    active ? 'bg-indigo-500/15 text-neutral-100' : 'text-neutral-400 hover:bg-white/5 hover:text-neutral-100',
                  )}
                >
                  {isOpen ? (
                    <>
                      <span className="block truncate text-xs font-medium">{conversation.title}</span>
                      <span className="mt-0.5 flex items-center gap-2 text-[10px] text-neutral-600">
                        <span className="truncate">{conversation.preview ?? 'Empty conversation'}</span>
                        <span className="ml-auto shrink-0 font-mono">{formatConversationTime(conversation.updatedAt)}</span>
                      </span>
                    </>
                  ) : (
                    <span className={cn('flex size-7 items-center justify-center rounded text-[11px] font-semibold', active ? 'bg-indigo-500/25 text-indigo-200' : 'bg-white/5')}>
                      {conversation.title.slice(0, 1).toUpperCase()}
                    </span>
                  )}
                </button>
                {isOpen && onDelete !== undefined && (
                  <button
                    type="button"
                    aria-label={`Delete conversation ${conversation.title}`}
                    title="Delete conversation"
                    onClick={() => onDelete(conversation.id)}
                    className="absolute right-1 top-2 flex size-6 items-center justify-center rounded text-neutral-600 transition-colors hover:bg-rose-500/10 hover:text-rose-300 focus-visible:outline-2 focus-visible:outline-rose-400"
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </nav>
    </aside>
  );
}
