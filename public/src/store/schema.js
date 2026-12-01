export const SCHEMA_VERSION = 1;

export const ITEM_STATUSES = Object.freeze(['inbox', 'saved', 'archived']);

export const DEFAULT_TOPICS = Object.freeze([
  'engineering',
  'security',
  'design',
  'ai',
  'changelogs',
  'uncategorized',
]);

export function createId(prefix = 'id') {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function createItem(input = {}) {
  const now = new Date().toISOString();
  const status = ITEM_STATUSES.includes(input.status) ? input.status : 'inbox';

  return {
    id: input.id || createId('itm'),
    canonicalUrl: input.canonicalUrl || '',
    originalUrl: input.originalUrl || input.canonicalUrl || '',
    title: (input.title || '').trim() || 'Untitled link',
    domain: (input.domain || '').toLowerCase(),
    content: input.content || '',
    excerpt: input.excerpt || '',
    readingTimeMin: Math.max(1, Number(input.readingTimeMin) || 1),
    topic: input.topic || 'uncategorized',
    tags: Array.isArray(input.tags) ? [...new Set(input.tags.filter(Boolean))] : [],
    aiSummary: input.aiSummary || null,
    aiContentHash: input.aiContentHash || null,
    status,
    sourceId: input.sourceId || null,
    sourceTitle: input.sourceTitle || null,
    publishedAt: input.publishedAt || null,
    createdAt: input.createdAt || now,
    updatedAt: input.updatedAt || now,
  };
}

export function createFeed(input = {}) {
  const now = new Date().toISOString();

  return {
    id: input.id || createId('feed'),
    url: input.url || '',
    title: (input.title || '').trim() || input.url || 'Untitled feed',
    defaultTopic: input.defaultTopic || null,
    lastFetchedAt: input.lastFetchedAt || null,
    lastError: input.lastError || null,
    createdAt: input.createdAt || now,
  };
}

export function createInitialState() {
  return {
    version: SCHEMA_VERSION,
    items: [],
    feeds: [],
    topics: [...DEFAULT_TOPICS],
    settings: {
      aiEnabled: false,
      ollamaModel: 'llama3.2',
    },
  };
}