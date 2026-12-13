/**
 * Public entry point for the ChatFork UI registry.
 *
 * Import from here instead of reaching into individual files: the registry ships
 * these paths as-is and internal file layout may evolve between releases.
 */

export { ArenaCompare, type ArenaCompareProps } from './arena-compare';
export { ArtifactCard, type ArtifactCardProps } from './artifact-card';
export { ArtifactPanel, type ArtifactPanelProps } from './artifact-panel';
export { ArtifactSandbox, type ArtifactSandboxProps } from './artifact-sandbox';
export { BranchSwitcher, type BranchSwitcherProps } from './branch-switcher';
export { BranchTreeModal, type BranchTreeModalProps } from './branch-tree-modal';
export { ChatWorkspace, type ChatWorkspaceProps } from './chat-workspace';
export { CodeViewer, type CodeViewerProps } from './code-viewer';
export {
  ConversationSidebar,
  type ConversationSidebarProps,
  type ConversationSummary,
} from './conversation-sidebar';
export { DiffViewer, type DiffViewerProps } from './diff-viewer';
export { MarkdownView, type MarkdownViewProps } from './markdown-view';
export { MessageBubble, type MessageBubbleProps } from './message-bubble';
export { PromptInput, type PromptInputProps } from './prompt-input';
export { ReasoningBlock, type ReasoningBlockProps } from './reasoning-block';
export { SettingsModal, type SettingsModalProps } from './settings-modal';
export { ThemeCustomizer, type ThemeCustomizerProps } from './theme-customizer';

export {
  useChatTree,
  createEmptyTree,
  type MessageUpdate,
  type UseChatTreeOptions,
  type UseChatTreeResult,
} from '../../hooks/use-chat-tree';
export { useAccentTheme, type AccentTheme } from '../../hooks/use-accent-theme';
export { useColorMode, type ColorModeController } from '../../hooks/use-color-mode';
export { useMediaQuery } from '../../hooks/use-media-query';
export { useIsDesktop } from '../../hooks/use-is-desktop';
export { useChatSettings, type ChatSettingsController } from '../../hooks/use-chat-settings';
export {
  CHAT_MODELS,
  CHAT_SETTINGS_KEY,
  DEFAULT_CHAT_SETTINGS,
  clearChatLocalHistory,
  loadChatSettings,
  normalizeChatSettings,
  saveChatSettings,
  type ChatSettings,
} from '../../lib/chat-settings';
export {
  COLOR_MODE_ATTRIBUTE,
  COLOR_MODE_KEY,
  LIGHT_PREFERENCE_QUERY,
  loadColorMode,
  parseColorMode,
  saveColorMode,
  systemPrefersLight,
  type ColorMode,
} from '../../lib/color-mode';
export {
  createLocalStorageAdapter,
  createMemoryAdapter,
  createRestApiAdapter,
  isChatTreeState,
  type ChatStorageAdapter,
  type LocalStorageAdapter,
  type MemoryAdapterOptions,
  type MemoryStorageAdapter,
  type RestApiAdapterOptions,
  type RestApiStorageAdapter,
  type StorageFetch,
  type StorageResponse,
} from '../../lib/adapters/storage-adapter';
export {
  ARTIFACT_TYPE_LABEL,
  SANDBOX_ERROR_MESSAGE_TYPE,
  SANDBOX_RUNTIME_TIMEOUT_MESSAGE,
  buildReactSrcDoc,
  getDefaultTab,
  getArtifactFiles,
  getDefaultTabForArtifact,
  getFileArtifactType,
  getFileExtension,
  getFileLanguage,
  getFileMimeType,
  getFileName,
  getMimeType,
  isLiveCodeArtifact,
  isSandboxErrorMessage,
  sanitizeFilePath,
  toFileArtifact,
  type ArtifactTab,
  type SandboxErrorMessage,
} from '../../lib/artifact-utils';
export { applyArtifactPatch, revisionArtifact } from '../../lib/artifact-history';
export { createZip } from '../../lib/zip';
export { buildShareUrl, decodeTreeFromHash, encodeTreeToHash } from '../../lib/url-share';
export {
  attachmentFromFile,
  formatAttachmentSize,
  safeAttachmentUrl,
  safeMediaAttachmentUrl,
} from '../../lib/attachment-utils';
export { formatReasoningDuration } from '../../lib/reasoning-utils';
export { formatConversationTime } from '../../lib/conversation-utils';
export {
  ACCENT_PRESETS,
  ACCENT_SHADES,
  DEFAULT_ACCENT_ID,
  accentProperties,
  buildAccentSnippet,
  getAccentPreset,
  type AccentPreset,
  type AccentPresetId,
  type AccentShade,
} from '../../lib/accent-presets';

export type {
  Artifact,
  ArtifactFile,
  ArtifactType,
  Attachment,
  BranchInfo,
  ChatNode,
  ChatNodeMetadata,
  ChatTreeState,
  MessageRole,
  MessageStatus,
} from '../../types/chat';
