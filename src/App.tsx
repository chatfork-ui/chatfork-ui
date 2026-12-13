import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  GitBranch,
  GitFork,
  Moon,
  RotateCcw,
  Settings,
  Share2,
  Sun,
  Terminal,
} from 'lucide-react';
import { ChatWorkspace } from './components/chat/chat-workspace';
import { ConversationSidebar, type ConversationSummary } from './components/chat/conversation-sidebar';
import { ThemeCustomizer } from './components/chat/theme-customizer';
import { useAccentTheme } from './hooks/use-accent-theme';
import { useChatSettings } from './hooks/use-chat-settings';
import { useColorMode } from './hooks/use-color-mode';
import { useSimulatedChat } from './hooks/use-simulated-chat';
import type { AccentPresetId } from './lib/accent-presets';
import type { ChatSettings } from './lib/chat-settings';
import type { ColorMode } from './lib/color-mode';
import { countBranches } from './lib/branch-layout';
import {
  breakPricingComponent,
  buildFixPrompt,
  createSampleAttachment,
  createWelcomeArtifact,
  QUICK_ACTIONS,
  refinePricingComponent,
  refineWelcomeCard,
  SLASH_COMMANDS,
  type QuickAction,
  type SlashCommand,
} from './lib/demo-responses';
import { cn } from './lib/utils';
import { buildShareUrl, decodeTreeFromHash } from './lib/url-share';
import type { ChatNode, ChatTreeState } from './types/chat';

/** Tree-map layout math and modal chrome load only when the map is opened. */
const BranchTreeModal = lazy(() =>
  import('./components/chat/branch-tree-modal').then((module) => ({
    default: module.BranchTreeModal,
  })),
);
const SettingsModal = lazy(() =>
  import('./components/chat/settings-modal').then((module) => ({
    default: module.SettingsModal,
  })),
);

const REGISTRY_URL = 'https://chatfork-ui.github.io/chatfork-ui/r/chatfork-ui.json';
const INSTALL_COMMAND = `npx shadcn@latest add ${REGISTRY_URL}`;
const REPOSITORY_URL = 'https://github.com/chatfork-ui/chatfork-ui';

/** Pure seed so `npm run dev` opens with a real thread and an artifact to explore. */
function createWelcomeState(): ChatTreeState {
  const user: ChatNode = {
    id: 'node_welcome_user',
    parentId: null,
    childrenIds: ['node_welcome_assistant'],
    role: 'user',
    content: 'Show me what ChatFork can do',
    attachments: [createSampleAttachment()],
    createdAt: 1,
    metadata: { status: 'completed' },
  };
  const assistant: ChatNode = {
    id: 'node_welcome_assistant',
    parentId: user.id,
    childrenIds: [],
    role: 'assistant',
    content:
      'Hey! I stream replies and build live artifacts you can open, preview and download. Try /artifact-html, /artifact-svg, /artifact-code or /artifact-markdown — or edit any message to fork the conversation.',
    artifact: createWelcomeArtifact(),
    createdAt: 2,
    metadata: { status: 'completed', model: 'playground-local', tokensPerSecond: 24.5 },
  };

  return {
    nodes: { [user.id]: user, [assistant.id]: assistant },
    rootIds: [user.id],
    activeLeafId: assistant.id,
    activeArtifactId: null,
  };
}

/** Brand icon is inlined because Lucide no longer ships third-party brand marks. */
function GitHubMark() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className="size-4 fill-current">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.6 7.6 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
    </svg>
  );
}

interface TopBarProps {
  isStreaming: boolean;
  onReset: () => void;
  onOpenTreeMap: () => void;
  onOpenSettings: () => void;
  onShare: () => Promise<boolean>;
  branchCount: number;
  accent: AccentPresetId;
  onAccentChange: (id: AccentPresetId) => void;
  colorMode: ColorMode;
  onToggleColorMode: () => void;
}

