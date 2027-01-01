import { useCallback, useEffect, useRef, useState, type FC } from 'react';
import type {
  ActiveModal,
  CrashReport,
  RailTab,
  UpdateCheckResult,
  VayuConfig,
} from './types';
import { VAYU_DEFAULT_CONFIG } from './constants';
import { listenEvent, tauriBridge } from './core/tauriBridge';
import { applyVayuTheme, publishWorkerConfig } from './core/themeEngine';
import { lockStore } from './state/lockStore';
import { startDomBridge, triggerConfiguredPanic } from './runtime/domBridge';
import { findViewOnceTarget, saveViewOnceElement } from './runtime/viewOnceController';
import { Titlebar } from './components/Titlebar';
import { LeftRail } from './components/LeftRail';
import { PreferencesModal } from './components/PreferencesModal';
import { ChatLockModal } from './components/ChatLockModal';
import { CrashDialog } from './components/CrashDialog';
import { LegalDialog } from './components/LegalDialog';
import { AnalyticsModal } from './components/AnalyticsModal';
import { HistoryModal } from './components/HistoryModal';
import { QuickSwitcherModal } from './components/QuickSwitcherModal';
import { VayuMark } from './icons';

export const VayuApp: FC = () => {
  const [config, setConfig] = useState<VayuConfig>(VAYU_DEFAULT_CONFIG);
  const configRef = useRef<VayuConfig>(VAYU_DEFAULT_CONFIG);
  const [activeTab, setActiveTab] = useState<RailTab>('chats');
  const [modal, setModal] = useState<ActiveModal>(null);
  const [pendingLockChatId, setPendingLockChatId] = useState<string | null>(null);
  const [crashReport, setCrashReport] = useState<CrashReport | null>(null);
  const [updateBanner, setUpdateBanner] = useState<UpdateCheckResult | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [captureShieldActive, setCaptureShieldActive] = useState(false);
  const [panicActive, setPanicActive] = useState(false);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [hiddenUnlocked, setHiddenUnlocked] = useState(false);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    target: HTMLElement;
  } | null>(null);
  const [wrongChatConfirm, setWrongChatConfirm] = useState<boolean>(false);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 3200);
  }, []);

  const applyAndSaveConfig = useCallback((patch: Partial<VayuConfig>) => {
    setConfig((prev) => {
      const next = { ...prev, ...patch };
      configRef.current = next;
      applyVayuTheme(next);
      publishWorkerConfig(next);
      lockStore.configure(next.lockedChatIds, next.autoRelockIdleMinutes, next.screenCaptureShield);
      void tauriBridge.saveConfig(next);
      return next;
    });
  }, []);

  useEffect(() => {
    document.body.classList.add('vayu-mounted');
    applyVayuTheme(VAYU_DEFAULT_CONFIG);

    void tauriBridge.getConfig().then((loaded) => {
      configRef.current = loaded;
      setConfig(loaded);
      applyVayuTheme(loaded);
      publishWorkerConfig(loaded);
      lockStore.configure(
        loaded.lockedChatIds,
        loaded.autoRelockIdleMinutes,
        loaded.screenCaptureShield,
      );

      if (loaded.autoCheckUpdates) {
        void tauriBridge.checkUpdates().then((res) => {
          if (res.hasUpdate) {
            setUpdateBanner(res);
          }
        }).catch(() => {});
      }

      if (loaded.crashReportsEnabled) {
        void tauriBridge.getPendingCrashReport().then((report) => {
          if (report) {
            setCrashReport(report);
            setModal('crash');
          }
        });
      }
    });

    const unsubLock = lockStore.subscribe((snap) => {
      setCaptureShieldActive(snap.captureShieldActive);
      setPanicActive(snap.panicActive);
      setActiveChatId(snap.activeChatId);
      setHiddenUnlocked(snap.hiddenUnlocked);
    });

    const stopIdle = lockStore.startIdleWatcher();
    const stopBridge = startDomBridge(
      () => configRef.current,
      showToast,
      (chatId) => {
        setPendingLockChatId(chatId);
        setModal((prev) => (prev === 'chat-lock' ? prev : 'chat-lock'));
      },
    );

    const onActivity = () => lockStore.touchActivity();
    window.addEventListener('pointerdown', onActivity, true);
    window.addEventListener('keydown', onActivity, true);

    const onKeyDown = (evt: KeyboardEvent) => {
      if ((evt.ctrlKey || evt.metaKey) && evt.key.toLowerCase() === 'k') {
        evt.preventDefault();
        setModal((prev) => (prev === 'quick-switcher' ? null : 'quick-switcher'));
      } else if ((evt.ctrlKey || evt.metaKey) && evt.shiftKey && evt.key.toLowerCase() === 'l') {
        evt.preventDefault();
        triggerConfiguredPanic(configRef.current);
      } else if (evt.key === 'Escape') {
        setContextMenu(null);
        setModal(null);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);

    const onContextMenu = (evt: MouseEvent) => {
      const target = findViewOnceTarget(evt.target, configRef.current.quietViewOnce);
      if (target) {
        evt.preventDefault();
        setContextMenu({ x: evt.clientX, y: evt.clientY, target });
      } else {
        setContextMenu(null);
      }
    };
    document.addEventListener('contextmenu', onContextMenu, true);

    const onClickCloseMenu = () => setContextMenu(null);
    window.addEventListener('click', onClickCloseMenu);

    const onSendGuard = (evt: KeyboardEvent) => {
      const cfg = configRef.current;
      const cid = lockStore.getSnapshot().activeChatId;
      if (
        evt.key === 'Enter' &&
        !evt.shiftKey &&
        cid &&
        cfg.wrongChatGuardIds.includes(cid) &&
        !wrongChatConfirm
      ) {
        const el = evt.target as HTMLElement | null;
        if (el && (el.isContentEditable || el.tagName === 'TEXTAREA')) {
          evt.preventDefault();
          evt.stopPropagation();
          setWrongChatConfirm(true);
        }
      }
    };
    document.addEventListener('keydown', onSendGuard, true);

    const unlistenPromises = [
      listenEvent<string>('vayu://auto-relock', () => {
        lockStore.relockAll();
      }),
      listenEvent<boolean>('vayu://session-lock', () => {
        lockStore.relockAll();
      }),
      listenEvent<string>('vayu://panic-lock', () => {
        triggerConfiguredPanic(configRef.current);
      }),
      listenEvent<boolean>('vayu://window-blur', () => {
        lockStore.touchActivity();
      }),
    ];

    const onWindowError = (evt: ErrorEvent) => {
      if (configRef.current.crashReportsEnabled) {
        void tauriBridge.reportRendererError(
          evt.error?.name || 'Error',
          evt.message || 'Unhandled error',
          evt.error?.stack || `${evt.filename}:${evt.lineno}:${evt.colno}`,
        );
      }
    };
    window.addEventListener('error', onWindowError);

    return () => {
      unsubLock();
      stopIdle();
      stopBridge();
      window.removeEventListener('pointerdown', onActivity, true);
      window.removeEventListener('keydown', onActivity, true);
      window.removeEventListener('keydown', onKeyDown, true);
      document.removeEventListener('contextmenu', onContextMenu, true);
      window.removeEventListener('click', onClickCloseMenu);
      document.removeEventListener('keydown', onSendGuard, true);
      window.removeEventListener('error', onWindowError);
      for (const p of unlistenPromises) {
        void p.then((un) => un());
      }
    };
  }, [showToast, wrongChatConfirm]);

  const handleRailSelect = (tab: RailTab) => {
    setActiveTab(tab);
    if (tab === 'settings') {
      setModal('preferences');
    } else if (tab === 'analytics') {
      setModal('analytics');
    } else if (tab === 'hidden') {
      setModal('hidden-chats');
    } else if (tab === 'contacts') {
      const btn = document.querySelector<HTMLElement>('.LeftMainHeader button, .MenuItem');
      btn?.click();
      showToast('Contacts view');
    } else {
      setModal(null);
    }
  };

  return (
    <>
      <Titlebar
        stayOffline={config.stayOffline}
        captureShieldActive={captureShieldActive}
        lockedCount={config.lockedChatIds.length}
        onQuickSwitch={() => setModal('quick-switcher')}
      />

      <LeftRail
        mode={config.bottomTabDisplayMode}
        showContactsTab={config.showContactsTab}
        activeTab={activeTab}
        hasHiddenChats={config.hiddenChatIds.length > 0}
        onSelect={handleRailSelect}
        onOpenHistory={() => setModal('history')}
      />

      {!activeChatId && modal === null && !panicActive && (
        <div className="vayu-empty-state" aria-hidden="true">
          <div className="vayu-empty-card">
            <div className="vayu-empty-mark">
              <VayuMark size={28} />
            </div>
            <div className="vayu-empty-title">Vayu</div>
            <div className="vayu-empty-subtitle">Select a chat to start messaging</div>
            <button
              type="button"
              className="vayu-empty-cta"
              onClick={() => setModal('quick-switcher')}
            >
              Quick Switch
              <kbd className="vayu-kbd">Ctrl+K</kbd>
            </button>
          </div>
        </div>
      )}

      {modal === 'preferences' && (
        <PreferencesModal
          config={config}
          activeChatId={activeChatId}
          onUpdate={applyAndSaveConfig}
          onOpenLegal={() => setModal('legal')}
          onOpenAnalytics={() => setModal('analytics')}
          onOpenHistory={() => setModal('history')}
          onOpenHiddenUnlock={() => setModal('hidden-chats')}
          onToast={showToast}
          onClose={() => {
            setModal(null);
            setActiveTab('chats');
          }}
        />
      )}

      {modal === 'chat-lock' && pendingLockChatId && (
        <ChatLockModal
          title="Locked Chat"
          subtitle="Enter PIN or use Windows Hello to open this chat."
          chatId={pendingLockChatId}
          realOnly={false}
          windowsHelloEnabled={config.windowsHelloEnabled}
          onSuccess={(mode) => {
            lockStore.grantUnlock(pendingLockChatId, mode);
            setPendingLockChatId(null);
            setModal(null);
          }}
          onCancel={() => {
            window.location.hash = '';
            setPendingLockChatId(null);
            setModal(null);
          }}
        />
      )}

      {modal === 'hidden-chats' && (
        <ChatLockModal
          title="Unlock Hidden Chats"
          subtitle="Enter your Real PIN to reveal hidden chats."
          chatId="__hidden__"
          realOnly
          windowsHelloEnabled={config.windowsHelloEnabled}
          onSuccess={() => {
            lockStore.setHiddenUnlocked(true);
            setModal(null);
            showToast('Hidden chats unlocked');
          }}
          onCancel={() => {
            setModal(null);
            setActiveTab('chats');
          }}
        />
      )}

      {modal === 'analytics' && (
        <AnalyticsModal
          onClose={() => {
            setModal(null);
            setActiveTab('chats');
          }}
        />
      )}

      {modal === 'history' && (
        <HistoryModal
          activeChatId={activeChatId}
          onToast={showToast}
          onClose={() => setModal(null)}
        />
      )}

      {modal === 'legal' && <LegalDialog onClose={() => setModal('preferences')} />}

      {modal === 'quick-switcher' && (
        <QuickSwitcherModal
          hiddenChatIds={config.hiddenChatIds}
          hiddenUnlocked={hiddenUnlocked}
          onOpenPreferences={() => setModal('preferences')}
          onOpenAnalytics={() => setModal('analytics')}
          onOpenHistory={() => setModal('history')}
          onOpenHidden={() => setModal('hidden-chats')}
          onPanicLock={() => triggerConfiguredPanic(config)}
          onClose={() => setModal(null)}
        />
      )}

      {modal === 'crash' && crashReport && (
        <CrashDialog
          report={crashReport}
          onDone={(msg) => {
            setCrashReport(null);
            setModal(null);
            if (msg) {
              showToast(msg);
            }
          }}
        />
      )}

      {wrongChatConfirm && (
        <div className="vayu-wrong-chat-bar">
          <div className="vayu-row-meta">
            <div className="vayu-row-title">Wrong-Chat Guard</div>
            <div className="vayu-row-subtitle">
              Confirm before sending to protected chat {activeChatId}.
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="vayu-btn" onClick={() => setWrongChatConfirm(false)}>
              Cancel
            </button>
            <button
              type="button"
              className="vayu-btn primary"
              onClick={() => {
                setWrongChatConfirm(false);
                const sendBtn = document.querySelector<HTMLButtonElement>('.Composer button.send');
                sendBtn?.click();
              }}
            >
              Send
            </button>
          </div>
        </div>
      )}

      {contextMenu && (
        <div
          className="vayu-context-menu"
          style={{ left: contextMenu.x, top: contextMenu.y }}
        >
          <button
            type="button"
            className="vayu-context-item"
            onClick={() => {
              const node = contextMenu.target;
              setContextMenu(null);
              void saveViewOnceElement(node, showToast);
            }}
          >
            Save Quietly
          </button>
        </div>
      )}

      {updateBanner && updateBanner.hasUpdate && (
        <div className="vayu-banner">
          <div className="vayu-row-title">Update Available: {updateBanner.latestVersion}</div>
          <div className="vayu-row-subtitle">
            Verified against SHA-256 sidecar before launching installer.
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="button" className="vayu-btn" onClick={() => setUpdateBanner(null)}>
              Later
            </button>
            <button
              type="button"
              className="vayu-btn primary"
              onClick={() => {
                void tauriBridge.installUpdate(updateBanner);
                setUpdateBanner(null);
              }}
            >
              Update Now
            </button>
          </div>
        </div>
      )}

      {panicActive && (
        <div className="vayu-panic-overlay">
          <div className="vayu-modal-title">Vayu Locked</div>
          <div className="vayu-row-subtitle">All unlocked chat sessions have been cleared.</div>
          <button type="button" className="vayu-btn primary" onClick={() => lockStore.clearPanic()}>
            Resume
          </button>
        </div>
      )}

      {toast && <div className="vayu-toast">{toast}</div>}
    </>
  );
};
