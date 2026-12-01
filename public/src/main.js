import { createStore } from './store/store.js';
import {
  selectFilteredItems,
  selectStatusCounts,
  selectTopicCounts,
  selectSelectedItem,
} from './store/selectors.js';
import { createEnrichmentCoordinator } from './ai/enrichmentQueue.js';
import { createIngestService } from './ingest/ingestService.js';
import { createToastController } from './ui/toast.js';
import { renderReaderPane } from './ui/readerView.js';
import { attachKeyboardNavigation } from './ui/keyboard.js';
import { renderDigestModal } from './ui/digestModal.js';
import { renderFeedsModal } from './ui/feedsModal.js';

const store = createStore();
const enrichment = createEnrichmentCoordinator(store);
const ingest = createIngestService(store, enrichment);

const dom = {
  quickAddForm: document.getElementById('quick-add-form'),
  quickAddInput: document.getElementById('quick-add-input'),
  toastBanner: document.getElementById('toast-banner'),
  countInbox: document.getElementById('count-inbox'),
  countSaved: document.getElementById('count-saved'),
  countArchived: document.getElementById('count-archived'),
  statusTabs: document.getElementById('status-tabs'),
  topicPills: document.getElementById('topic-pills'),
  itemList: document.getElementById('item-list'),
  emptyState: document.getElementById('empty-state'),
  readerPane: document.getElementById('reader-pane'),
  readerContent: document.getElementById('reader-content'),
  aiToggle: document.getElementById('ai-toggle'),
  aiStatusDot: document.getElementById('ai-status-dot'),
  btnDigest: document.getElementById('btn-digest'),
  btnFeeds: document.getElementById('btn-feeds'),
  modalBackdrop: document.getElementById('modal-backdrop'),
};

const toast = createToastController(dom.toastBanner);

function renderStatusTabs(state) {
  const counts = selectStatusCounts(state);
  dom.countInbox.textContent = String(counts.inbox);
  dom.countSaved.textContent = String(counts.saved);
  dom.countArchived.textContent = String(counts.archived);

  for (const btn of dom.statusTabs.querySelectorAll('.tab-btn')) {
    const active = btn.dataset.status === state.ui.activeStatus;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  }
}

function renderTopicPills(state) {
  const counts = selectTopicCounts(state);
  const topics = ['all', ...state.topics];
  dom.topicPills.innerHTML = '';

  for (const topic of topics) {
    const count = counts[topic] || 0;
    if (topic !== 'all' && count === 0 && state.ui.activeTopic !== topic) {
      continue;
    }

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'topic-pill';
    if (state.ui.activeTopic === topic) {
      btn.classList.add('is-active');
    }
    btn.dataset.topic = topic;
    btn.textContent = `${topic} (${count})`;
    dom.topicPills.appendChild(btn);
  }
}

function renderItems(state) {
  const items = selectFilteredItems(state);
  dom.itemList.innerHTML = '';

  if (items.length === 0) {
    dom.emptyState.hidden = false;
    dom.emptyState.textContent =
      state.ui.activeStatus === 'inbox'
        ? 'Inbox is clear. Paste an article or RSS feed URL above to begin.'
        : `No ${state.ui.activeStatus} items in this view.`;
    return;
  }

  dom.emptyState.hidden = true;

  for (const item of items) {
    const li = document.createElement('li');
    li.className = 'item-card';
    li.dataset.id = item.id;
    if (item.id === state.ui.selectedItemId) {
      li.classList.add('is-selected');
    }

    const meta = document.createElement('div');
    meta.className = 'item-meta';
    const aiBadge = item.aiSummary ? ' · ai' : '';
    meta.textContent = `${item.domain} · ${item.readingTimeMin} min · #${item.topic}${aiBadge}`;

    const title = document.createElement('h2');
    title.className = 'item-title';
    title.textContent = item.title;

    li.append(meta, title);

    const summaryText = item.aiSummary || item.excerpt;
    if (summaryText) {
      const excerpt = document.createElement('p');
      excerpt.className = 'item-excerpt';
      excerpt.textContent = summaryText;
      li.appendChild(excerpt);
    }

    dom.itemList.appendChild(li);
  }
}

function renderAiStatus(state) {
  dom.aiToggle.checked = state.settings.aiEnabled;
  dom.aiStatusDot.className = 'status-dot';
  if (!state.settings.aiEnabled) {
    dom.aiStatusDot.classList.add('status-off');
  } else if (state.ui.aiStatus === 'ready') {
    dom.aiStatusDot.classList.add('status-ready');
  } else {
    dom.aiStatusDot.classList.add('status-error');
  }
}

