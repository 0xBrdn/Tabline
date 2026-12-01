import {
  normalizeWhitespace,
  estimateReadingTime,
  buildExtractiveSummary,
} from './text.js';
import { resolveRelativeUrl } from '../util/url.js';

const BOILERPLATE_SELECTORS = [
  'script',
  'style',
  'noscript',
  'svg',
  'canvas',
  'iframe',
  'nav',
  'header',
  'footer',
  'aside',
  'form',
  '[role="navigation"]',
  '[role="banner"]',
  '[role="contentinfo"]',
  '[aria-hidden="true"]',
  '.cookie-banner',
  '.newsletter',
  '.comments',
  '#comments',
];

function getMetaContent(doc, selectors) {
  for (const selector of selectors) {
    const el = doc.querySelector(selector);
    const val = el?.getAttribute('content') || el?.getAttribute('href');
    if (val && val.trim()) return val.trim();
  }
  return '';
}

function extractTitle(doc) {
  const ogTitle = getMetaContent(doc, [
    'meta[property="og:title"]',
    'meta[name="twitter:title"]',
  ]);
  if (ogTitle) return normalizeWhitespace(ogTitle);

  const h1 = doc.querySelector('article h1, main h1, h1');
  if (h1?.textContent) {
    const text = normalizeWhitespace(h1.textContent);
    if (text.length >= 4 && text.length <= 240) return text;
  }

  return normalizeWhitespace(doc.title || '') || 'Untitled article';
}

function scoreContainer(el) {
  const text = normalizeWhitespace(el.textContent || '');
  if (text.length < 180) return -1;

  const paragraphs = el.querySelectorAll('p, pre, blockquote, li');
  let paragraphTextLen = 0;
  for (const p of paragraphs) {
    paragraphTextLen += normalizeWhitespace(p.textContent || '').length;
  }

  let linkTextLen = 0;
  for (const a of el.querySelectorAll('a')) {
    linkTextLen += normalizeWhitespace(a.textContent || '').length;
  }

  // Penalize link-heavy navigation blocks masquerading as content
  const linkDensity = text.length > 0 ? linkTextLen / text.length : 1;
  if (linkDensity > 0.45) return -1;

  return paragraphTextLen * (1 - linkDensity);
}

function serializeCleanBlockText(root) {
  const blocks = root.querySelectorAll('h1, h2, h3, h4, p, pre, blockquote, li');
  if (blocks.length === 0) {
    return normalizeWhitespace(root.textContent || '');
  }

  const lines = [];
  for (const block of blocks) {
    // Skip nested blocks whose parent paragraph/item was already captured
    if (block.parentElement?.closest('p, pre, blockquote, li')) continue;

    const text = normalizeWhitespace(block.textContent || '');
    if (!text) continue;

    if (block.tagName === 'LI') {
      lines.push(`• ${text}`);
    } else {
      lines.push(text);
    }
  }

  return normalizeWhitespace(lines.join('\n\n'));
}

export function extractArticleFromHtml(html, baseUrl) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html || '', 'text/html');

  const title = extractTitle(doc);
  const canonicalHref = getMetaContent(doc, ['link[rel="canonical"]', 'meta[property="og:url"]']);
  const canonicalUrl = resolveRelativeUrl(canonicalHref, baseUrl) || baseUrl;
  const metaDescription = getMetaContent(doc, [
    'meta[property="og:description"]',
    'meta[name="description"]',
  ]);
  const publishedAt =
    getMetaContent(doc, [
      'meta[property="article:published_time"]',
      'meta[name="pubdate"]',
      'meta[name="date"]',
    ]) ||
    doc.querySelector('time[datetime]')?.getAttribute('datetime') ||
    null;

  for (const selector of BOILERPLATE_SELECTORS) {
    for (const node of doc.querySelectorAll(selector)) {
      node.remove();
    }
  }

  const semanticTarget = doc.querySelector('article, [role="main"], main');
  let bestNode = semanticTarget && scoreContainer(semanticTarget) > 0 ? semanticTarget : null;

  if (!bestNode) {
    let bestScore = 0;
    for (const candidate of doc.querySelectorAll('section, div, td')) {
      const score = scoreContainer(candidate);
      if (score > bestScore) {
        bestScore = score;
        bestNode = candidate;
      }
    }
  }

  const contentRoot = bestNode || doc.body;
  const content = contentRoot ? serializeCleanBlockText(contentRoot) : '';
  const excerpt = buildExtractiveSummary(content || metaDescription);

  return {
    title,
    canonicalUrl,
    content,
    excerpt,
    readingTimeMin: estimateReadingTime(content || excerpt),
    publishedAt,
  };
}