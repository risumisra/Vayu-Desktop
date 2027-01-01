const compiledCache = new Map<string, RegExp | null>();

export function shouldFilterMessage(text: string, patterns: string[], enabled: boolean): boolean {
  if (!enabled || !text || patterns.length === 0) {
    return false;
  }
  for (const raw of patterns) {
    const trimmed = raw.trim();
    if (!trimmed) {
      continue;
    }
    let re = compiledCache.get(trimmed);
    if (re === undefined) {
      try {
        re = new RegExp(trimmed, 'i');
      } catch {
        re = null;
      }
      compiledCache.set(trimmed, re);
    }
    if (re && re.test(text)) {
      return true;
    }
  }
  return false;
}