/** Finished-product chrome: brand, accent picker, install command, repository link and demo reset. */
function TopBar({
  isStreaming,
  onReset,
  onOpenTreeMap,
  onOpenSettings,
  onShare,
  branchCount,
  accent,
  onAccentChange,
  colorMode,
  onToggleColorMode,
}: TopBarProps) {
  const [copied, setCopied] = useState(false);
  const [shared, setShared] = useState(false);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shareTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (copyTimer.current !== null) clearTimeout(copyTimer.current);
      if (shareTimer.current !== null) clearTimeout(shareTimer.current);
    },
    [],
  );

  const handleCopy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(INSTALL_COMMAND);
      setCopied(true);
      if (copyTimer.current !== null) clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  const handleShare = async (): Promise<void> => {
    if (!(await onShare())) return;
    setShared(true);
    if (shareTimer.current !== null) clearTimeout(shareTimer.current);
    shareTimer.current = setTimeout(() => setShared(false), 1600);
  };

  return (
    <header className="flex shrink-0 items-center gap-3 border-b border-white/10 px-4 py-2.5 sm:px-6">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-indigo-400/25 bg-indigo-500/10 text-indigo-300">
        <GitBranch className="size-4" aria-hidden="true" />
      </span>
      <span className="font-mono text-sm font-semibold tracking-tight text-neutral-100">chatfork-ui</span>
      <span className="hidden rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-medium text-neutral-400 sm:inline-flex">
        Interactive Playground
      </span>
      <span className="hidden items-center gap-1.5 text-[11px] text-neutral-500 md:flex">
        <span
          className={cn(
            'size-1.5 rounded-full',
            isStreaming ? 'animate-pulse bg-indigo-300' : 'bg-emerald-400',
          )}
        />
        {isStreaming ? 'Generating' : 'Ready'}
      </span>

      <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
        <ThemeCustomizer value={accent} onChange={onAccentChange} />

        <button
          type="button"
          aria-label={colorMode === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
          title={colorMode === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
          aria-pressed={colorMode === 'light'}
          onClick={onToggleColorMode}
          className="flex size-8 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-neutral-300 transition-colors hover:bg-white/10 hover:text-neutral-100 focus-visible:outline-2 focus-visible:outline-indigo-400"
        >
          {colorMode === 'light' ? (
            <Moon className="size-3.5" aria-hidden="true" />
          ) : (
            <Sun className="size-3.5" aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          aria-label="Chat settings"
          title="Model, prompt, interface and data settings"
          onClick={onOpenSettings}
          className="flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 text-xs font-medium text-neutral-200 transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-indigo-400"
        >
          <Settings className="size-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Settings</span>
        </button>

        <button
          type="button"
          aria-label="Tree Map"
          title="Explore the conversation tree"
          onClick={onOpenTreeMap}
          className="flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 text-xs font-medium text-neutral-200 transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-indigo-400"
        >
          <GitFork className="size-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Tree Map</span>
          <span className="rounded bg-white/10 px-1.5 font-mono text-[10px] text-neutral-400">
            {branchCount}
          </span>
        </button>

        <button
          type="button"
          aria-label="Share conversation"
          title="Copy a link to the current conversation and artifact state"
          onClick={handleShare}
          className="flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 text-xs font-medium text-neutral-200 transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-indigo-400"
        >
          {shared ? (
            <Check className="size-3.5 text-emerald-400" aria-hidden="true" />
          ) : (
            <Share2 className="size-3.5" aria-hidden="true" />
          )}
          <span className="hidden sm:inline">{shared ? 'Copied!' : 'Share'}</span>
        </button>

        <button
          type="button"
          aria-label="Copy install command"
          title={INSTALL_COMMAND}
          onClick={handleCopy}
          className="flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 text-xs font-medium text-neutral-200 transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-indigo-400"
        >
          {copied ? (
            <Check className="size-3.5 text-emerald-400" aria-hidden="true" />
          ) : (
            <Terminal className="size-3.5" aria-hidden="true" />
          )}
          <span className="hidden sm:inline">{copied ? 'Copied!' : 'Install CLI'}</span>
          {!copied && <Copy className="size-3 text-neutral-500" aria-hidden="true" />}
        </button>

        <a
          href={REPOSITORY_URL}
          target="_blank"
          rel="noreferrer noopener"
          aria-label="GitHub repository"
          title="View the repository on GitHub"
          className="flex size-8 items-center justify-center rounded-lg border border-white/10 text-neutral-400 transition-colors hover:bg-white/5 hover:text-neutral-100 focus-visible:outline-2 focus-visible:outline-indigo-400"
        >
          <GitHubMark />
        </a>

        <button
          type="button"
          aria-label="Reset demo"
          title="Reset demo"
          onClick={onReset}
          className="flex h-8 items-center gap-1.5 rounded-lg border border-white/10 px-2.5 text-xs text-neutral-400 transition-colors hover:bg-white/5 hover:text-neutral-100 focus-visible:outline-2 focus-visible:outline-indigo-400"
        >
          <RotateCcw className="size-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Reset Demo</span>
        </button>
      </div>
    </header>
  );
}

interface PlaygroundProps {
  onReset: () => void;
  accent: AccentPresetId;
  onAccentChange: (id: AccentPresetId) => void;
  colorMode: ColorMode;
  onToggleColorMode: () => void;
  settings: ChatSettings;
  onSettingsChange: (patch: Partial<ChatSettings>) => void;
  onClearHistory: () => void;
  initialState?: ChatTreeState | undefined;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  conversations: readonly ConversationSummary[];
  activeConversationId: string;
  onSelectConversation: (id: string) => void;
  onNewChat: () => void;
  onDeleteConversation: (id: string) => void;
}

function Playground({
  onReset,
  accent,
  onAccentChange,
  colorMode,
  onToggleColorMode,
  settings,
  onSettingsChange,
  onClearHistory,
  initialState,
  sidebarOpen,
  onToggleSidebar,
  conversations,
  activeConversationId,
  onSelectConversation,
  onNewChat,
  onDeleteConversation,
}: PlaygroundProps) {
  // Lazy seed: one fresh tree per playground mount, which is how "Reset Demo" works.
  // A decoded share link takes precedence over the default welcome thread.
  const [seed] = useState(() => initialState ?? createWelcomeState());
  const chat = useSimulatedChat(seed, {
    autoOpenArtifacts: settings.autoOpenArtifacts,
    model: settings.model,
  });
  const [treeMapOpen, setTreeMapOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const handleShare = useCallback(async (): Promise<boolean> => {
    try {
      const url = await buildShareUrl(chat.state, window.location.href);
      await navigator.clipboard.writeText(url);
      return true;
    } catch {
      return false;
    }
  }, [chat.state]);

  const handleQuickAction = (action: QuickAction): void => {
    if (action.id === 'refine-theme') {
      const target = Object.values(chat.state.nodes).find(
        (node) => node.artifact?.title === 'WelcomeCard.html',
      );
      if (target?.artifact === undefined) return;
      chat.updateArtifactWithHistory(target.id, refineWelcomeCard(target.artifact.version));
      if (settings.autoOpenArtifacts) chat.setActiveArtifact(target.artifact.id);
      return;
    }

    if (action.id === 'refine-component' || action.id === 'break-component') {
      const target = Object.values(chat.state.nodes).find(
        (node) => node.artifact?.language === 'tsx',
      );
      if (target?.artifact === undefined) {
        chat.sendMessage('/artifact-code');
        return;
      }
      const nextContent =
        action.id === 'refine-component'
          ? refinePricingComponent(target.artifact.version)
          : breakPricingComponent();
      chat.updateArtifactWithHistory(target.id, nextContent, 'PricingCard.tsx');
      if (settings.autoOpenArtifacts) chat.setActiveArtifact(target.artifact.id);
    }
  };

  return (
    <>
      <ChatWorkspace
        sidebar={
          <ConversationSidebar
            conversations={conversations}
            activeId={activeConversationId}
            isOpen={sidebarOpen}
            onToggle={onToggleSidebar}
            onSelect={onSelectConversation}
            onNew={onNewChat}
            onDelete={onDeleteConversation}
          />
        }
        header={
          <TopBar
            isStreaming={chat.isStreaming}
            onReset={onReset}
            onOpenTreeMap={() => setTreeMapOpen(true)}
            onOpenSettings={() => setSettingsOpen(true)}
            onShare={handleShare}
            branchCount={countBranches(chat.state)}
            accent={accent}
            onAccentChange={onAccentChange}
            colorMode={colorMode}
            onToggleColorMode={onToggleColorMode}
          />
        }
        thread={chat.activeThread}
        activeArtifact={chat.activeArtifact}
        getBranchInfo={chat.getBranchInfo}
        isStreaming={chat.isStreaming}
        onSend={chat.sendMessage}
        onStop={chat.stopGenerating}
        onSelectArtifact={chat.setActiveArtifact}
        onCloseArtifact={() => chat.setActiveArtifact(null)}
        onEditAndBranch={chat.editAndBranch}
        onSwitchBranch={chat.switchBranch}
        getNode={(nodeId) => chat.state.nodes[nodeId]}
        onPickWinner={chat.setActiveLeaf}
        showTokenMetrics={settings.showTokenMetrics}
        commands={SLASH_COMMANDS}
        onCommand={(command: SlashCommand) => chat.sendMessage(command.prompt)}
        quickActions={QUICK_ACTIONS}
        onQuickAction={handleQuickAction}
        initialAttachments={[createSampleAttachment()]}
        onFixError={(message) => chat.sendMessage(buildFixPrompt(message))}
      />
      {treeMapOpen && (
        <Suspense fallback={null}>
          <BranchTreeModal
            state={chat.state}
            activeThread={chat.activeThread}
            isOpen={treeMapOpen}
            onClose={() => setTreeMapOpen(false)}
            exportJson={chat.exportTreeJson()}
            onSelectNode={(nodeId) => {
              chat.setActiveLeaf(nodeId);
              setTreeMapOpen(false);
            }}
          />
        </Suspense>
      )}
      {settingsOpen && (
        <Suspense fallback={null}>
          <SettingsModal
            isOpen={settingsOpen}
            onClose={() => setSettingsOpen(false)}
            settings={settings}
            onChange={onSettingsChange}
            onClearHistory={onClearHistory}
          />
        </Suspense>
      )}
    </>
  );
}

const INITIAL_CONVERSATIONS: readonly ConversationSummary[] = [
  {
    id: 'demo-current',
    title: 'Playground tour',
    preview: 'Show me what ChatFork can do',
    updatedAt: Date.now(),
  },
  {
    id: 'demo-artifacts',
    title: 'Live React artifacts',
    preview: 'Compile a pricing card',
    updatedAt: Date.now() - 3_600_000,
  },
  {
    id: 'demo-branching',
    title: 'Branching & diffs',
    preview: 'Explain how branching works',
    updatedAt: Date.now() - 86_400_000,
  },
];

export function App() {
  const [session, setSession] = useState(0);
  const [sharedState, setSharedState] = useState<ChatTreeState | null>(null);
  // Owned above the keyed playground so "Reset Demo" keeps theme preferences.
  const colorMode = useColorMode();
  const accent = useAccentTheme(colorMode.mode);
  // Preferences live here too, so clearing history and resetting never lose them.
  const { settings, update: updateSettings, clearHistory } = useChatSettings();
  // Thread list lives above the keyed playground so switching chats keeps the list.
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [conversations, setConversations] = useState<ConversationSummary[]>(() => [
    ...INITIAL_CONVERSATIONS,
  ]);
  const [activeConversationId, setActiveConversationId] = useState('demo-current');

  // A shared link is decoded once after mount; a valid tree replaces the seed via
  // the keyed remount below. Invalid hashes are ignored without disturbing the demo.
  useEffect(() => {
    let active = true;
    void decodeTreeFromHash(window.location.hash).then((decoded) => {
      if (active && decoded !== null) setSharedState(decoded);
    });
    return () => {
      active = false;
    };
  }, []);

  const resetPlayground = useCallback((): void => {
    setSharedState(null);
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    setSession((value) => value + 1);
  }, []);

  const handleClearHistory = useCallback((): void => {
    clearHistory();
    setConversations([...INITIAL_CONVERSATIONS]);
    setActiveConversationId('demo-current');
    resetPlayground();
  }, [clearHistory, resetPlayground]);

  const handleNewChat = useCallback((): void => {
    const id = `demo-chat-${Date.now().toString(36)}`;
    setConversations((current) => [
      { id, title: 'New chat', preview: 'Empty conversation', updatedAt: Date.now() },
      ...current,
    ]);
    setActiveConversationId(id);
    resetPlayground();
  }, [resetPlayground]);

  const handleSelectConversation = useCallback(
    (id: string): void => {
      setActiveConversationId(id);
      setSidebarOpen(true);
      if (id !== activeConversationId) resetPlayground();
    },
    [activeConversationId, resetPlayground],
  );

  const handleDeleteConversation = useCallback(
    (id: string): void => {
      setConversations((current) => current.filter((item) => item.id !== id));
      if (id === activeConversationId) resetPlayground();
    },
    [activeConversationId, resetPlayground],
  );

  return (
    <Playground
      key={`${session}-${sharedState === null ? 'seed' : 'shared'}`}
      accent={accent.presetId}
      onAccentChange={accent.setPresetId}
      colorMode={colorMode.mode}
      onToggleColorMode={colorMode.toggle}
      settings={settings}
      onSettingsChange={updateSettings}
      onClearHistory={handleClearHistory}
      onReset={resetPlayground}
      initialState={sharedState ?? undefined}
      sidebarOpen={sidebarOpen}
      onToggleSidebar={() => setSidebarOpen((open) => !open)}
      conversations={conversations}
      activeConversationId={activeConversationId}
      onSelectConversation={handleSelectConversation}
      onNewChat={handleNewChat}
      onDeleteConversation={handleDeleteConversation}
    />
  );
}
