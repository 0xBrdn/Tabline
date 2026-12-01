import { resolveRelativeUrl } from '../util/url.js';

const FEED_MIME_TYPES = new Set([
  'application/rss+xml',
  'application/atom+xml',
  'application/rdf+xml',
  'application/feed+json',
]);

export function discoverFeedLinks(html, baseUrl) {
  if (!html) return [];

  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  const links = Array.from(doc.querySelectorAll('link[rel~="alternate"][href]'));
  const discovered = [];
  const seen = new Set();

  for (const link of links) {
    const type = (link.getAttribute('type') || '').toLowerCase().split(';')[0].trim();
    if (!FEED_MIME_TYPES.has(type)) continue;

    const href = resolveRelativeUrl(link.getAttribute('href'), baseUrl);
    if (!href || seen.has(href)) continue;

    seen.add(href);
    discovered.push({
      url: href,
      title: (link.getAttribute('title') || '').trim() || href,
      type,
    });
  }

  return discovered;
}