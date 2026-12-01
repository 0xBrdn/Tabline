const WORDS_PER_MINUTE = 225;

const HTML_ENTITY_MAP = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
  '&nbsp;': ' ',
  '&mdash;': '—',
  '&ndash;': '–',
  '&hellip;': '…',
};

export function decodeHtmlEntities(input) {
  if (!input) return '';
  return input
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&[a-zA-Z0-9#]+;/g, (entity) => HTML_ENTITY_MAP[entity] || entity);
}

export function normalizeWhitespace(text) {
  if (!text) return '';
  return text
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t\f\v]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function stripHtmlTags(html) {
  if (!html) return '';
  const withBreaks = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<(br|hr)\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6]|blockquote|pre|tr)>/gi, '\n\n');

  const withoutTags = withBreaks.replace(/<[^>]+>/g, ' ');
  return normalizeWhitespace(decodeHtmlEntities(withoutTags));
}

export function estimateReadingTime(text) {
  if (!text) return 1;
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / WORDS_PER_MINUTE));
}

export function buildExtractiveSummary(text, maxChars = 280) {
  const clean = normalizeWhitespace(text).replace(/\n+/g, ' ');
  if (!clean) return '';

  const sentences = clean.match(/[^.!?]+[.!?]+(?=\s|$)/g);
  if (!sentences || sentences.length === 0) {
    return clean.length <= maxChars ? clean : `${clean.slice(0, maxChars - 1).trimEnd()}…`;
  }

  let summary = sentences[0].trim();
  if (sentences.length > 1 && summary.length + sentences[1].trim().length + 1 <= maxChars) {
    summary = `${summary} ${sentences[1].trim()}`;
  }

  if (summary.length > maxChars) {
    return `${summary.slice(0, maxChars - 1).trimEnd()}…`;
  }

  return summary;
}