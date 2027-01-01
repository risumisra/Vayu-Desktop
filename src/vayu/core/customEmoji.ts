import type { CustomEmojiEntity } from '../types';
import { VAYU_LINKS } from '../constants';

export const VAYU_EMOJI_URL_PATTERN = /^https:\/\/vayu\.barbarik\.dev\/e\/(\d+)$/;
export const VAYU_BIO_MD_PATTERN = /\[([^\]]+)]\(https:\/\/vayu\.barbarik\.dev\/e\/(\d+)\)/g;

export interface TransformedOutgoingMessage {
  entities: Array<{
    type: 'textUrl' | 'customEmoji';
    offset: number;
    length: number;
    url?: string;
    documentId?: string;
  }>;
  noWebPage: boolean;
}

export function encodeOutgoingCustomEmojis(
  entities: CustomEmojiEntity[],
  hasRealPremium: boolean,
  featureEnabled: boolean,
): TransformedOutgoingMessage {
  if (hasRealPremium || !featureEnabled || entities.length === 0) {
    return {
      entities: entities.map((e) => ({
        type: 'customEmoji',
        offset: e.offset,
        length: e.length,
        documentId: e.documentId,
      })),
      noWebPage: false,
    };
  }

  let convertedAny = false;
  const mapped = entities.map((e) => {
    const validId = /^\d+$/.test(e.documentId) && BigInt(e.documentId) > 0n;
    if (validId) {
      convertedAny = true;
      return {
        type: 'textUrl' as const,
        offset: e.offset,
        length: e.length,
        url: `${VAYU_LINKS.emojiPrefix}${e.documentId}`,
      };
    }
    return {
      type: 'customEmoji' as const,
      offset: e.offset,
      length: e.length,
      documentId: e.documentId,
    };
  });

  return {
    entities: mapped,
    noWebPage: convertedAny,
  };
}

export function decodeIncomingCustomEmojis(
  entities: CustomEmojiEntity[],
  featureEnabled: boolean,
): CustomEmojiEntity[] {
  if (!featureEnabled || entities.length === 0) {
    return entities;
  }
  return entities.map((entity) => {
    if (!entity.url) {
      return entity;
    }
    const match = VAYU_EMOJI_URL_PATTERN.exec(entity.url);
    if (!match) {
      return entity;
    }
    const docId = match[1];
    if (!docId || BigInt(docId) <= 0n) {
      return entity;
    }
    return {
      offset: entity.offset,
      length: entity.length,
      documentId: docId,
      local: true,
    };
  });
}

export function encodeBioCustomEmoji(fallbackEmoji: string, documentId: string): string {
  return `[${fallbackEmoji}](${VAYU_LINKS.emojiPrefix}${documentId})`;
}

export interface ParsedBioSegment {
  kind: 'text' | 'emoji';
  value: string;
  documentId?: string;
}

export function parseBioWithCustomEmojis(bio: string, featureEnabled: boolean): ParsedBioSegment[] {
  if (!featureEnabled || !bio.includes(VAYU_LINKS.emojiPrefix)) {
    return [{ kind: 'text', value: bio }];
  }
  const segments: ParsedBioSegment[] = [];
  const regex = new RegExp(VAYU_BIO_MD_PATTERN.source, 'g');
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(bio)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ kind: 'text', value: bio.slice(lastIndex, match.index) });
    }
    segments.push({ kind: 'emoji', value: match[1], documentId: match[2] });
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < bio.length) {
    segments.push({ kind: 'text', value: bio.slice(lastIndex) });
  }
  return segments;
}

export function extractEmojiIdFromUrl(url: string): string | null {
  const match = VAYU_EMOJI_URL_PATTERN.exec(url.trim());
  if (!match) {
    return null;
  }
  return BigInt(match[1]) > 0n ? match[1] : null;
}
