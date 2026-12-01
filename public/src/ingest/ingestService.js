import { fetchResource, detectResourceKind } from '../net/client.js';
import { extractArticleFromHtml } from '../extract/html.js';
import { parseFeedXml } from '../extract/feed.js';
import { classifyItem } from '../triage/classifier.js';
import { normalizeUrl } from '../util/url.js';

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
    };
  }

  async function refreshFeed(feedId) {
    const feed = store.getState().feeds.find((f) => f.id === feedId);
    if (!feed) {
      throw new Error('Feed not found.');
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

  async function refreshAllFeeds() {
    const feeds = [...store.getState().feeds];
    let totalAdded = 0;
    let failedCount = 0;

    for (const feed of feeds) {
      try {
        const res = await refreshFeed(feed.id);
        totalAdded += res.addedCount;
      } catch {
        failedCount += 1;
      }
    }

    return { totalAdded, failedCount, totalFeeds: feeds.length };
  }

  return {
    ingestUrl,
    refreshFeed,
    refreshAllFeeds,
  };
}