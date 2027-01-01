import { useState, type FC, type ReactNode } from 'react';
import type {
  AccentPreset,
  DecoyAction,
  PanicAction,
  PinMode,
  PlainFontsScope,
  RailDisplayMode,
  ReadReceiptMode,
  ThemeMode,
  UpdateCheckResult,
  VayuConfig,
} from '../types';
import {
  VAYU_FOOTER_TEXT,
  VAYU_LINKS,
  VAYU_USAGE_STATS_SUBTITLE,
} from '../constants';
import { clearPlainFontCache } from '../core/plainFonts';
import { openExternalUrl, tauriBridge } from '../core/tauriBridge';
import {
  CloseIcon,
  EyeOffIcon,
  InfoIcon,
  LockIcon,
  SearchIcon,
  SettingsIcon,
  ShieldIcon,
  VayuMark,
} from '../icons';

interface PreferencesModalProps {
  config: VayuConfig;
  activeChatId: string | null;
  onUpdate: (patch: Partial<VayuConfig>) => void;
  onOpenLegal: () => void;
  onOpenAnalytics: () => void;
  onOpenHistory: () => void;
  onOpenHiddenUnlock: () => void;
  onToast: (message: string) => void;
  onClose: () => void;
}

type PrefTab = 'appearance' | 'lock' | 'ghost' | 'privacy' | 'fonts' | 'updates';

const TAB_META: Record<PrefTab, { label: string; subtitle: string; icon: ReactNode; keywords: string }> = {
  appearance: {
    label: 'Appearance',
    subtitle: 'Theme persistence, accent preset, wallpaper, and navigation rail.',
    icon: <SettingsIcon size={15} />,
    keywords: 'theme amoled pure black dark light accent wallpaper rail contacts tray emoji status formatting animation',
  },
  lock: {
    label: 'Chat Lock & Guard',
    subtitle: 'Windows Hello, Real/Decoy PINs, hidden chats, screen-capture shield, and panic mode.',
    icon: <LockIcon size={15} />,
    keywords: 'lock pin decoy hello biometric hidden shield capture auto relock idle panic wrong chat guard',
  },
  ghost: {
    label: 'Ghost Mode',
    subtitle: 'Read receipt timing, stay offline behavior, pulse scheduler, and stealth flags.',
    icon: <EyeOffIcon size={15} />,
    keywords: 'ghost read receipt stay offline pulse online typing recording story views',
  },
  privacy: {
    label: 'Privacy & Media',
    subtitle: 'Anti-delete history, restricted content options, regex filters, and advanced controls.',
    icon: <ShieldIcon size={15} />,
    keywords: 'deleted edited history sqlite ttl secret media premium copy save forward screenshot regex filter idle eviction quiet view once advanced',
  },
  fonts: {
    label: 'Plain Fonts',
    subtitle: 'Normalize decorative Unicode text, strip emojis, padding, or lookalike scripts.',
    icon: <span style={{ fontSize: 13, fontWeight: 700, width: 15, textAlign: 'center' }}>Aa</span>,
    keywords: 'plain fonts unicode names messages emojis spaces signs symbols lookalike',
  },
  updates: {
    label: 'Updates & Info',
    subtitle: 'Anonymous usage stats, crash reports, updater, links, and license.',
    icon: <InfoIcon size={15} />,
    keywords: 'stats telemetry crash report update github website channel license legal version',
  },
};

const ToggleRow: FC<{
  title: string;
  subtitle?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}> = ({ title, subtitle, checked, onChange }) => (
  <div className="vayu-row">
    <div className="vayu-row-meta">
      <div className="vayu-row-title">{title}</div>
      {subtitle && <div className="vayu-row-subtitle">{subtitle}</div>}
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      className={`vayu-switch${checked ? ' on' : ''}`}
      onClick={() => onChange(!checked)}
    />
  </div>
);

