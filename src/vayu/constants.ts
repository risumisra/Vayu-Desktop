import type { VayuConfig } from './types';

export const VAYU_DISPLAY_NAME = 'Vayu';
export const VAYU_DISPLAY_VERSION = '03.02.48';
export const VAYU_FOOTER_TEXT = 'Vayu 03.02.48';
export const VAYU_PROTOCOL_BASELINE = '13.2.2';

export const VAYU_LINKS = {
  github: 'https://github.com/risumisra/Vayu-Desktop',
  website: 'https://vayu.barbarik.dev',
  channel: 'https://t.me/vayugramofficial',
  license: 'https://github.com/risumisra/Vayu-Desktop/blob/main/LICENSE',
  emojiPrefix: 'https://vayu.barbarik.dev/e/',
} as const;

export const VAYU_DEFAULT_CONFIG: VayuConfig = {
  defaultThemeSeeded: true,
  themeMode: 2,
  themeAccentPreset: 0,
  customWallpaper: '#000000',
  autoNightDisabled: true,
  bottomTabDisplayMode: 0,
  showContactsTab: true,
  chatLockPinMode: 0,
  unifiedRealPinHash: '',
  unifiedDecoyPinHash: '',
  perChatRealPinHashes: {},
  perChatDecoyPinHashes: {},
  lockedChatIds: [],
  hiddenChatIds: [],
  windowsHelloEnabled: true,
  maskLockedChatPreviews: false,
  enableDecoyPin: false,
  decoyPinAction: 0,
  decoyVisibleRecentMessages: 1,
  keepDecoySentMessages: true,
  autoRelockIdleMinutes: 5,
  screenCaptureShield: true,
  quietViewOnce: false,
  readReceiptMode: 0,
  stayOffline: false,
  pulseOnlineScheduler: false,
  pulseWindowStartHour: 9,
  pulseWindowEndHour: 22,
  pulseIntervalMinutes: 30,
  hideTypingAndRecording: false,
  hideStoryViews: false,
  keepDeletedMessages: true,
  keepEditedHistory: true,
  saveTtlSecretMedia: true,
  localTelegramPremium: false,
  regexMessageFiltersEnabled: false,
  regexMessageFilters: [],
  allowCopyAndSaveMedia: false,
  allowForwardingCleanCopy: false,
  allowProtectedScreenshots: false,
  allowSecretChatScreenshots: false,
  plainFontsScope: 0,
  plainFontsNames: false,
  plainFontsMessages: false,
  stripEmojisFromNames: false,
  stripExtraSpaces: false,
  stripExtraSigns: false,
  aggressiveLookalikeFilter: false,
  wrongChatGuardIds: [],
  snoozedChats: {},
  panicTripleTapAvatar: false,
  panicDoubleTapHeader: false,
  panicShakeEnabled: false,
  panicShakeSensitivity: 15.0,
  panicAction: 0,
  richFormattingWithoutPremium: true,
  customEmojisEnabled: true,
  localEmojiStatusDocId: '0',
  idleChatMemoryEviction: true,
  sendMessageFlyAnimation: true,
  autoCheckUpdates: true,
  anonymousUsageStats: true,
  crashReportsEnabled: true,
  minimizeToTray: true,
  launchMinimized: false,
};

export const PURE_BLACK_TOKENS = {
  canvas: '#000000',
  card: '#0D0D10',
  cardBorder: '#19191D',
  divider: '#18181C',
  bubbleIn: '#121215',
  bubbleInBorder: '#222226',
  bubbleOut: '#242429',
  bubbleOutBorder: '#38383F',
  servicePill: '#141418',
  surfaceElevated: '#161619',
  replyBg: '#1B1B20',
  reactionBg: '#18181B',
  reactionActive: '#2E2E34',
  pillActive: '#24242A',
  trackOff: '#1A1A1E',
  monoTrackOff: '#52525B',
  textPrimary: '#F5F5F7',
  textIn: '#F4F4F5',
  textOut: '#FFFFFF',
  textBright: '#D4D4D8',
  readTick: '#E4E4E7',
  mediaLabel: '#A1A1AA',
  textSecondary: '#8E8E93',
  textMuted: '#71717A',
  monoWhite: '#FFFFFF',
  monoBlack: '#000000',
} as const;

export const DARK_MODE_TOKENS = {
  background: '#0A0A0B',
  surface: '#141416',
  border: '#27272A',
} as const;

export const ACCENT_HEX: Record<number, string> = {
  0: '#FFFFFF',
  1: '#14B8A6',
  2: '#94A3B8',
};

export const DECOY_PROFILE_TABS = [
  'Media',
  'Files',
  'Links',
  'Voice',
  'Music',
  'GIFs',
  'Shared Groups',
] as const;

export const VAYU_USAGE_STATS_SUBTITLE =
  'Sends random install ID, app version, Windows platform, and feature toggles to help improve Vayu. No Telegram IDs, phone numbers, usernames, or messages.';
