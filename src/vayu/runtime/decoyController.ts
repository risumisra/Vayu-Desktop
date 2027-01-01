import { DECOY_PROFILE_TABS } from '../constants';

const MEDIA_SELECTORS = [
  '.media-inner',
  '.Photo',
  '.Video',
  '.RoundVideo',
  '.Audio',
  '.VoiceMessage',
  '.Document',
  '.File',
  '.WebPage',
  '.Poll',
  '.Gif',
  '.video-player',
  'img.full-media',
  'video',
  'audio',
].join(',');

const STICKER_SELECTORS = '.Sticker, .sticker-set-cover, .animated-sticker, .is-sticker';

export function applyDecoyFilter(active: boolean, maxRecentVisible: number): void {
  const messages = Array.from(document.querySelectorAll<HTMLElement>('.Message, .message-list-item'));
  if (!active) {
    for (const msg of messages) {
      msg.classList.remove('vayu-decoy-hidden');
    }
    removeDecoyProfileGuards();
    return;
  }

  const eligible: HTMLElement[] = [];
  for (const msg of messages) {
    const isSticker = Boolean(msg.querySelector(STICKER_SELECTORS)) || msg.classList.contains('sticker');
    const hasBlockedMedia = !isSticker && Boolean(msg.querySelector(MEDIA_SELECTORS));
    if (hasBlockedMedia) {
      msg.classList.add('vayu-decoy-hidden');
    } else {
      eligible.push(msg);
    }
  }

  const keepCount = Math.max(0, Math.min(20, maxRecentVisible));
  const keepStart = Math.max(0, eligible.length - keepCount);
  eligible.forEach((msg, index) => {
    if (index < keepStart) {
      msg.classList.add('vayu-decoy-hidden');
    } else {
      msg.classList.remove('vayu-decoy-hidden');
    }
  });

  applyDecoyProfileGuards();
}

function applyDecoyProfileGuards(): void {
  const rightColumn = document.querySelector<HTMLElement>('.RightColumn, #RightColumn');
  if (!rightColumn) {
    return;
  }
  const tabContainers = rightColumn.querySelectorAll<HTMLElement>(
    '.SharedMedia, .TabList, .Transition_slide-active .media-list, .Transition_slide-active .document-list, .Transition_slide-active .link-list, .Transition_slide-active .audio-list, .Transition_slide-active .members-list',
  );
  for (const el of Array.from(tabContainers)) {
    if (el.classList.contains('TabList')) {
      continue;
    }
    const items = el.querySelectorAll('.MediaItem, .ListItem, .Document, .Audio, .Link, .GroupItem');
    for (const item of Array.from(items)) {
      (item as HTMLElement).classList.add('vayu-decoy-hidden');
    }
    if (!el.querySelector('.vayu-decoy-profile-empty')) {
      const placeholder = document.createElement('div');
      placeholder.className = 'vayu-decoy-profile-empty';
      placeholder.textContent = `0 items (${DECOY_PROFILE_TABS.join(' / ')})`;
      el.appendChild(placeholder);
    }
  }
}

function removeDecoyProfileGuards(): void {
  const hidden = document.querySelectorAll<HTMLElement>('.RightColumn .vayu-decoy-hidden, #RightColumn .vayu-decoy-hidden');
  for (const el of Array.from(hidden)) {
    el.classList.remove('vayu-decoy-hidden');
  }
  const placeholders = document.querySelectorAll('.vayu-decoy-profile-empty');
  for (const p of Array.from(placeholders)) {
    p.remove();
  }
}
