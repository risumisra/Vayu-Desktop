import type { VayuConfig } from '../types';
import { normalizePlainFont } from '../core/plainFonts';
import { shouldFilterMessage } from '../core/regexFilter';
import { extractEmojiIdFromUrl } from '../core/customEmoji';
import { tauriBridge } from '../core/tauriBridge';
import { lockStore } from '../state/lockStore';
import { applyDecoyFilter } from './decoyController';
import { syncViewOnceButtons } from './viewOnceController';

function extractActiveChatId(): string | null {
  const hash = window.location.hash;
  if (hash && hash.length > 1) {
    const cleaned = hash.slice(1).split('?')[0].trim();
    if (/^-?\d+$/.test(cleaned)) {
      return cleaned;
    }
  }
  const activeItem = document.querySelector<HTMLElement>('.ListItem.Chat.selected a, .ListItem.Chat.selected');
  const href = activeItem?.getAttribute('href') || activeItem?.dataset?.peerId || '';
  const match = href.match(/-?\d+/);
  return match ? match[0] : null;
}

function maskLockedAndHiddenChats(cfg: VayuConfig, hiddenUnlocked: boolean): void {
  const items = document.querySelectorAll<HTMLElement>('.ListItem.Chat');
  for (const item of Array.from(items)) {
    const anchor = item.querySelector<HTMLAnchorElement>('a[href]');
    const href = anchor?.getAttribute('href') || item.dataset.peerId || '';
    const match = href.match(/-?\d+/);
    if (!match) {
      continue;
    }
    const chatId = match[0];
    const isHidden = cfg.hiddenChatIds.includes(chatId);
    const isLocked = cfg.lockedChatIds.includes(chatId);
    const snoozeUntil = cfg.snoozedChats[chatId] ?? 0;
    const isSnoozed = snoozeUntil > Date.now();

    if ((isHidden && !hiddenUnlocked) || isSnoozed) {
      item.style.display = 'none';
    } else {
      item.style.display = '';
    }

    if (isLocked && cfg.maskLockedChatPreviews) {
      const subtitle = item.querySelector<HTMLElement>('.last-message');
      if (subtitle && subtitle.textContent !== 'Locked chat') {
        subtitle.dataset.vayuOriginalPreview = subtitle.textContent ?? '';
        subtitle.textContent = 'Locked chat';
      }
    } else {
      const subtitle = item.querySelector<HTMLElement>('.last-message');
      if (subtitle && subtitle.dataset.vayuOriginalPreview !== undefined) {
        subtitle.textContent = subtitle.dataset.vayuOriginalPreview;
        delete subtitle.dataset.vayuOriginalPreview;
      }
    }
  }
}

function applyPlainFontsAndFilters(cfg: VayuConfig): void {
  if (cfg.plainFontsNames) {
    const names = document.querySelectorAll<HTMLElement>('.ListItem.Chat .title .fullName, .MiddleHeader .fullName');
    for (const el of Array.from(names)) {
      const current = el.textContent ?? '';
      const next = normalizePlainFont(current, cfg, true);
      if (next !== current) {
        el.textContent = next;
      }
    }
  }

  if (cfg.plainFontsMessages || cfg.regexMessageFiltersEnabled) {
    const msgs = document.querySelectorAll<HTMLElement>('.Message .text-content');
    for (const el of Array.from(msgs)) {
      const current = el.textContent ?? '';
      const parentMsg = el.closest<HTMLElement>('.Message');
      if (parentMsg && shouldFilterMessage(current, cfg.regexMessageFilters, cfg.regexMessageFiltersEnabled)) {
        parentMsg.style.display = 'none';
        continue;
      }
      if (cfg.plainFontsMessages && cfg.plainFontsScope === 0) {
        const next = normalizePlainFont(current, cfg, false);
        if (next !== current && el.childElementCount === 0) {
          el.textContent = next;
        }
      }
    }
  }
}

function interceptVayuEmojiLinks(cfg: VayuConfig): void {
  if (!cfg.customEmojisEnabled) {
    return;
  }
  const links = document.querySelectorAll<HTMLAnchorElement>('a[href^="https://vayu.barbarik.dev/e/"]');
  for (const link of Array.from(links)) {
    if (link.dataset.vayuEmojiBound === '1') {
      continue;
    }
    const id = extractEmojiIdFromUrl(link.getAttribute('href') || '');
    if (!id) {
      continue;
    }
    link.dataset.vayuEmojiBound = '1';
    link.dataset.vayuEmojiId = id;
    link.classList.add('vayu-custom-emoji-inline');
    link.addEventListener('click', (evt) => {
      evt.preventDefault();
      evt.stopPropagation();
      window.dispatchEvent(new CustomEvent('vayu:emoji-clicked', { detail: { documentId: id } }));
    });
  }
}

