import type { FC } from 'react';
import { VAYU_DISPLAY_NAME } from '../constants';
import {
  CloseIcon,
  LockIcon,
  MaximizeIcon,
  MinimizeIcon,
  SearchIcon,
  ShieldIcon,
  VayuMark,
} from '../icons';
import { tauriBridge } from '../core/tauriBridge';

interface TitlebarProps {
  stayOffline: boolean;
  captureShieldActive: boolean;
  lockedCount: number;
  onQuickSwitch: () => void;
}

export const Titlebar: FC<TitlebarProps> = ({
  stayOffline,
  captureShieldActive,
  lockedCount,
  onQuickSwitch,
}) => (
  <header className="vayu-titlebar" data-tauri-drag-region>
    <div className="vayu-titlebar-brand" data-tauri-drag-region>
      <VayuMark size={16} />
      <span>{VAYU_DISPLAY_NAME}</span>
      {stayOffline && (
        <span className="vayu-titlebar-badge" title="Stay Offline enabled">
          Offline
        </span>
      )}
      {captureShieldActive && (
        <span className="vayu-titlebar-badge" title="Screen-capture shield active">
          <ShieldIcon size={11} />
          Shield
        </span>
      )}
      {lockedCount > 0 && !captureShieldActive && (
        <span className="vayu-titlebar-badge" title="Protected chats configured">
          <LockIcon size={11} />
          {lockedCount}
        </span>
      )}
    </div>

    <div className="vayu-titlebar-center" data-tauri-drag-region>
      <button
        type="button"
        className="vayu-cmd-pill"
        onClick={onQuickSwitch}
        aria-label="Quick Switcher"
      >
        <SearchIcon size={12} />
        <span>Search or jump to chat...</span>
        <kbd className="vayu-kbd">Ctrl+K</kbd>
      </button>
    </div>

    <div className="vayu-titlebar-controls">
      <button
        type="button"
        className="vayu-win-btn"
        aria-label="Minimize"
        onClick={() => void tauriBridge.minimizeWindow()}
      >
        <MinimizeIcon size={12} />
      </button>
      <button
        type="button"
        className="vayu-win-btn"
        aria-label="Maximize"
        onClick={() => void tauriBridge.toggleMaximizeWindow()}
      >
        <MaximizeIcon size={11} />
      </button>
      <button
        type="button"
        className="vayu-win-btn close"
        aria-label="Close"
        onClick={() => void tauriBridge.hideToTray()}
      >
        <CloseIcon size={14} />
      </button>
    </div>
  </header>
);
