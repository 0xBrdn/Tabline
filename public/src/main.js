import { createStore } from './store/store.js';
import {
  selectFilteredItems,
  selectStatusCounts,
  selectTopicCounts,
  selectSelectedItem,
} from './store/selectors.js';

const store = createStore();

const dom = {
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
};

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
    meta.textContent = `${item.domain} · ${item.readingTimeMin} min · #${item.topic}`;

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

function renderReader(state) {
  const selected = selectSelectedItem(state);
  if (!state.ui.readerOpen || !selected) {
    dom.readerPane.hidden = true;
    return;
  }

  dom.readerPane.hidden = false;
  dom.readerContent.innerHTML = '';

  const title = document.createElement('h2');
  title.textContent = selected.title;

  const meta = document.createElement('p');
  meta.className = 'item-meta';
  meta.textContent = `${selected.domain} · ${selected.readingTimeMin} min read · #${selected.topic}`;

  const body = document.createElement('div');
  body.className = 'reader-body';
  body.textContent = selected.content || selected.excerpt || 'No extracted text available.';

  dom.readerContent.append(title, meta, body);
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
  renderReader(state);
  renderAiStatus(state);
}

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

store.subscribe(render);
render(store.getState());