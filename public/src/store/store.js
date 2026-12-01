import { createItem, createFeed, ITEM_STATUSES } from './schema.js';
import { normalizeUrl, extractDomain } from '../util/url.js';
import { loadPersistedState, savePersistedState } from './persistence.js';

export function createStore() {
  const persisted = loadPersistedState();

  let state = {
    ...persisted,
    ui: {
      activeStatus: 'inbox',
      activeTopic: 'all',
      selectedItemId: null,
      readerOpen: false,
      digestOpen: false,
      feedsModalOpen: false,
      aiStatus: persisted.settings.aiEnabled ? 'checking' : 'off',
    },
  };

  const listeners = new Set();
  let saveTimer = null;

  function schedulePersist() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      savePersistedState(state);
    }, 150);
  }

  function emit() {
    for (const listener of listeners) {
      listener(state);
    }
  }

  function getState() {
    return state;
  }

  function subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  function setUi(patch) {
    state = {
      ...state,
      ui: { ...state.ui, ...patch },
    };
    emit();
  }

  function upsertItem(rawInput) {
    const canonicalUrl = normalizeUrl(rawInput.canonicalUrl || rawInput.originalUrl);
    if (!canonicalUrl) return null;

    const existingIndex = state.items.findIndex((item) => item.canonicalUrl === canonicalUrl);
    const now = new Date().toISOString();

    if (existingIndex !== -1) {
      const existing = state.items[existingIndex];
      const merged = createItem({
        ...existing,
        ...rawInput,
        id: existing.id,
        canonicalUrl,
        domain: extractDomain(canonicalUrl),
        status: existing.status,
        createdAt: existing.createdAt,
        updatedAt: now,
      });

      const nextItems = [...state.items];
      nextItems[existingIndex] = merged;
      state = { ...state, items: nextItems };
      schedulePersist();
      emit();
      return { item: merged, created: false };
    }

    const item = createItem({
      ...rawInput,
      canonicalUrl,
      originalUrl: rawInput.originalUrl || canonicalUrl,
      domain: extractDomain(canonicalUrl),
    });

    state = {
      ...state,
      items: [item, ...state.items],
    };
    schedulePersist();
    emit();
    return { item, created: true };
  }

  function addManyItems(rawItems) {
    const byUrl = new Map(state.items.map((item) => [item.canonicalUrl, item]));
    let addedCount = 0;

    for (const raw of rawItems) {
      const canonicalUrl = normalizeUrl(raw.canonicalUrl || raw.originalUrl);
      if (!canonicalUrl || byUrl.has(canonicalUrl)) continue;

      const item = createItem({
        ...raw,
        canonicalUrl,
        originalUrl: raw.originalUrl || canonicalUrl,
        domain: extractDomain(canonicalUrl),
      });
      byUrl.set(canonicalUrl, item);
      addedCount += 1;
    }

    if (addedCount > 0) {
      const sorted = Array.from(byUrl.values()).sort(
        (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
      );
      state = { ...state, items: sorted };
      schedulePersist();
      emit();
    }

    return addedCount;
  }

  function setItemStatus(itemId, status) {
    if (!ITEM_STATUSES.includes(status)) return;
    const now = new Date().toISOString();

    state = {
      ...state,
      items: state.items.map((item) =>
        item.id === itemId ? { ...item, status, updatedAt: now } : item
      ),
    };
    schedulePersist();
    emit();
  }

  function patchItem(itemId, patch) {
    const now = new Date().toISOString();
    state = {
      ...state,
      items: state.items.map((item) =>
        item.id === itemId ? { ...item, ...patch, updatedAt: now } : item
      ),
    };
    schedulePersist();
    emit();
  }

  function upsertFeed(rawFeed) {
    const normalizedUrl = normalizeUrl(rawFeed.url);
    if (!normalizedUrl) return null;

    const existing = state.feeds.find((f) => f.url === normalizedUrl);
    if (existing) {
      const updated = createFeed({ ...existing, ...rawFeed, id: existing.id, url: normalizedUrl });
      state = {
        ...state,
        feeds: state.feeds.map((f) => (f.id === existing.id ? updated : f)),
      };
      schedulePersist();
      emit();
      return updated;
    }

    const feed = createFeed({ ...rawFeed, url: normalizedUrl });
    state = {
      ...state,
      feeds: [...state.feeds, feed],
    };
    schedulePersist();
    emit();
    return feed;
  }

  function removeFeed(feedId) {
    state = {
      ...state,
      feeds: state.feeds.filter((f) => f.id !== feedId),
    };
    schedulePersist();
    emit();
  }

  function updateSettings(patch) {
    state = {
      ...state,
      settings: { ...state.settings, ...patch },
    };
    schedulePersist();
    emit();
  }

  function replacePersistedData(nextPersisted) {
    state = {
      ...state,
      items: nextPersisted.items,
      feeds: nextPersisted.feeds,
      topics: nextPersisted.topics,
      settings: nextPersisted.settings,
      ui: {
        ...state.ui,
        selectedItemId: null,
        readerOpen: false,
      },
    };
    savePersistedState(state);
    emit();
  }

  return {
    getState,
    subscribe,
    setUi,
    upsertItem,
    addManyItems,
    setItemStatus,
    patchItem,
    upsertFeed,
    removeFeed,
    updateSettings,
    replacePersistedData,
  };
}