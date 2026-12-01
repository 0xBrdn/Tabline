import {
  stripHtmlTags,
  normalizeWhitespace,
  estimateReadingTime,
  buildExtractiveSummary,
} from './text.js';
import { resolveRelativeUrl } from '../util/url.js';

function firstText(parent, selectors) {
  for (const selector of selectors) {
    const el = parent.querySelector(selector);
    if (el?.textContent && el.textContent.trim()) {
      return el.textContent.trim();
    }
  }
  return '';
}

function getEncodedContent(entry) {
  const allElements = entry.getElementsByTagName('*');
  for (const el of allElements) {
    const local = (el.localName || el.nodeName || '').toLowerCase();
    if (local === 'encoded' || local === 'content') {
      if (el.textContent && el.textContent.trim()) {
        return el.textContent.trim();
      }
    }
  }
  return '';
}

function extractEntryLink(entry, feedUrl) {
  const links = Array.from(entry.querySelectorAll('link'));
  for (const link of links) {
    const rel = (link.getAttribute('rel') || 'alternate').toLowerCase();
    const href = link.getAttribute('href');
    if (href && (rel === 'alternate' || rel === '')) {
      const resolved = resolveRelativeUrl(href, feedUrl);
      if (resolved) return resolved;
    }
  }

  for (const link of links) {
    const textHref = link.textContent?.trim();
    if (textHref) {
      const resolved = resolveRelativeUrl(textHref, feedUrl);
      if (resolved) return resolved;
    }
  }

  const guid = firstText(entry, ['guid']);
  if (guid && /^https?:\/\//i.test(guid)) {
    return resolveRelativeUrl(guid, feedUrl);
  }

  return null;
}

function parseDateIso(rawDate) {
  if (!rawDate) return null;
  const parsed = Date.parse(rawDate.trim());
  if (Number.isNaN(parsed)) return null;
  return new Date(parsed).toISOString();
}

function sanitizeMalformedXml(xmlText) {
  return xmlText
    .replace(/^\uFEFF/, '')
    .replace(/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/g, '&amp;');
}

export function parseFeedXml(xmlText, feedUrl) {
  const parser = new DOMParser();
  const cleaned = sanitizeMalformedXml(xmlText || '');

  let doc = parser.parseFromString(cleaned, 'application/xml');
  if (doc.querySelector('parsererror')) {
    // Fallback to lenient HTML parser for feeds with unclosed tags
    doc = parser.parseFromString(cleaned, 'text/html');
  }

  const isAtom = Boolean(doc.querySelector('feed > entry, entry'));
  const feedTitle = normalizeWhitespace(
    stripHtmlTags(firstText(doc, ['feed > title', 'channel > title', 'title']))
  ) || feedUrl;

  const rawEntries = isAtom
    ? Array.from(doc.querySelectorAll('entry'))
    : Array.from(doc.querySelectorAll('item'));

  const entries = [];

  for (const entry of rawEntries) {
    const url = extractEntryLink(entry, feedUrl);
    if (!url) continue;

    const rawTitle = firstText(entry, ['title']);
    const title = normalizeWhitespace(stripHtmlTags(rawTitle)) || url;

    const encoded = getEncodedContent(entry);
    const description = firstText(entry, ['summary', 'description']);
    const cleanContent = stripHtmlTags(encoded || description);
    const excerpt = buildExtractiveSummary(cleanContent);
    const publishedAt = parseDateIso(
      firstText(entry, ['published', 'updated', 'pubDate', 'date'])
    );

    entries.push({
      canonicalUrl: url,
      originalUrl: url,
      title,
      content: cleanContent,
      excerpt,
      readingTimeMin: estimateReadingTime(cleanContent),
      publishedAt,
    });
  }

  return {
    title: feedTitle,
    entries,
  };
}