function installUpstreamHooks(getConfig: () => VayuConfig): void {
  const win = window as unknown as {
    __VAYU_HOOKS__?: {
      onMessagesDeleted: (chatId: string, messageIds: number[], snapshots?: Array<{ id: number; sender?: string; text?: string; mediaType?: string }>) => void;
      onMessageEdited: (chatId: string, messageId: number, previousText: string, newText: string) => void;
      onNotification: (chatId: string, title: string, body: string) => void;
      onChatActivity: (chatId: string) => void;
    };
  };

  win.__VAYU_HOOKS__ = {
    onMessagesDeleted: (chatId, messageIds, snapshots = []) => {
      const cfg = getConfig();
      if (!cfg.keepDeletedMessages) {
        return;
      }
      for (const id of messageIds) {
        const snap = snapshots.find((s) => s.id === id);
        void tauriBridge.saveDeletedMessage(
          chatId,
          id,
          snap?.sender ?? '',
          snap?.text ?? '',
          snap?.mediaType ?? '',
        );
        const domMsg = document.querySelector<HTMLElement>(`.Message[data-message-id="${id}"] .MessageMeta`);
        if (domMsg && !domMsg.querySelector('.vayu-badge-deleted')) {
          const badge = document.createElement('span');
          badge.className = 'vayu-badge-deleted';
          badge.textContent = 'deleted';
          domMsg.appendChild(badge);
        }
      }
    },
    onMessageEdited: (chatId, messageId, previousText, newText) => {
      const cfg = getConfig();
      if (!cfg.keepEditedHistory || previousText === newText) {
        return;
      }
      void tauriBridge.saveEditHistory(chatId, messageId, previousText, newText);
      const domMsg = document.querySelector<HTMLElement>(`.Message[data-message-id="${messageId}"] .MessageMeta`);
      if (domMsg && !domMsg.querySelector('.vayu-badge-edited')) {
        const badge = document.createElement('span');
        badge.className = 'vayu-badge-edited';
        badge.textContent = 'edited';
        domMsg.appendChild(badge);
      }
    },
    onNotification: (chatId, title, body) => {
      void tauriBridge.sendNativeNotification(chatId, title, body);
    },
    onChatActivity: (chatId) => {
      void tauriBridge.recordChatActivity(chatId);
    },
  };
}

export function startDomBridge(
  getConfig: () => VayuConfig,
  onToast: (message: string) => void,
  onActiveChatLocked: (chatId: string) => void,
): () => void {
  installUpstreamHooks(getConfig);

  let rafPending = false;
  const runPass = () => {
    rafPending = false;
    const cfg = getConfig();
    const activeChatId = extractActiveChatId();
    document.body.classList.toggle('vayu-has-chat-list', Boolean(document.querySelector('#LeftColumn')));
    document.body.classList.toggle('vayu-chat-open', Boolean(activeChatId));
    lockStore.setActiveChat(activeChatId);
    const snap = lockStore.getSnapshot();

    maskLockedAndHiddenChats(cfg, snap.hiddenUnlocked);
    applyPlainFontsAndFilters(cfg);
    interceptVayuEmojiLinks(cfg);
    syncViewOnceButtons(cfg.quietViewOnce, onToast);

    if (activeChatId && cfg.lockedChatIds.includes(activeChatId)) {
      const grant = lockStore.getGrant(activeChatId);
      if (grant === 'locked') {
        applyDecoyFilter(false, cfg.decoyVisibleRecentMessages);
        onActiveChatLocked(activeChatId);
      } else if (grant === 'decoy') {
        applyDecoyFilter(true, cfg.decoyVisibleRecentMessages);
      } else {
        applyDecoyFilter(false, cfg.decoyVisibleRecentMessages);
      }
    } else {
      applyDecoyFilter(false, cfg.decoyVisibleRecentMessages);
    }
  };

  const schedulePass = () => {
    if (rafPending) {
      return;
    }
    rafPending = true;
    window.requestAnimationFrame(runPass);
  };

  const observer = new MutationObserver(schedulePass);
  observer.observe(document.body, { childList: true, subtree: true });
  window.addEventListener('hashchange', schedulePass);

  let avatarClicks = 0;
  let avatarTimer: number | null = null;
  let headerClicks = 0;
  let headerTimer: number | null = null;

  const onHeaderClick = (evt: MouseEvent) => {
    const cfg = getConfig();
    const target = evt.target as HTMLElement | null;
    if (!target) {
      return;
    }
    if (cfg.panicTripleTapAvatar && target.closest('.LeftMainHeader .Avatar, .MiddleHeader .Avatar')) {
      avatarClicks += 1;
      if (avatarTimer !== null) {
        window.clearTimeout(avatarTimer);
      }
      avatarTimer = window.setTimeout(() => {
        avatarClicks = 0;
      }, 650);
      if (avatarClicks >= 3) {
        avatarClicks = 0;
        triggerConfiguredPanic(cfg);
      }
      return;
    }
    if (cfg.panicDoubleTapHeader && target.closest('.MiddleHeader')) {
      headerClicks += 1;
      if (headerTimer !== null) {
        window.clearTimeout(headerTimer);
      }
      headerTimer = window.setTimeout(() => {
        headerClicks = 0;
      }, 450);
      if (headerClicks >= 2) {
        headerClicks = 0;
        triggerConfiguredPanic(cfg);
      }
    }
  };

  document.addEventListener('click', onHeaderClick, true);
  schedulePass();

  return () => {
    observer.disconnect();
    window.removeEventListener('hashchange', schedulePass);
    document.removeEventListener('click', onHeaderClick, true);
  };
}

export function triggerConfiguredPanic(cfg: VayuConfig): void {
  if (cfg.panicAction === 2) {
    void tauriBridge.quitApp();
  } else if (cfg.panicAction === 1) {
    lockStore.relockAll();
    void tauriBridge.hideToTray();
  } else {
    lockStore.triggerPanic(true);
  }
}
