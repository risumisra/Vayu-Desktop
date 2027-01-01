import { tauriBridge } from '../core/tauriBridge';

export type UnlockGrant = 'locked' | 'real' | 'decoy';

interface LockSnapshot {
  grants: Record<string, UnlockGrant>;
  hiddenUnlocked: boolean;
  panicActive: boolean;
  activeChatId: string | null;
  captureShieldActive: boolean;
}

type Listener = (snapshot: LockSnapshot) => void;

const listeners = new Set<Listener>();
let snapshot: LockSnapshot = {
  grants: {},
  hiddenUnlocked: false,
  panicActive: false,
  activeChatId: null,
  captureShieldActive: false,
};
let lastActivityTs = Date.now();
let idleTimer: number | null = null;
let configuredIdleMinutes = 5;
let captureShieldSetting = true;
let lockedChatIds: string[] = [];

function notify(): void {
  for (const fn of listeners) {
    fn(snapshot);
  }
}

function syncCaptureShield(): void {
  const isLockedOpen =
    snapshot.activeChatId !== null && lockedChatIds.includes(snapshot.activeChatId);
  const shouldShield = captureShieldSetting && isLockedOpen && !snapshot.panicActive;
  if (shouldShield !== snapshot.captureShieldActive) {
    snapshot = { ...snapshot, captureShieldActive: shouldShield };
    void tauriBridge.setCaptureShield(shouldShield);
    notify();
  }
}

export const lockStore = {
  subscribe(fn: Listener): () => void {
    listeners.add(fn);
    fn(snapshot);
    return () => {
      listeners.delete(fn);
    };
  },

  getSnapshot(): LockSnapshot {
    return snapshot;
  },

  configure(lockedIds: string[], idleMinutes: number, shieldEnabled: boolean): void {
    lockedChatIds = lockedIds;
    configuredIdleMinutes = idleMinutes;
    captureShieldSetting = shieldEnabled;
    syncCaptureShield();
    void tauriBridge.updateTrayLockState(lockedIds.length > 0 && Object.keys(snapshot.grants).length === 0);
  },

  setActiveChat(chatId: string | null): void {
    if (snapshot.activeChatId === chatId) {
      return;
    }
    const prev = snapshot.activeChatId;
    const nextGrants = { ...snapshot.grants };
    if (prev && lockedChatIds.includes(prev)) {
      delete nextGrants[prev];
    }
    snapshot = { ...snapshot, activeChatId: chatId, grants: nextGrants };
    syncCaptureShield();
    notify();
  },

  getGrant(chatId: string): UnlockGrant {
    if (!lockedChatIds.includes(chatId)) {
      return 'real';
    }
    return snapshot.grants[chatId] ?? 'locked';
  },

  grantUnlock(chatId: string, mode: 'real' | 'decoy'): void {
    snapshot = {
      ...snapshot,
      grants: { ...snapshot.grants, [chatId]: mode },
      panicActive: false,
    };
    syncCaptureShield();
    void tauriBridge.updateTrayLockState(false);
    notify();
  },

  setHiddenUnlocked(unlocked: boolean): void {
    snapshot = { ...snapshot, hiddenUnlocked: unlocked };
    notify();
  },

  relockAll(): void {
    snapshot = {
      ...snapshot,
      grants: {},
      hiddenUnlocked: false,
    };
    syncCaptureShield();
    void tauriBridge.updateTrayLockState(lockedChatIds.length > 0);
    notify();
  },

  triggerPanic(blurOverlay: boolean): void {
    snapshot = {
      ...snapshot,
      grants: {},
      hiddenUnlocked: false,
      panicActive: blurOverlay,
    };
    void tauriBridge.setCaptureShield(true);
    void tauriBridge.updateTrayLockState(true);
    notify();
  },

  clearPanic(): void {
    snapshot = { ...snapshot, panicActive: false };
    syncCaptureShield();
    notify();
  },

  touchActivity(): void {
    lastActivityTs = Date.now();
  },

  startIdleWatcher(): () => void {
    if (idleTimer !== null) {
      window.clearInterval(idleTimer);
    }
    idleTimer = window.setInterval(() => {
      if (configuredIdleMinutes <= 0) {
        return;
      }
      const hasGrants =
        Object.keys(snapshot.grants).length > 0 || snapshot.hiddenUnlocked;
      if (!hasGrants) {
        return;
      }
      const elapsed = Date.now() - lastActivityTs;
      if (elapsed >= configuredIdleMinutes * 60_000) {
        lockStore.relockAll();
      }
    }, 15_000);

    return () => {
      if (idleTimer !== null) {
        window.clearInterval(idleTimer);
        idleTimer = null;
      }
    };
  },
};
