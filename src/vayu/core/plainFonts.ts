import type { VayuConfig } from '../types';

const MAX_CACHE_ENTRIES = 1200;
const normalizedCache = new Map<string, string>();

const LOOKALIKE_MAP: Record<string, string> = {
  '\u0430': 'a', '\u0435': 'e', '\u043E': 'o', '\u0440': 'p', '\u0441': 'c', '\u0443': 'y', '\u0445': 'x',
  '\u0410': 'A', '\u0412': 'B', '\u0415': 'E', '\u041A': 'K', '\u041C': 'M', '\u041D': 'H', '\u041E': 'O',
  '\u0420': 'P', '\u0421': 'C', '\u0422': 'T', '\u0425': 'X',
  '\u03B1': 'a', '\u03B5': 'e', '\u03BF': 'o', '\u03C1': 'p', '\u03BA': 'k',
};

const EMOJI_RANGE_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu;
const EXTRA_SIGNS_RE = /[~\u0060^|_*<>\\[\]{}]+/g;

function normalizeKey(input: string, cfg: VayuConfig, isName: boolean): string {
  return [
    isName ? 'N' : 'M',
    cfg.stripEmojisFromNames ? 1 : 0,
    cfg.stripExtraSpaces ? 1 : 0,
    cfg.stripExtraSigns ? 1 : 0,
    cfg.aggressiveLookalikeFilter ? 1 : 0,
    input,
  ].join('|');
}

export function clearPlainFontCache(): void {
  normalizedCache.clear();
}

export function normalizePlainFont(input: string, cfg: VayuConfig, isName: boolean): string {
  if (!input) {
    return input;
  }
  if (isName && !cfg.plainFontsNames) {
    return input;
  }
  if (!isName && !cfg.plainFontsMessages) {
    return input;
  }

  const key = normalizeKey(input, cfg, isName);
  const cached = normalizedCache.get(key);
  if (cached !== undefined) {
    return cached;
  }

  let output = input.normalize('NFKC');

  if (cfg.aggressiveLookalikeFilter) {
    let mapped = '';
    for (const ch of output) {
      mapped += LOOKALIKE_MAP[ch] ?? ch;
    }
    output = mapped;
  }

  if (isName && cfg.stripEmojisFromNames) {
    output = output.replace(EMOJI_RANGE_RE, '');
  }

  if (cfg.stripExtraSigns) {
    output = output.replace(EXTRA_SIGNS_RE, ' ');
  }

  if (cfg.stripExtraSpaces) {
    output = output.replace(/\s{2,}/g, ' ').trim();
  }

  if (normalizedCache.size >= MAX_CACHE_ENTRIES) {
    const oldest = normalizedCache.keys().next().value;
    if (oldest !== undefined) {
      normalizedCache.delete(oldest);
    }
  }
  normalizedCache.set(key, output);
  return output;
}
