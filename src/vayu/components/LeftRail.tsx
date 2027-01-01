import type { FC, ReactNode } from 'react';
import type { RailDisplayMode, RailTab } from '../types';
import {
  ChartIcon,
  ChatsIcon,
  ContactsIcon,
  EyeOffIcon,
  HistoryIcon,
  SettingsIcon,
} from '../icons';

interface LeftRailProps {
  mode: RailDisplayMode;
  showContactsTab: boolean;
  activeTab: RailTab;
  hasHiddenChats: boolean;
  onSelect: (tab: RailTab) => void;
  onOpenHistory: () => void;
}

interface RailEntry {
  id: RailTab;
  label: string;
  icon: ReactNode;
}

export const LeftRail: FC<LeftRailProps> = ({
  mode,
  showContactsTab,
  activeTab,
  hasHiddenChats,
  onSelect,
  onOpenHistory,
}) => {
  const topEntries: RailEntry[] = [
    { id: 'chats', label: 'Chats', icon: <ChatsIcon size={19} /> },
  ];
  if (showContactsTab) {
    topEntries.push({
      id: 'contacts',
      label: 'Contacts',
      icon: <ContactsIcon size={19} />,
    });
  }
  if (hasHiddenChats) {
    topEntries.push({
      id: 'hidden',
      label: 'Hidden',
      icon: <EyeOffIcon size={18} />,
    });
  }

  const renderButton = (entry: RailEntry) => (
    <button
      key={entry.id}
      type="button"
      className={`vayu-rail-btn${activeTab === entry.id ? ' active' : ''}${mode === 2 ? ' text-only' : ''}${mode === 1 ? ' icon-only' : ''}`}
      title={entry.label}
      aria-label={entry.label}
      onClick={() => onSelect(entry.id)}
    >
      {mode !== 2 && entry.icon}
      {mode !== 1 && <span className="vayu-rail-label">{entry.label}</span>}
    </button>
  );

  return (
    <nav className="vayu-rail" aria-label="Primary navigation">
      <div className="vayu-rail-group">{topEntries.map(renderButton)}</div>

      <div className="vayu-rail-group vayu-rail-bottom">
        <div className="vayu-rail-divider" aria-hidden="true" />
        <button
          type="button"
          className={`vayu-rail-btn${mode === 2 ? ' text-only' : ''}${mode === 1 ? ' icon-only' : ''}`}
          title="History"
          aria-label="History"
          onClick={onOpenHistory}
        >
          {mode !== 2 && <HistoryIcon size={18} />}
          {mode !== 1 && <span className="vayu-rail-label">History</span>}
        </button>
        {renderButton({
          id: 'analytics',
          label: 'Stats',
          icon: <ChartIcon size={18} />,
        })}
        {renderButton({
          id: 'settings',
          label: 'Settings',
          icon: <SettingsIcon size={19} />,
        })}
      </div>
    </nav>
  );
};