export const PreferencesModal: FC<PreferencesModalProps> = ({
  config,
  activeChatId,
  onUpdate,
  onOpenLegal,
  onOpenAnalytics,
  onOpenHistory,
  onOpenHiddenUnlock,
  onToast,
  onClose,
}) => {
  const [tab, setTab] = useState<PrefTab>('appearance');
  const [search, setSearch] = useState('');
  const [realPinInput, setRealPinInput] = useState('');
  const [decoyPinInput, setDecoyPinInput] = useState('');
  const [pinChatInput, setPinChatInput] = useState(activeChatId ?? '');
  const [pinError, setPinError] = useState('');
  const [lockChatInput, setLockChatInput] = useState(activeChatId ?? '');
  const [regexText, setRegexText] = useState(config.regexMessageFilters.join('\n'));
  const [updateResult, setUpdateResult] = useState<UpdateCheckResult | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);

  const handleSavePin = async (isDecoy: boolean) => {
    setPinError('');
    const value = isDecoy ? decoyPinInput.trim() : realPinInput.trim();
    const scopeChat = config.chatLockPinMode === 1 && pinChatInput.trim() ? pinChatInput.trim() : undefined;
    try {
      await tauriBridge.setPin(value, isDecoy, scopeChat);
      if (isDecoy) {
        setDecoyPinInput('');
        onUpdate({ enableDecoyPin: true });
        onToast('Decoy PIN saved');
      } else {
        setRealPinInput('');
        onToast('Real PIN saved');
      }
    } catch (err) {
      setPinError(err instanceof Error ? err.message : 'Unable to save PIN');
    }
  };

  const toggleChatMembership = (field: 'lockedChatIds' | 'hiddenChatIds' | 'wrongChatGuardIds', chatId: string) => {
    const clean = chatId.trim();
    if (!clean) {
      return;
    }
    const current = config[field];
    const next = current.includes(clean)
      ? current.filter((id) => id !== clean)
      : [...current, clean];
    onUpdate({ [field]: next });
    onToast(current.includes(clean) ? `Removed ${clean}` : `Added ${clean}`);
  };

  const handleCheckUpdate = async () => {
    setCheckingUpdate(true);
    try {
      const res = await tauriBridge.checkUpdates();
      setUpdateResult(res);
      if (!res.hasUpdate) {
        onToast('You are on the latest version');
      }
    } catch {
      onToast('Update check failed');
    } finally {
      setCheckingUpdate(false);
    }
  };

  const query = search.trim().toLowerCase();
  const navTabs = (Object.keys(TAB_META) as PrefTab[]).filter((id) => {
    if (!query) {
      return true;
    }
    const meta = TAB_META[id];
    return (
      meta.label.toLowerCase().includes(query) ||
      meta.subtitle.toLowerCase().includes(query) ||
      meta.keywords.includes(query)
    );
  });
  const activeMeta = TAB_META[tab];

  return (
    <div className="vayu-backdrop" role="dialog" aria-modal="true" aria-label="Vayu Preferences" onClick={onClose}>
      <div className="vayu-modal prefs" onClick={(e) => e.stopPropagation()}>
        <div className="vayu-prefs-shell">
          <aside className="vayu-prefs-sidebar" aria-label="Settings categories">
            <div className="vayu-prefs-brand">
              <VayuMark size={16} />
              <span>Preferences</span>
            </div>

            <div className="vayu-prefs-search">
              <SearchIcon size={13} />
              <input
                type="text"
                className="vayu-input"
                placeholder="Filter settings..."
                value={search}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearch(val);
                  const lowered = val.trim().toLowerCase();
                  if (lowered) {
                    const match = (Object.keys(TAB_META) as PrefTab[]).find((id) => {
                      const m = TAB_META[id];
                      return m.label.toLowerCase().includes(lowered) || m.keywords.includes(lowered);
                    });
                    if (match) {
                      setTab(match);
                    }
                  }
                }}
              />
            </div>

            <div className="vayu-prefs-nav" role="tablist">
              {navTabs.map((id) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={tab === id}
                  className={`vayu-prefs-nav-btn${tab === id ? ' active' : ''}`}
                  onClick={() => setTab(id)}
                >
                  {TAB_META[id].icon}
                  <span>{TAB_META[id].label}</span>
                </button>
              ))}
            </div>

            <div className="vayu-prefs-sidebar-foot">
              <span>{VAYU_FOOTER_TEXT}</span>
              <button
                type="button"
                className="vayu-link"
                style={{ fontSize: 11 }}
                onClick={onOpenLegal}
              >
                License
              </button>
            </div>
          </aside>

          <section className="vayu-prefs-main">
            <div className="vayu-modal-header">
              <div className="vayu-modal-header-meta">
                <h2 className="vayu-modal-title">{activeMeta.label}</h2>
                <div className="vayu-modal-subtitle">{activeMeta.subtitle}</div>
              </div>
              <button type="button" className="vayu-btn-icon" aria-label="Close" onClick={onClose}>
                <CloseIcon size={16} />
              </button>
            </div>

            <div className="vayu-modal-body">
              {tab === 'appearance' && (
                <>
                  <div className="vayu-section-label">Theme &amp; Wallpaper</div>
                  <div className="vayu-card">
                    <div className="vayu-row">
                      <div className="vayu-row-meta">
                        <div className="vayu-row-title">Theme Mode</div>
                        <div className="vayu-row-subtitle">
                          Locked in %APPDATA%\Vayu so OS theme switches never reset it.
                        </div>
                      </div>
                      <select
                        className="vayu-select"
                        value={config.themeMode}
                        onChange={(e) => onUpdate({ themeMode: Number(e.target.value) as ThemeMode })}
                      >
                        <option value={2}>Pure Black AMOLED</option>
                        <option value={1}>Dark</option>
                        <option value={0}>Light</option>
                      </select>
                    </div>
                    <div className="vayu-row">
                      <div className="vayu-row-meta">
                        <div className="vayu-row-title">Accent Preset</div>
                        <div className="vayu-row-subtitle">Monochrome default with dark accent options.</div>
                      </div>
                      <select
                        className="vayu-select"
                        value={config.themeAccentPreset}
                        onChange={(e) => onUpdate({ themeAccentPreset: Number(e.target.value) as AccentPreset })}
                      >
                        <option value={0}>Monochrome</option>
                        <option value={1}>Teal Dark</option>
                        <option value={2}>Slate Dark</option>
                      </select>
                    </div>
                    <div className="vayu-row">
                      <div className="vayu-row-meta">
                        <div className="vayu-row-title">Chat Wallpaper Color</div>
                        <div className="vayu-row-subtitle">Solid hex background persisted across launches.</div>
                      </div>
                      <div className="vayu-color-row">
                        <span
                          className="vayu-color-swatch"
                          style={{ background: config.customWallpaper || '#000000' }}
                        />
                        <input
                          type="text"
                          className="vayu-input"
                          style={{ width: 112 }}
                          value={config.customWallpaper}
                          onChange={(e) => onUpdate({ customWallpaper: e.target.value })}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="vayu-section-label">Navigation Rail</div>
                  <div className="vayu-card">
                    <div className="vayu-row">
                      <div className="vayu-row-meta">
                        <div className="vayu-row-title">Left Rail Display Mode</div>
                        <div className="vayu-row-subtitle">Mirrors Android bottom pill bar customization.</div>
                      </div>
                      <select
                        className="vayu-select"
                        value={config.bottomTabDisplayMode}
                        onChange={(e) =>
                          onUpdate({ bottomTabDisplayMode: Number(e.target.value) as RailDisplayMode })
                        }
                      >
                        <option value={0}>Icons &amp; Text</option>
                        <option value={1}>Icons Only</option>
                        <option value={2}>Text Only</option>
                      </select>
                    </div>
                    <ToggleRow
                      title="Show Contacts Tab"
                      subtitle="Chats and Settings stay visible at all times."
                      checked={config.showContactsTab}
                      onChange={(v) => onUpdate({ showContactsTab: v })}
                    />
                  </div>

                  <div className="vayu-section-label">Desktop Behavior &amp; Emoji</div>
                  <div className="vayu-card">
                    <ToggleRow
                      title="Minimize to System Tray"
                      subtitle="Keep receiving native Windows Toast notifications in background."
                      checked={config.minimizeToTray}
                      onChange={(v) => onUpdate({ minimizeToTray: v })}
                    />
                    <ToggleRow
                      title="Vayu Custom Emojis"
                      subtitle="Cross-platform animated emoji entities via vayu.barbarik.dev/e/."
                      checked={config.customEmojisEnabled}
                      onChange={(v) => onUpdate({ customEmojisEnabled: v })}
                    />
                    <div className="vayu-row">
                      <div className="vayu-row-meta">
                        <div className="vayu-row-title">Local Emoji Status ID</div>
                        <div className="vayu-row-subtitle">Displayed locally without requiring Premium.</div>
                      </div>
                      <input
                        type="text"
                        className="vayu-input"
                        style={{ width: 148 }}
                        value={config.localEmojiStatusDocId}
                        onChange={(e) => onUpdate({ localEmojiStatusDocId: e.target.value })}
                      />
                    </div>
                    <ToggleRow
                      title="Rich Formatting Without Premium"
                      checked={config.richFormattingWithoutPremium}
                      onChange={(v) => onUpdate({ richFormattingWithoutPremium: v })}
                    />
                    <ToggleRow
                      title="Send-Message Fly Animation"
                      checked={config.sendMessageFlyAnimation}
                      onChange={(v) => onUpdate({ sendMessageFlyAnimation: v })}
                    />
                  </div>
                </>
              )}

              {tab === 'lock' && (
                <>
                  <div className="vayu-section-label">Chat Lock &amp; Decoy PIN</div>
                  <div className="vayu-card">
                    <div className="vayu-row">
                      <div className="vayu-row-meta">
                        <div className="vayu-row-title">PIN Mode</div>
                        <div className="vayu-row-subtitle">Unified PIN or Per-Chat Separate PIN.</div>
                      </div>
                      <select
                        className="vayu-select"
                        value={config.chatLockPinMode}
                        onChange={(e) => onUpdate({ chatLockPinMode: Number(e.target.value) as PinMode })}
                      >
                        <option value={0}>Unified PIN</option>
                        <option value={1}>Per-Chat Separate PIN</option>
                      </select>
                    </div>
                    <ToggleRow
                      title="Windows Hello Unlock"
                      subtitle="Use native Windows biometric/PIN prompt with Vayu PIN fallback."
                      checked={config.windowsHelloEnabled}
                      onChange={(v) => onUpdate({ windowsHelloEnabled: v })}
                    />
                    <ToggleRow
                      title="Mask Locked Chat Previews"
                      subtitle="Default OFF so locked chats blend in with normal previews."
                      checked={config.maskLockedChatPreviews}
                      onChange={(v) => onUpdate({ maskLockedChatPreviews: v })}
                    />
                    <ToggleRow
                      title="Screen-Capture Shield"
                      subtitle="Applies WDA_EXCLUDEFROMCAPTURE while a locked chat is open."
                      checked={config.screenCaptureShield}
                      onChange={(v) => onUpdate({ screenCaptureShield: v })}
                    />
                    <ToggleRow
                      title="Enable Decoy PIN"
                      subtitle="Shows text and stickers only with empty profile media tabs."
                      checked={config.enableDecoyPin}
                      onChange={(v) => onUpdate({ enableDecoyPin: v })}
                    />
                    <div className="vayu-row">
                      <div className="vayu-row-meta">
                        <div className="vayu-row-title">Decoy PIN Action</div>
                      </div>
                      <select
                        className="vayu-select"
                        value={config.decoyPinAction}
                        onChange={(e) => onUpdate({ decoyPinAction: Number(e.target.value) as DecoyAction })}
                      >
                        <option value={0}>Empty Decoy View</option>
                        <option value={1}>Hide Chat from List</option>
                      </select>
                    </div>
                    <div className="vayu-row">
                      <div className="vayu-row-meta">
                        <div className="vayu-row-title">Visible Recent Messages in Decoy</div>
                        <div className="vayu-row-subtitle">Range 0 to 20 (default 1).</div>
                      </div>
                      <input
                        type="number"
                        min={0}
                        max={20}
                        className="vayu-input"
                        style={{ width: 88 }}
                        value={config.decoyVisibleRecentMessages}
                        onChange={(e) =>
                          onUpdate({
                            decoyVisibleRecentMessages: Math.max(0, Math.min(20, Number(e.target.value) || 0)),
                          })
                        }
                      />
                    </div>
                    <ToggleRow
                      title="Keep Decoy-Sent Messages"
                      subtitle="Stored locally in SQLite and never sent to Telegram."
                      checked={config.keepDecoySentMessages}
                      onChange={(v) => onUpdate({ keepDecoySentMessages: v })}
                    />
                    <div className="vayu-row">
                      <div className="vayu-row-meta">
                        <div className="vayu-row-title">Auto-Relock Idle Timeout (minutes)</div>
                        <div className="vayu-row-subtitle">Also relocks on hide, close, Win+L, and Ctrl+Shift+L.</div>
                      </div>
                      <input
                        type="number"
                        min={0}
                        max={120}
                        className="vayu-input"
                        style={{ width: 88 }}
                        value={config.autoRelockIdleMinutes}
                        onChange={(e) =>
                          onUpdate({ autoRelockIdleMinutes: Math.max(0, Number(e.target.value) || 0) })
                        }
                      />
                    </div>
                  </div>

                  <div className="vayu-section-label">Set Real / Decoy PIN (Collision-Guarded)</div>
                  <div className="vayu-card">
                    {config.chatLockPinMode === 1 && (
                      <div className="vayu-row">
                        <div className="vayu-row-title">Target Chat ID</div>
                        <input
                          type="text"
                          className="vayu-input"
                          placeholder="Chat ID"
                          value={pinChatInput}
                          onChange={(e) => setPinChatInput(e.target.value)}
                        />
                      </div>
                    )}
                    <div className="vayu-row">
                      <div className="vayu-row-title">Real PIN</div>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <input
                          type="password"
                          className="vayu-input"
                          style={{ width: 140 }}
                          placeholder="4+ digits"
                          value={realPinInput}
                          onChange={(e) => setRealPinInput(e.target.value)}
                        />
                        <button type="button" className="vayu-btn" onClick={() => void handleSavePin(false)}>
                          Save
                        </button>
                      </div>
                    </div>
                    <div className="vayu-row">
                      <div className="vayu-row-title">Decoy PIN</div>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <input
                          type="password"
                          className="vayu-input"
                          style={{ width: 140 }}
                          placeholder="4+ digits"
                          value={decoyPinInput}
                          onChange={(e) => setDecoyPinInput(e.target.value)}
                        />
                        <button type="button" className="vayu-btn" onClick={() => void handleSavePin(true)}>
                          Save
                        </button>
                      </div>
                    </div>
                    {pinError && (
                      <div className="vayu-row">
                        <div className="vayu-error">{pinError}</div>
                      </div>
                    )}
                  </div>

                  <div className="vayu-section-label">Locked, Hidden &amp; Guarded Chats</div>
                  <div className="vayu-card">
                    <div className="vayu-row wrap">
                      <input
                        type="text"
                        className="vayu-input"
                        style={{ flex: 1, minWidth: 160 }}
                        placeholder="Enter Chat ID"
                        value={lockChatInput}
                        onChange={(e) => setLockChatInput(e.target.value)}
                      />
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="vayu-btn"
                          onClick={() => toggleChatMembership('lockedChatIds', lockChatInput)}
                        >
                          Lock
                        </button>
                        <button
                          type="button"
                          className="vayu-btn"
                          onClick={() => toggleChatMembership('hiddenChatIds', lockChatInput)}
                        >
                          Hide
                        </button>
                        <button
                          type="button"
                          className="vayu-btn"
                          onClick={() => toggleChatMembership('wrongChatGuardIds', lockChatInput)}
                        >
                          Guard
                        </button>
                      </div>
                    </div>
                    <div className="vayu-row">
                      <div className="vayu-row-subtitle">
                        Locked: {config.lockedChatIds.length} | Hidden: {config.hiddenChatIds.length} | Guarded: {config.wrongChatGuardIds.length}
                      </div>
                      <button type="button" className="vayu-btn" onClick={onOpenHiddenUnlock}>
                        Unlock Hidden Chats
                      </button>
                    </div>
                  </div>

                  <div className="vayu-section-label">Panic Mode</div>
                  <div className="vayu-card">
                    <div className="vayu-row">
                      <div className="vayu-row-title">Panic Action (Ctrl+Shift+L)</div>
                      <select
                        className="vayu-select"
                        value={config.panicAction}
                        onChange={(e) => onUpdate({ panicAction: Number(e.target.value) as PanicAction })}
                      >
                        <option value={0}>Blur Overlay</option>
                        <option value={1}>Lock &amp; Hide to Tray</option>
                        <option value={2}>Exit Vayu</option>
                      </select>
                    </div>
                    <ToggleRow
                      title="Triple-Tap Top Bar Avatar"
                      checked={config.panicTripleTapAvatar}
                      onChange={(v) => onUpdate({ panicTripleTapAvatar: v })}
                    />
                    <ToggleRow
                      title="Double-Tap Top Action Bar"
                      checked={config.panicDoubleTapHeader}
                      onChange={(v) => onUpdate({ panicDoubleTapHeader: v })}
                    />
                  </div>
                </>
              )}

              {tab === 'ghost' && (
                <>
                  <div className="vayu-section-label">Ghost Mode &amp; Read Receipts</div>
                  <div className="vayu-card">
                    <div className="vayu-row">
                      <div className="vayu-row-meta">
                        <div className="vayu-row-title">Read Receipt Mode</div>
                        <div className="vayu-row-subtitle">Control when outgoing read acknowledgments fire.</div>
                      </div>
                      <select
                        className="vayu-select"
                        value={config.readReceiptMode}
                        onChange={(e) => onUpdate({ readReceiptMode: Number(e.target.value) as ReadReceiptMode })}
                      >
                        <option value={0}>Normal</option>
                        <option value={1}>Read on Reply</option>
                        <option value={2}>Ghost Reply</option>
                      </select>
                    </div>
                    <ToggleRow
                      title="Stay Offline"
                      subtitle="Returns offline right after sending. Live send minute remains server-visible."
                      checked={config.stayOffline}
                      onChange={(v) => onUpdate({ stayOffline: v })}
                    />
                    <ToggleRow
                      title="Pulse Online Scheduler"
                      subtitle={`Window ${config.pulseWindowStartHour}:00 to ${config.pulseWindowEndHour}:00, every ${config.pulseIntervalMinutes}m.`}
                      checked={config.pulseOnlineScheduler}
                      onChange={(v) => onUpdate({ pulseOnlineScheduler: v })}
                    />
                    <ToggleRow
                      title="Hide Typing & Recording"
                      checked={config.hideTypingAndRecording}
                      onChange={(v) => onUpdate({ hideTypingAndRecording: v })}
                    />
                    <ToggleRow
                      title="Hide Story Views"
                      checked={config.hideStoryViews}
                      onChange={(v) => onUpdate({ hideStoryViews: v })}
                    />
                  </div>
                </>
              )}

              {tab === 'privacy' && (
                <>
                  <div className="vayu-section-label">History &amp; SQLite Storage</div>
                  <div className="vayu-card">
                    <ToggleRow
                      title="Keep Deleted Messages"
                      subtitle='Stored locally in SQLite with "deleted" badge.'
                      checked={config.keepDeletedMessages}
                      onChange={(v) => onUpdate({ keepDeletedMessages: v })}
                    />
                    <ToggleRow
                      title="Keep Edited History"
                      subtitle='Tracks revisions locally with "edited" badge.'
                      checked={config.keepEditedHistory}
                      onChange={(v) => onUpdate({ keepEditedHistory: v })}
                    />
                    <ToggleRow
                      title="Save TTL & Secret Media"
                      checked={config.saveTtlSecretMedia}
                      onChange={(v) => onUpdate({ saveTtlSecretMedia: v })}
                    />
                    <ToggleRow
                      title="Local Telegram Premium"
                      checked={config.localTelegramPremium}
                      onChange={(v) => onUpdate({ localTelegramPremium: v })}
                    />
                    <div className="vayu-row">
                      <div className="vayu-row-meta">
                        <div className="vayu-row-title">Local Data Tools</div>
                        <div className="vayu-row-subtitle">Browse anti-delete logs or offline analytics.</div>
                      </div>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button type="button" className="vayu-btn" onClick={onOpenHistory}>
                          History
                        </button>
                        <button type="button" className="vayu-btn" onClick={onOpenAnalytics}>
                          Analytics
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="vayu-section-label">Restricted Content</div>
                  <div className="vayu-card">
                    <ToggleRow
                      title="Allow Copy & Save Media"
                      checked={config.allowCopyAndSaveMedia}
                      onChange={(v) => onUpdate({ allowCopyAndSaveMedia: v })}
                    />
                    <ToggleRow
                      title="Allow Forwarding (Clean Copy)"
                      checked={config.allowForwardingCleanCopy}
                      onChange={(v) => onUpdate({ allowForwardingCleanCopy: v })}
                    />
                    <ToggleRow
                      title="Allow Protected Screenshots"
                      checked={config.allowProtectedScreenshots}
                      onChange={(v) => onUpdate({ allowProtectedScreenshots: v })}
                    />
                    <ToggleRow
                      title="Allow Secret Chat Screenshots"
                      checked={config.allowSecretChatScreenshots}
                      onChange={(v) => onUpdate({ allowSecretChatScreenshots: v })}
                    />
                  </div>

                  <div className="vayu-section-label">Regex Message Filters</div>
                  <div className="vayu-card">
                    <ToggleRow
                      title="Regex Message Filters"
                      subtitle="Case-insensitive patterns, one per line."
                      checked={config.regexMessageFiltersEnabled}
                      onChange={(v) => onUpdate({ regexMessageFiltersEnabled: v })}
                    />
                    <div className="vayu-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 10 }}>
                      <textarea
                        className="vayu-textarea"
                        placeholder="promo|giveaway"
                        value={regexText}
                        onChange={(e) => setRegexText(e.target.value)}
                      />
                      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                        <button
                          type="button"
                          className="vayu-btn"
                          onClick={() => {
                            const list = regexText
                              .split('\n')
                              .map((s) => s.trim())
                              .filter(Boolean);
                            onUpdate({ regexMessageFilters: list });
                            onToast(`Saved ${list.length} filter pattern(s)`);
                          }}
                        >
                          Save Patterns
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="vayu-section-label">Advanced</div>
                  <div className="vayu-card">
                    <ToggleRow
                      title="Idle Chat Memory Eviction"
                      subtitle="Releases inactive chat caches after 15 minutes."
                      checked={config.idleChatMemoryEviction}
                      onChange={(v) => onUpdate({ idleChatMemoryEviction: v })}
                    />
                    <ToggleRow
                      title="Quiet View-Once Saving"
                      subtitle="OFF by default. When ON, adds a Save Quietly button and menu item saving to Pictures/Vayu or Videos/Vayu without starting the timer."
                      checked={config.quietViewOnce}
                      onChange={(v) => onUpdate({ quietViewOnce: v })}
                    />
                  </div>
                </>
              )}

              {tab === 'fonts' && (
                <>
                  <div className="vayu-section-label">Plain Fonts</div>
                  <div className="vayu-card">
                    <div className="vayu-row">
                      <div className="vayu-row-meta">
                        <div className="vayu-row-title">Normalization Scope</div>
                      </div>
                      <select
                        className="vayu-select"
                        value={config.plainFontsScope}
                        onChange={(e) =>
                          onUpdate({ plainFontsScope: Number(e.target.value) as PlainFontsScope })
                        }
                      >
                        <option value={0}>Everywhere</option>
                        <option value={1}>Chat Tab Only</option>
                      </select>
                    </div>
                    <ToggleRow
                      title="Plain Fonts in Names"
                      checked={config.plainFontsNames}
                      onChange={(v) => {
                        clearPlainFontCache();
                        onUpdate({ plainFontsNames: v });
                      }}
                    />
                    <ToggleRow
                      title="Plain Fonts in Messages"
                      checked={config.plainFontsMessages}
                      onChange={(v) => {
                        clearPlainFontCache();
                        onUpdate({ plainFontsMessages: v });
                      }}
                    />
                    <ToggleRow
                      title="Strip Emojis from Names"
                      checked={config.stripEmojisFromNames}
                      onChange={(v) => {
                        clearPlainFontCache();
                        onUpdate({ stripEmojisFromNames: v });
                      }}
                    />
                    <ToggleRow
                      title="Strip Extra Spaces & Padding"
                      checked={config.stripExtraSpaces}
                      onChange={(v) => {
                        clearPlainFontCache();
                        onUpdate({ stripExtraSpaces: v });
                      }}
                    />
                    <ToggleRow
                      title="Strip Extra Signs & Symbols"
                      checked={config.stripExtraSigns}
                      onChange={(v) => {
                        clearPlainFontCache();
                        onUpdate({ stripExtraSigns: v });
                      }}
                    />
                    <ToggleRow
                      title="Aggressive Lookalike Script Filter"
                      checked={config.aggressiveLookalikeFilter}
                      onChange={(v) => {
                        clearPlainFontCache();
                        onUpdate({ aggressiveLookalikeFilter: v });
                      }}
                    />
                  </div>
                </>
              )}

              {tab === 'updates' && (
                <>
                  <div className="vayu-section-label">Diagnostics &amp; Privacy</div>
                  <div className="vayu-card">
                    <ToggleRow
                      title="Anonymous Usage Stats"
                      subtitle={VAYU_USAGE_STATS_SUBTITLE}
                      checked={config.anonymousUsageStats}
                      onChange={(v) => onUpdate({ anonymousUsageStats: v })}
                    />
                    <ToggleRow
                      title="Crash Reports"
                      subtitle="Captures technical stack traces locally and asks consent before sending."
                      checked={config.crashReportsEnabled}
                      onChange={(v) => onUpdate({ crashReportsEnabled: v })}
                    />
                  </div>

                  <div className="vayu-section-label">Updates</div>
                  <div className="vayu-card">
                    <ToggleRow
                      title="Auto-Check on Startup"
                      checked={config.autoCheckUpdates}
                      onChange={(v) => onUpdate({ autoCheckUpdates: v })}
                    />
                    <div className="vayu-row">
                      <div className="vayu-row-meta">
                        <div className="vayu-row-title">Check for Updates</div>
                        <div className="vayu-row-subtitle">
                          {updateResult
                            ? updateResult.hasUpdate
                              ? `Update available: ${updateResult.latestVersion}`
                              : `Up to date (${updateResult.currentVersion})`
                            : `Current version ${VAYU_FOOTER_TEXT}`}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button
                          type="button"
                          className="vayu-btn"
                          disabled={checkingUpdate}
                          onClick={() => void handleCheckUpdate()}
                        >
                          {checkingUpdate ? 'Checking...' : 'Check'}
                        </button>
                        {updateResult?.hasUpdate && (
                          <button
                            type="button"
                            className="vayu-btn primary"
                            onClick={() => void tauriBridge.installUpdate(updateResult)}
                          >
                            Install
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="vayu-section-label">Official Links &amp; Legal</div>
                  <div className="vayu-card">
                    <div className="vayu-row wrap">
                      <div className="vayu-links">
                        <button
                          type="button"
                          className="vayu-link"
                          onClick={() => void openExternalUrl(VAYU_LINKS.github)}
                        >
                          GitHub
                        </button>
                        <button
                          type="button"
                          className="vayu-link"
                          onClick={() => void openExternalUrl(VAYU_LINKS.website)}
                        >
                          Website
                        </button>
                        <button
                          type="button"
                          className="vayu-link"
                          onClick={() => void openExternalUrl(VAYU_LINKS.channel)}
                        >
                          Channel
                        </button>
                      </div>
                      <button type="button" className="vayu-btn" onClick={onOpenLegal}>
                        Legal &amp; Open Source Licenses
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="vayu-modal-footer">
              <span className="vayu-footer-text">{VAYU_FOOTER_TEXT}</span>
              <button type="button" className="vayu-btn primary" onClick={onClose}>
                Done
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
