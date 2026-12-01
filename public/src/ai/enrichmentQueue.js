import { createOllamaAdapter, computeContentHash } from './ollamaAdapter.js';

export function createEnrichmentCoordinator(store) {
  let adapter = createOllamaAdapter({ model: store.getState().settings.ollamaModel });
  let isProcessing = false;
  const attemptedHashes = new Set();

  function syncModelIfNeeded() {
    const configuredModel = store.getState().settings.ollamaModel;
    adapter = createOllamaAdapter({ model: configuredModel });
  }

  async function verifyConnection() {
    const state = store.getState();
    if (!state.settings.aiEnabled) {
      store.setUi({ aiStatus: 'off' });
      return false;
    }

    syncModelIfNeeded();
    store.setUi({ aiStatus: 'checking' });

    const health = await adapter.checkHealth();
    if (!store.getState().settings.aiEnabled) {
      store.setUi({ aiStatus: 'off' });
      return false;
    }

    if (health.reachable && health.hasModel) {
      store.setUi({ aiStatus: 'ready' });
      return true;
    }

    store.setUi({ aiStatus: 'error' });
    return false;
  }

  function needsEnrichment(item) {
    if (item.status !== 'inbox') return false;
    const currentHash = computeContentHash(item);
    if (item.aiContentHash === currentHash && item.aiSummary) return false;
    const attemptKey = `${item.id}:${currentHash}`;
    if (attemptedHashes.has(attemptKey)) return false;
    return true;
  }

  async function processQueue() {
    if (isProcessing) return;
    const initialState = store.getState();
    if (!initialState.settings.aiEnabled || initialState.ui.aiStatus !== 'ready') {
      return;
    }

    isProcessing = true;

    try {
      while (true) {
        const currentState = store.getState();
        if (!currentState.settings.aiEnabled || currentState.ui.aiStatus !== 'ready') {
          break;
        }

        const nextItem = currentState.items.find(needsEnrichment);
        if (!nextItem) break;

        const hash = computeContentHash(nextItem);
        attemptedHashes.add(`${nextItem.id}:${hash}`);

        const result = await adapter.enrichItem(nextItem, currentState.topics);
        if (!store.getState().settings.aiEnabled) break;

        if (!result) {
          // Re-verify health silently; fall back without disrupting user workflow
          const stillAlive = await verifyConnection();
          if (!stillAlive) break;
          continue;
        }

        const patch = {
          aiContentHash: result.contentHash,
        };
        if (result.takeaway) {
          patch.aiSummary = result.takeaway;
        }
        if (result.topic && nextItem.topic === 'uncategorized') {
          patch.topic = result.topic;
        }

        store.patchItem(nextItem.id, patch);
      }
    } finally {
      isProcessing = false;
    }
  }

  async function toggleAi(enabled) {
    store.updateSettings({ aiEnabled: Boolean(enabled) });
    if (!enabled) {
      store.setUi({ aiStatus: 'off' });
      return false;
    }

    const ready = await verifyConnection();
    if (ready) {
      void processQueue();
    }
    return ready;
  }

  function scheduleIfReady() {
    const state = store.getState();
    if (state.settings.aiEnabled && state.ui.aiStatus === 'ready') {
      void processQueue();
    }
  }

  return {
    verifyConnection,
    toggleAi,
    scheduleIfReady,
  };
}