import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeUrl, extractDomain } from '../public/src/util/url.js';
import { classifyItem } from '../public/src/triage/classifier.js';
import {
  estimateReadingTime,
  buildExtractiveSummary,
  stripHtmlTags,
} from '../public/src/extract/text.js';
import { buildMarkdownDigest } from '../public/src/ui/digestModal.js';

test('normalizeUrl strips tracking params, fragments, and www prefix', () => {
  const dirty =
    'http://www.Example.com/blog/post/?utm_source=hn&b=2&a=1&fbclid=xyz123#comments';
  assert.equal(normalizeUrl(dirty), 'https://example.com/blog/post?a=1&b=2');
});

test('normalizeUrl preserves http for localhost', () => {
  assert.equal(normalizeUrl('http://localhost:11434/api/tags/'), 'http://localhost:11434/api/tags');
});

test('extractDomain returns normalized hostname', () => {
  assert.equal(extractDomain('https://www.martinfowler.com/articles/'), 'martinfowler.com');
});

test('classifyItem matches domain rules, feed defaults, and keyword scores', () => {
  assert.equal(
    classifyItem({ canonicalUrl: 'https://github.com/org/repo/releases/tag/v2.0.0', title: 'v2.0.0' }),
    'changelogs'
  );

  assert.equal(
    classifyItem(
      { canonicalUrl: 'https://example.com/post', title: 'Random thought' },
      { feedDefaultTopic: 'design', availableTopics: ['design', 'engineering'] }
    ),
    'design'
  );

  assert.equal(
    classifyItem({
      canonicalUrl: 'https://example.com/sec',
      title: 'Critical CVE-2026-1234 remote exploit analysis',
      excerpt: 'Details on privilege escalation and TLS authentication bypass.',
    }),
    'security'
  );

  assert.equal(
    classifyItem({
      canonicalUrl: 'https://example.com/cooking',
      title: 'Sourdough starter hydration ratios',
      excerpt: 'Flour and water weights for weekend baking.',
    }),
    'uncategorized'
  );
});

test('text utilities estimate reading time and produce clean extractive summaries', () => {
  const words = Array.from({ length: 450 }, () => 'word').join(' ');
  assert.equal(estimateReadingTime(words), 2);

  const stripped = stripHtmlTags('<p>Hello <b>world</b> &amp; friends.</p><script>alert(1)</script>');
  assert.equal(stripped, 'Hello world & friends.');

  const summary = buildExtractiveSummary(
    'First sentence explains the core idea. Second sentence adds concrete context. Third sentence is extra.',
    120
  );
  assert.equal(
    summary,
    'First sentence explains the core idea. Second sentence adds concrete context.'
  );
});

test('buildMarkdownDigest formats grouped unread items cleanly', () => {
  const md = buildMarkdownDigest([
    {
      topic: 'engineering',
      items: [
        {
          title: 'SQLite in Production',
          originalUrl: 'https://example.com/sqlite',
          domain: 'example.com',
          readingTimeMin: 6,
          aiSummary: 'WAL mode and busy timeouts prevent lock contention.',
        },
      ],
    },
  ]);

  assert.match(md, /# Tabline Daily Digest/);
  assert.match(md, /## #engineering \(1\)/);
  assert.match(md, /- \[SQLite in Production\]\(https:\/\/example\.com\/sqlite\) — \*example\.com\* \(6 min\)/);
  assert.match(md, /> WAL mode and busy timeouts prevent lock contention\./);
});