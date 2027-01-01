import { tauriBridge } from '../core/tauriBridge';

const VIEW_ONCE_SELECTOR =
  '.Message[data-ttl], .Message .is-protected, .Message .spoiler-container, .Message.has-ttl';

function extractMediaCandidate(node: HTMLElement): { url: string; isVideo: boolean; filename: string } | null {
  const video = node.querySelector<HTMLVideoElement>('video');
  if (video && (video.currentSrc || video.src)) {
    return {
      url: video.currentSrc || video.src,
      isVideo: true,
      filename: `vayu_viewonce_${Date.now()}.mp4`,
    };
  }
  const img = node.querySelector<HTMLImageElement>('img.full-media, img.thumbnail, img');
  if (img && (img.currentSrc || img.src)) {
    return {
      url: img.currentSrc || img.src,
      isVideo: false,
      filename: `vayu_viewonce_${Date.now()}.png`,
    };
  }
  return null;
}

async function blobUrlToBase64(url: string): Promise<string> {
  const res = await fetch(url);
  const blob = await res.blob();
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read media bytes'));
      }
    };
    reader.onerror = () => reject(new Error('FileReader error'));
    reader.readAsDataURL(blob);
  });
}

export async function saveViewOnceElement(
  container: HTMLElement,
  onToast: (message: string) => void,
): Promise<void> {
  const candidate = extractMediaCandidate(container);
  if (!candidate) {
    onToast('No downloadable view-once media detected');
    return;
  }
  try {
    const base64 = await blobUrlToBase64(candidate.url);
    const savedPath = await tauriBridge.saveViewOnceFile(base64, candidate.filename, candidate.isVideo);
    onToast(`Saved quietly to ${savedPath}`);
  } catch {
    onToast('Unable to save view-once media quietly');
  }
}

export function syncViewOnceButtons(enabled: boolean, onToast: (message: string) => void): void {
  const existing = document.querySelectorAll<HTMLButtonElement>('.vayu-viewonce-btn');
  if (!enabled) {
    for (const btn of Array.from(existing)) {
      btn.remove();
    }
    return;
  }

  const nodes = document.querySelectorAll<HTMLElement>(VIEW_ONCE_SELECTOR);
  for (const node of Array.from(nodes)) {
    if (node.querySelector('.vayu-viewonce-btn')) {
      continue;
    }
    const candidate = extractMediaCandidate(node);
    if (!candidate) {
      continue;
    }
    const style = window.getComputedStyle(node);
    if (style.position === 'static') {
      node.style.position = 'relative';
    }
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'vayu-viewonce-btn';
    btn.title = 'Save Quietly';
    btn.setAttribute('aria-label', 'Save Quietly');
    btn.innerHTML =
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>';
    btn.addEventListener('click', (evt) => {
      evt.preventDefault();
      evt.stopPropagation();
      void saveViewOnceElement(node, onToast);
    });
    node.appendChild(btn);
  }
}

export function findViewOnceTarget(target: EventTarget | null, enabled: boolean): HTMLElement | null {
  if (!enabled || !(target instanceof HTMLElement)) {
    return null;
  }
  return target.closest<HTMLElement>(VIEW_ONCE_SELECTOR);
}
