import {
  SCHEMA_VERSION,
  DEFAULT_TOPICS,
  createInitialState,
  createItem,
  createFeed,
} from './schema.js';

const STORAGE_KEY = 'tabline.state.v1';

function migrateState(raw) {
  const base = createInitialState();
  if (!raw || typeof raw !== 'object') {
    return base;
  }

  const items = Array.isArray(raw.items)
    ? raw.items.map((entry) => createItem(entry)).filter((item) => Boolean(item.canonicalUrl))
    : [];

  const feeds = Array.isArray(raw.feeds)
    ? raw.feeds.map((entry) => createFeed(entry)).filter((feed) => Boolean(feed.url))
    : [];

  const customTopics = Array.isArray(raw.topics) ? raw.topics.filter(Boolean) : [];
  const topics = [...new Set([...DEFAULT_TOPICS, ...customTopics])];

  const settings = {
    aiEnabled: Boolean(raw.settings?.aiEnabled),
    ollamaModel: typeof raw.settings?.ollamaModel === 'string' && raw.settings.ollamaModel.trim()
      ? raw.settings.ollamaModel.trim()
      : base.settings.ollamaModel,
  };

  return {
    version: SCHEMA_VERSION,
    items,
    feeds,
    topics,
    settings,
  };
}

export function loadPersistedState() {
  try {
    const serialized = window.localStorage.getItem(STORAGE_KEY);
    if (!serialized) {
      return createInitialState();
    }
    return migrateState(JSON.parse(serialized));
  } catch {
    return createInitialState();
  }
}

export function savePersistedState(state) {
  try {
    const snapshot = {
      version: SCHEMA_VERSION,
      items: state.items,
      feeds: state.feeds,
      topics: state.topics,
      settings: state.settings,
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
    return true;
  } catch {
    return false;
  }
}

export function serializeBackup(state) {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      version: SCHEMA_VERSION,
      items: state.items,
      feeds: state.feeds,
      topics: state.topics,
      settings: state.settings,
    },
    null,
    2
  );
}

export function parseBackup(jsonText) {
  const parsed = JSON.parse(jsonText);
  return migrateState(parsed);
}