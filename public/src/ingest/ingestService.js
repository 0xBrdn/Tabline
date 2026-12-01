import { fetchResource, detectResourceKind } from '../net/client.js';
import { extractArticleFromHtml } from '../extract/html.js';
import { parseFeedXml } from '../extract/feed.js';
import { discoverFeedLinks } from '../extract/discover.js';
import { classifyItem } from '../triage/classifier.js';
import { normalizeUrl } from '../util/url.js';

const FEED_REFRESH_COOLDOWN_MS = 60 * 1000;

export function createIngestService(store, enrichment) {
  async function ingestFeedResource(feedUrl, xmlBody, existingFeed = null) {
    const parsedFeed = parseFeedXml(xmlBody, feedUrl);
    const feed = store.upsertFeed({
      ...(existingFeed || {}),
      url: feedUrl,
      title: existingFeed?.title && existingFeed.title !== feedUrl ? existingFeed.title : parsedFeed.title,
      lastFetchedAt: new Date().toISOString(),
      lastError: null,
    });

    const topics = store.getState().topics;
    const preparedItems = parsedFeed.entries.map((entry) => ({
      ...entry,
      sourceId: feed.id,
      sourceTitle: feed.title,
      topic: classifyItem(entry, {
        feedDefaultTopic: feed.defaultTopic,
        availableTopics: topics,
      }),
    }));

    const addedCount = store.addManyItems(preparedItems);
    if (addedCount > 0) {
      enrichment.scheduleIfReady();
    }

    return {
      kind: 'feed',
      feed,
      addedCount,
      totalEntries: parsedFeed.entries.length,
    };
  }

  async function ingestUrl(rawUrl) {
    const normalized = normalizeUrl(rawUrl);
    if (!normalized) {
      throw new Error('Please enter a valid http or https URL.');
    }

    const existingFeed = store.getState().feeds.find((f) => f.url === normalized) || null;
    const resource = await fetchResource(normalized);
    const finalNormalized = normalizeUrl(resource.finalUrl) || normalized;
    const kind = detectResourceKind(resource.contentType, resource.body);

    if (kind === 'feed') {
      return ingestFeedResource(finalNormalized, resource.body, existingFeed);
    }

    const extracted = extractArticleFromHtml(resource.body, finalNormalized);
    const discoveredFeeds = discoverFeedLinks(resource.body, finalNormalized);
    const canonicalUrl = normalizeUrl(extracted.canonicalUrl) || finalNormalized;
    const topic = classifyItem(
      { ...extracted, canonicalUrl },
      { availableTopics: store.getState().topics }
    );

    const result = store.upsertItem({
      canonicalUrl,
      originalUrl: normalized,
      title: extracted.title,
      content: extracted.content,
      excerpt: extracted.excerpt,
      readingTimeMin: extracted.readingTimeMin,
      publishedAt: extracted.publishedAt,
      topic,
    });

    if (result?.created) {
      enrichment.scheduleIfReady();
    }

    return {
      kind: 'article',
      item: result.item,
      created: result.created,
      discoveredFeeds,
    };
  }

  async function refreshFeed(feedId, { force = false } = {}) {
    const feed = store.getState().feeds.find((f) => f.id === feedId);
    if (!feed) {
      throw new Error('Feed not found.');
    }

    if (!force && feed.lastFetchedAt) {
      const elapsed = Date.now() - Date.parse(feed.lastFetchedAt);
      if (elapsed >= 0 && elapsed < FEED_REFRESH_COOLDOWN_MS) {
        const waitSec = Math.ceil((FEED_REFRESH_COOLDOWN_MS - elapsed) / 1000);
        throw new Error(`Feed refreshed recently — wait ${waitSec}s before polling again.`);
      }
    }

    try {
      const resource = await fetchResource(feed.url);
      return await ingestFeedResource(feed.url, resource.body, feed);
    } catch (err) {
      store.upsertFeed({
        ...feed,
        lastFetchedAt: new Date().toISOString(),
        lastError: err.message || 'Refresh failed',
      });
      throw err;
    }
  }

  async function refreshAllFeeds({ force = false } = {}) {
    const feeds = [...store.getState().feeds];
    let totalAdded = 0;
    let failedCount = 0;
    let skippedCount = 0;

    for (const feed of feeds) {
      if (!force && feed.lastFetchedAt) {
        const elapsed = Date.now() - Date.parse(feed.lastFetchedAt);
        if (elapsed >= 0 && elapsed < FEED_REFRESH_COOLDOWN_MS) {
          skippedCount += 1;
          continue;
        }
      }

      try {
        const res = await refreshFeed(feed.id, { force: true });
        totalAdded += res.addedCount;
      } catch {
        failedCount += 1;
      }
    }

    return { totalAdded, failedCount, skippedCount, totalFeeds: feeds.length };
  }

  return {
    ingestUrl,
    refreshFeed,
    refreshAllFeeds,
  };
}