function render(state) {
  renderStatusTabs(state);
  renderTopicPills(state);
  renderItems(state);
  renderReaderPane({
    paneEl: dom.readerPane,
    contentEl: dom.readerContent,
    state,
    selectedItem: selectSelectedItem(state),
    actions: {
      onSetStatus(itemId, status) {
        store.setItemStatus(itemId, status);
        toast.show(`Moved to ${status}.`);
      },
      onChangeTopic(itemId, topic) {
        store.patchItem(itemId, { topic });
        toast.show(`Topic set to #${topic}.`);
      },
      onClose() {
        store.setUi({ readerOpen: false });
      },
    },
  });
  renderAiStatus(state);

  if (state.ui.digestOpen) {
    renderDigestModal({
      modalEl: dom.modalBackdrop,
      state,
      onClose: () => store.setUi({ digestOpen: false }),
      onCopySuccess: () => toast.show('Markdown digest copied to clipboard.'),
      onCopyError: () => toast.show('Clipboard permission denied.', { isError: true }),
    });
  } else if (state.ui.feedsModalOpen) {
    renderFeedsModal({
      modalEl: dom.modalBackdrop,
      state,
      actions: {
        onClose: () => store.setUi({ feedsModalOpen: false }),
        async onRefreshOne(feedId) {
          toast.show('Refreshing feed…', { durationMs: 0 });
          try {
            const res = await ingest.refreshFeed(feedId);
            toast.show(`Refreshed ${res.feed.title} (${res.addedCount} new).`);
          } catch (err) {
            toast.show(err.message || 'Feed refresh failed.', { isError: true });
          }
        },
        async onRefreshAll() {
          toast.show('Refreshing all feeds…', { durationMs: 0 });
          const res = await ingest.refreshAllFeeds();
          const parts = [`${res.totalAdded} new`];
          if (res.skippedCount > 0) parts.push(`${res.skippedCount} cooled down`);
          if (res.failedCount > 0) parts.push(`${res.failedCount} failed`);
          toast.show(`Refreshed feeds (${parts.join(', ')}).`, {
            isError: res.failedCount > 0,
          });
        },
        onUpdateFeedTopic(feedId, defaultTopic) {
          const feed = store.getState().feeds.find((f) => f.id === feedId);
          if (!feed) return;
          store.upsertFeed({ ...feed, defaultTopic });
          toast.show('Updated feed default topic.');
        },
        onRemoveFeed(feedId) {
          store.removeFeed(feedId);
          toast.show('Feed removed.');
        },
        onImportBackup(restored) {
          store.replacePersistedData(restored);
          toast.show(`Restored ${restored.items.length} items and ${restored.feeds.length} feeds.`);
        },
        onNotify(msg, isError = false) {
          toast.show(msg, { isError });
        },
      },
    });
  } else {
    dom.modalBackdrop.hidden = true;
    dom.modalBackdrop.innerHTML = '';
  }
}

dom.quickAddForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const rawUrl = dom.quickAddInput.value.trim();
  if (!rawUrl) return;

  const submitBtn = dom.quickAddForm.querySelector('button[type="submit"]');
  dom.quickAddInput.disabled = true;
  if (submitBtn) submitBtn.disabled = true;
  toast.show('Fetching and extracting content…', { durationMs: 0 });

  try {
    const result = await ingest.ingestUrl(rawUrl);
    dom.quickAddInput.value = '';

    if (result.kind === 'feed') {
      toast.show(`Subscribed to ${result.feed.title} (${result.addedCount} new items).`);
    } else {
      const existingFeedUrls = new Set(store.getState().feeds.map((f) => f.url));
      const newFeedHint = result.discoveredFeeds?.find((f) => !existingFeedUrls.has(f.url));
      const actionLabel = result.created ? `Added "${result.item.title}"` : `Updated "${result.item.title}"`;
      const suffix = newFeedHint ? ` · Feed detected: ${newFeedHint.url}` : '';
      toast.show(`${actionLabel}${suffix}`, { durationMs: newFeedHint ? 5500 : 3600 });
    }
  } catch (err) {
    toast.show(err.message || 'Could not add URL.', { isError: true, durationMs: 5000 });
  } finally {
    dom.quickAddInput.disabled = false;
    if (submitBtn) submitBtn.disabled = false;
    dom.quickAddInput.focus();
  }
});

dom.aiToggle.addEventListener('change', async (event) => {
  const enabled = event.target.checked;
  const ready = await enrichment.toggleAi(enabled);
  if (!enabled) {
    toast.show('Local AI Assist turned off.');
  } else if (ready) {
    toast.show(`Connected to local Ollama (${store.getState().settings.ollamaModel}).`);
  } else {
    toast.show(
      `Ollama (${store.getState().settings.ollamaModel}) not reachable — using rule-based triage.`,
      { isError: true, durationMs: 4500 }
    );
  }
});

dom.btnDigest.addEventListener('click', () => {
  store.setUi({ digestOpen: true, feedsModalOpen: false });
});

dom.btnFeeds.addEventListener('click', () => {
  store.setUi({ feedsModalOpen: true, digestOpen: false });
});

dom.modalBackdrop.addEventListener('click', (event) => {
  if (event.target === dom.modalBackdrop) {
    store.setUi({ digestOpen: false, feedsModalOpen: false });
  }
});

dom.statusTabs.addEventListener('click', (event) => {
  const btn = event.target.closest('.tab-btn');
  if (!btn) return;
  store.setUi({
    activeStatus: btn.dataset.status,
    activeTopic: 'all',
    selectedItemId: null,
    readerOpen: false,
  });
});

dom.topicPills.addEventListener('click', (event) => {
  const btn = event.target.closest('.topic-pill');
  if (!btn) return;
  store.setUi({
    activeTopic: btn.dataset.topic,
    selectedItemId: null,
  });
});

dom.itemList.addEventListener('click', (event) => {
  const card = event.target.closest('.item-card');
  if (!card) return;
  store.setUi({
    selectedItemId: card.dataset.id,
    readerOpen: true,
  });
});

attachKeyboardNavigation({
  store,
  quickAddInput: dom.quickAddInput,
  toast,
});

store.subscribe(render);
render(store.getState());

if (store.getState().settings.aiEnabled) {
  enrichment.verifyConnection().then((ready) => {
    if (ready) enrichment.scheduleIfReady();
  });
}