import type { VayuConfig } from '../types';
import { ACCENT_HEX, DARK_MODE_TOKENS, PURE_BLACK_TOKENS } from '../constants';

const THEME_STORAGE_KEY = 'vayu-theme-locked';

export function applyVayuTheme(cfg: VayuConfig): void {
  const root = document.documentElement;
  const accent = ACCENT_HEX[cfg.themeAccentPreset] ?? '#FFFFFF';
  const modeName = cfg.themeMode === 2 ? 'pure-black' : cfg.themeMode === 1 ? 'dark' : 'light';
  const railWidth = cfg.bottomTabDisplayMode === 1 ? '56px' : cfg.bottomTabDisplayMode === 2 ? '84px' : '76px';

  root.dataset.vayuTheme = modeName;
  root.dataset.vayuRailMode = String(cfg.bottomTabDisplayMode);
  root.style.setProperty('--vayu-rail-width', railWidth);
  root.style.setProperty('--vayu-accent', cfg.themeMode === 0 ? '#3390EC' : accent);

  if (cfg.themeMode === 2) {
    root.classList.add('theme-dark');
    root.classList.remove('theme-light');
    root.style.setProperty('--color-background', PURE_BLACK_TOKENS.canvas);
    root.style.setProperty('--color-background-secondary', PURE_BLACK_TOKENS.canvas);
    root.style.setProperty('--color-background-secondary-accent', PURE_BLACK_TOKENS.card);
    root.style.setProperty('--color-background-sidebar', PURE_BLACK_TOKENS.canvas);
    root.style.setProperty('--color-background-selected', PURE_BLACK_TOKENS.pillActive);
    root.style.setProperty('--color-background-own', PURE_BLACK_TOKENS.bubbleOut);
    root.style.setProperty('--color-background-own-selected', '#2E2E35');
    root.style.setProperty('--color-chat-hover', '#121216');
    root.style.setProperty('--color-chat-active', PURE_BLACK_TOKENS.pillActive);
    root.style.setProperty('--color-item-hover', '#141418');
    root.style.setProperty('--color-item-active', '#1B1B20');
    root.style.setProperty('--color-text', PURE_BLACK_TOKENS.textPrimary);
    root.style.setProperty('--color-text-own', PURE_BLACK_TOKENS.textOut);
    root.style.setProperty('--color-text-secondary', PURE_BLACK_TOKENS.textSecondary);
    root.style.setProperty('--color-text-secondary-own', PURE_BLACK_TOKENS.mediaLabel);
    root.style.setProperty('--color-icon-secondary', PURE_BLACK_TOKENS.textMuted);
    root.style.setProperty('--color-borders', PURE_BLACK_TOKENS.cardBorder);
    root.style.setProperty('--color-borders-input', PURE_BLACK_TOKENS.cardBorder);
    root.style.setProperty('--color-primary', accent);
    root.style.setProperty('--color-primary-shade', PURE_BLACK_TOKENS.textBright);
    root.style.setProperty('--color-message-reaction', PURE_BLACK_TOKENS.reactionBg);
    root.style.setProperty('--color-message-reaction-chosen-hover', PURE_BLACK_TOKENS.reactionActive);
    root.style.setProperty('--color-toast-background', PURE_BLACK_TOKENS.servicePill);
    root.style.setProperty('--vayu-wallpaper', cfg.customWallpaper || PURE_BLACK_TOKENS.canvas);
    root.style.colorScheme = 'dark';
  } else if (cfg.themeMode === 1) {
    root.classList.add('theme-dark');
    root.classList.remove('theme-light');
    root.style.setProperty('--color-background', DARK_MODE_TOKENS.background);
    root.style.setProperty('--color-background-secondary', DARK_MODE_TOKENS.surface);
    root.style.setProperty('--color-background-sidebar', DARK_MODE_TOKENS.background);
    root.style.setProperty('--color-borders', DARK_MODE_TOKENS.border);
    root.style.setProperty('--color-primary', accent);
    root.style.setProperty('--vayu-wallpaper', cfg.customWallpaper || DARK_MODE_TOKENS.background);
    root.style.colorScheme = 'dark';
  } else {
    root.classList.remove('theme-dark');
    root.classList.add('theme-light');
    root.style.removeProperty('--color-background');
    root.style.removeProperty('--color-background-secondary');
    root.style.removeProperty('--color-background-secondary-accent');
    root.style.removeProperty('--color-background-sidebar');
    root.style.removeProperty('--color-background-selected');
    root.style.removeProperty('--color-background-own');
    root.style.removeProperty('--color-background-own-selected');
    root.style.removeProperty('--color-chat-hover');
    root.style.removeProperty('--color-chat-active');
    root.style.removeProperty('--color-item-hover');
    root.style.removeProperty('--color-item-active');
    root.style.removeProperty('--color-text');
    root.style.removeProperty('--color-text-own');
    root.style.removeProperty('--color-text-secondary');
    root.style.removeProperty('--color-text-secondary-own');
    root.style.removeProperty('--color-icon-secondary');
    root.style.removeProperty('--color-borders');
    root.style.removeProperty('--color-borders-input');
    root.style.removeProperty('--color-primary');
    root.style.removeProperty('--color-primary-shade');
    root.style.removeProperty('--color-message-reaction');
    root.style.removeProperty('--color-message-reaction-chosen-hover');
    root.style.removeProperty('--color-toast-background');
    root.style.setProperty('--vayu-wallpaper', cfg.customWallpaper && cfg.customWallpaper !== '#000000' ? cfg.customWallpaper : '#E6EBEE');
    root.style.colorScheme = 'light';
  }

  try {
    localStorage.setItem(THEME_STORAGE_KEY, modeName);
    if (cfg.autoNightDisabled) {
      localStorage.setItem('vayu_auto_night_disabled', '1');
    }
  } catch {}
}

export function publishWorkerConfig(cfg: VayuConfig): void {
  const payload = {
    readReceiptMode: cfg.readReceiptMode,
    stayOffline: cfg.stayOffline,
    hideTypingAndRecording: cfg.hideTypingAndRecording,
    hideStoryViews: cfg.hideStoryViews,
    keepDeletedMessages: cfg.keepDeletedMessages,
    keepEditedHistory: cfg.keepEditedHistory,
    saveTtlSecretMedia: cfg.saveTtlSecretMedia,
    allowCopyAndSaveMedia: cfg.allowCopyAndSaveMedia,
    allowForwardingCleanCopy: cfg.allowForwardingCleanCopy,
    quietViewOnce: cfg.quietViewOnce,
    customEmojisEnabled: cfg.customEmojisEnabled,
    localTelegramPremium: cfg.localTelegramPremium,
    richFormattingWithoutPremium: cfg.richFormattingWithoutPremium,
    lockedChatIds: cfg.lockedChatIds,
    hiddenChatIds: cfg.hiddenChatIds,
  };
  (window as unknown as { __VAYU_WORKER_CONFIG__?: typeof payload }).__VAYU_WORKER_CONFIG__ = payload;
  window.dispatchEvent(new CustomEvent('vayu:config-updated', { detail: payload }));
}
