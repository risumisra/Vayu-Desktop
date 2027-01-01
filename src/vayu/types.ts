export type ThemeMode = 0 | 1 | 2;
export type AccentPreset = 0 | 1 | 2;
export type RailDisplayMode = 0 | 1 | 2;
export type ReadReceiptMode = 0 | 1 | 2;
export type PinMode = 0 | 1;
export type DecoyAction = 0 | 1;
export type PanicAction = 0 | 1 | 2;
export type PlainFontsScope = 0 | 1;

export interface VayuConfig {
  defaultThemeSeeded: boolean;
  themeMode: ThemeMode;
  themeAccentPreset: AccentPreset;
  customWallpaper: string;
  autoNightDisabled: boolean;
  bottomTabDisplayMode: RailDisplayMode;
  showContactsTab: boolean;
  chatLockPinMode: PinMode;
  unifiedRealPinHash: string;
  unifiedDecoyPinHash: string;
  perChatRealPinHashes: Record<string, string>;
  perChatDecoyPinHashes: Record<string, string>;
  lockedChatIds: string[];
  hiddenChatIds: string[];
  windowsHelloEnabled: boolean;
  maskLockedChatPreviews: boolean;
  enableDecoyPin: boolean;
  decoyPinAction: DecoyAction;
  decoyVisibleRecentMessages: number;
  keepDecoySentMessages: boolean;
  autoRelockIdleMinutes: number;
  screenCaptureShield: boolean;
  quietViewOnce: boolean;
  readReceiptMode: ReadReceiptMode;
  stayOffline: boolean;
  pulseOnlineScheduler: boolean;
  pulseWindowStartHour: number;
  pulseWindowEndHour: number;
  pulseIntervalMinutes: number;
  hideTypingAndRecording: boolean;
  hideStoryViews: boolean;
  keepDeletedMessages: boolean;
  keepEditedHistory: boolean;
  saveTtlSecretMedia: boolean;
  localTelegramPremium: boolean;
  regexMessageFiltersEnabled: boolean;
  regexMessageFilters: string[];
  allowCopyAndSaveMedia: boolean;
  allowForwardingCleanCopy: boolean;
  allowProtectedScreenshots: boolean;
  allowSecretChatScreenshots: boolean;
  plainFontsScope: PlainFontsScope;
  plainFontsNames: boolean;
  plainFontsMessages: boolean;
  stripEmojisFromNames: boolean;
  stripExtraSpaces: boolean;
  stripExtraSigns: boolean;
  aggressiveLookalikeFilter: boolean;
  wrongChatGuardIds: string[];
  snoozedChats: Record<string, number>;
  panicTripleTapAvatar: boolean;
  panicDoubleTapHeader: boolean;
  panicShakeEnabled: boolean;
  panicShakeSensitivity: number;
  panicAction: PanicAction;
  richFormattingWithoutPremium: boolean;
  customEmojisEnabled: boolean;
  localEmojiStatusDocId: string;
  idleChatMemoryEviction: boolean;
  sendMessageFlyAnimation: boolean;
  autoCheckUpdates: boolean;
  anonymousUsageStats: boolean;
  crashReportsEnabled: boolean;
  minimizeToTray: boolean;
  launchMinimized: boolean;
}

export interface DeletedMessageRecord {
  id: number;
  chatId: string;
  messageId: number;
  senderName: string;
  text: string;
  mediaType: string;
  deletedAt: number;
}

export interface EditHistoryRecord {
  id: number;
  chatId: string;
  messageId: number;
  previousText: string;
  newText: string;
  editedAt: number;
}

export interface DecoyMessageRecord {
  id: number;
  chatId: string;
  text: string;
  createdAt: number;
}

export interface ChatAnalyticsRow {
  chatId: string;
  messageCount: number;
  deletedCount: number;
  editedCount: number;
  lastActivity: number;
}

export interface CrashReport {
  timestamp: number;
  platform: string;
  app_version: string;
  version_code: number;
  android_sdk: number;
  device_model: string;
  thread_name: string;
  exception_class: string;
  exception_message: string;
  stack_trace: string;
}

export interface UpdateCheckResult {
  hasUpdate: boolean;
  currentVersion: string;
  latestVersion: string;
  releaseTag: string;
  releaseUrl: string;
  installerUrl: string;
  installerName: string;
  sha256Url: string;
  expectedSha256: string;
  notes: string;
}

export interface CustomEmojiEntity {
  offset: number;
  length: number;
  documentId: string;
  url?: string;
  local?: boolean;
}

export type ActiveModal =
  | null
  | 'preferences'
  | 'analytics'
  | 'history'
  | 'legal'
  | 'chat-lock'
  | 'hidden-chats'
  | 'quick-switcher'
  | 'crash';

export type RailTab = 'chats' | 'contacts' | 'settings' | 'hidden' | 'analytics';
