import { useEffect, useState, type FC } from 'react';
import { CloseIcon, SearchIcon } from '../icons';

interface QuickItem {
  id: string;
  label: string;
  hint: string;
  action: () => void;
}

interface QuickSwitcherModalProps {
  hiddenChatIds: string[];
  hiddenUnlocked: boolean;
  onOpenPreferences: () => void;
  onOpenAnalytics: () => void;
  onOpenHistory: () => void;
  onOpenHidden: () => void;
  onPanicLock: () => void;
  onClose: () => void;
}

export const QuickSwitcherModal: FC<QuickSwitcherModalProps> = ({
  hiddenChatIds,
  hiddenUnlocked,
  onOpenPreferences,
  onOpenAnalytics,
  onOpenHistory,
  onOpenHidden,
  onPanicLock,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [chats, setChats] = useState<QuickItem[]>([]);

  useEffect(() => {
    const items: QuickItem[] = [];
    const nodes = document.querySelectorAll<HTMLElement>('.ListItem.Chat');
    for (const node of Array.from(nodes)) {
      const anchor = node.querySelector<HTMLAnchorElement>('a[href]');
      const href = anchor?.getAttribute('href') || node.dataset.peerId || '';
      const match = href.match(/-?\d+/);
      if (!match) {
        continue;
      }
      const chatId = match[0];
      if (!hiddenUnlocked && hiddenChatIds.includes(chatId)) {
        continue;
      }
      const name = node.querySelector('.title .fullName')?.textContent?.trim() || `Chat ${chatId}`;
      items.push({
        id: `chat-${chatId}`,
        label: name,
        hint: 'Chat',
        action: () => {
          anchor?.click();
          onClose();
        },
      });
    }
    setChats(items);
  }, [hiddenChatIds, hiddenUnlocked, onClose]);

  const commands: QuickItem[] = [
    { id: 'cmd-prefs', label: 'Vayu Preferences', hint: 'Settings', action: () => { onClose(); onOpenPreferences(); } },
    { id: 'cmd-history', label: 'Anti-Delete & Edit History', hint: 'History', action: () => { onClose(); onOpenHistory(); } },
    { id: 'cmd-stats', label: 'Offline Chat Analytics', hint: 'Analytics', action: () => { onClose(); onOpenAnalytics(); } },
    { id: 'cmd-hidden', label: 'Unlock Hidden Chats', hint: 'Security', action: () => { onClose(); onOpenHidden(); } },
    { id: 'cmd-panic', label: 'Lock All Chats Now', hint: 'Ctrl+Shift+L', action: () => { onClose(); onPanicLock(); } },
  ];

  const all = [...commands, ...chats];
  const lower = query.trim().toLowerCase();
  const filtered = lower
    ? all.filter((item) => item.label.toLowerCase().includes(lower) || item.hint.toLowerCase().includes(lower))
    : all.slice(0, 20);

  return (
    <div className="vayu-backdrop" role="dialog" aria-modal="true" aria-label="Quick Switcher" onClick={onClose}>
      <div className="vayu-modal compact" style={{ width: 'min(520px, 92vw)' }} onClick={(e) => e.stopPropagation()}>
        <div className="vayu-modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1 }}>
            <SearchIcon size={16} />
            <input
              autoFocus
              className="vayu-input"
              style={{ flex: 1 }}
              placeholder="Jump to chat or Vayu command..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <button type="button" className="vayu-btn-icon" aria-label="Close" onClick={onClose}>
            <CloseIcon size={16} />
          </button>
        </div>
        <div className="vayu-modal-body" style={{ maxHeight: 360 }}>
          <div className="vayu-card">
            {filtered.length === 0 ? (
              <div className="vayu-row">
                <div className="vayu-row-subtitle">No matching chats or commands.</div>
              </div>
            ) : (
              filtered.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="vayu-row"
                  style={{ width: '100%', background: 'transparent', border: 0, cursor: 'pointer', textAlign: 'left' }}
                  onClick={item.action}
                >
                  <div className="vayu-row-title">{item.label}</div>
                  <div className="vayu-row-subtitle">{item.hint}</div>
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
