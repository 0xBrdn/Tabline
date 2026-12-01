import { serializeBackup, parseBackup } from '../store/persistence.js';
import { icon } from './icons.js';

function formatRelativeTime(isoString) {
  if (!isoString) return 'Never fetched';
  const diffSec = Math.max(1, Math.floor((Date.now() - Date.parse(isoString)) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.floor(diffHr / 24)}d ago`;
}

export function renderFeedsModal({ modalEl, state, actions }) {
  if (!state.ui.feedsModalOpen) {
    modalEl.hidden = true;
    modalEl.innerHTML = '';
    return;
  }

  modalEl.hidden = false;
  modalEl.innerHTML = '';

  const dialog = document.createElement('div');
  dialog.className = 'modal-card';
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-label', 'Feeds and Data');

  const header = document.createElement('div');
  header.className = 'modal-header';

  const heading = document.createElement('h2');
  heading.textContent = 'Feeds and backup';
  const count = document.createElement('span');
  count.className = 'modal-count';
  count.textContent = `${state.feeds.length} ${state.feeds.length === 1 ? 'feed' : 'feeds'}`;
  heading.appendChild(count);

  const headerActions = document.createElement('div');
  headerActions.className = 'modal-actions';

  const refreshAllBtn = document.createElement('button');
  refreshAllBtn.type = 'button';
  refreshAllBtn.className = 'btn btn-primary';
  refreshAllBtn.append(icon('refresh'), document.createTextNode('Refresh all'));
  refreshAllBtn.disabled = state.feeds.length === 0;
  refreshAllBtn.addEventListener('click', () => {
    refreshAllBtn.disabled = true;
    actions.onRefreshAll().finally(() => {
      refreshAllBtn.disabled = false;
    });
  });

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'btn btn-icon';
  closeBtn.setAttribute('aria-label', 'Close feeds dialog');
  closeBtn.appendChild(icon('close'));
  closeBtn.addEventListener('click', actions.onClose);

  headerActions.append(refreshAllBtn, closeBtn);
  header.append(heading, headerActions);

  const body = document.createElement('div');
  body.className = 'modal-body';

  if (state.feeds.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    empty.textContent = 'No feeds yet. Paste an RSS or Atom URL in the top bar to subscribe.';
    body.appendChild(empty);
  } else {
    const list = document.createElement('ul');
    list.className = 'feed-manage-list';

    for (const feed of state.feeds) {
      const li = document.createElement('li');
      li.className = 'feed-manage-item';

      const info = document.createElement('div');
      info.className = 'feed-manage-info';

      const title = document.createElement('div');
      title.className = 'feed-manage-title';
      title.textContent = feed.title;

      const meta = document.createElement('div');
      meta.className = 'item-meta';
      const statusPart = feed.lastError
        ? `Error: ${feed.lastError}`
        : `Fetched ${formatRelativeTime(feed.lastFetchedAt)}`;
      meta.textContent = `${feed.url} · ${statusPart}`;
      meta.title = meta.textContent;
      meta.classList.toggle('is-error', Boolean(feed.lastError));

      info.append(title, meta);

      const controls = document.createElement('div');
      controls.className = 'feed-manage-controls';

      const topicSelect = document.createElement('select');
      topicSelect.className = 'topic-select';
      topicSelect.setAttribute('aria-label', `Default topic for ${feed.title}`);
      topicSelect.dataset.topic = feed.defaultTopic || '';

      const autoOpt = document.createElement('option');
      autoOpt.value = '';
      autoOpt.textContent = 'Automatic';
      autoOpt.selected = !feed.defaultTopic;
      topicSelect.appendChild(autoOpt);

      for (const topic of state.topics) {
        const opt = document.createElement('option');
        opt.value = topic;
        opt.textContent = topic;
        opt.selected = feed.defaultTopic === topic;
        topicSelect.appendChild(opt);
      }

      topicSelect.addEventListener('change', (e) => {
        actions.onUpdateFeedTopic(feed.id, e.target.value || null);
      });

      const refreshBtn = document.createElement('button');
      refreshBtn.type = 'button';
      refreshBtn.className = 'btn btn-quiet';
      refreshBtn.textContent = 'Refresh';
      refreshBtn.addEventListener('click', () => actions.onRefreshOne(feed.id));

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'btn btn-quiet btn-danger';
      removeBtn.textContent = 'Remove';
      removeBtn.addEventListener('click', () => actions.onRemoveFeed(feed.id));

      controls.append(topicSelect, refreshBtn, removeBtn);
      li.append(info, controls);
      list.appendChild(li);
    }

    body.appendChild(list);
  }

  const backupSection = document.createElement('div');
  backupSection.className = 'backup-section';

  const backupTitle = document.createElement('h3');
  backupTitle.className = 'digest-group-title';
  backupTitle.textContent = 'Backup';

  const backupActions = document.createElement('div');
  backupActions.className = 'modal-actions';

  const exportBtn = document.createElement('button');
  exportBtn.type = 'button';
  exportBtn.className = 'btn btn-quiet';
  exportBtn.textContent = 'Export JSON';
  exportBtn.addEventListener('click', () => {
    const json = serializeBackup(state);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tabline-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    actions.onNotify('Backup exported.');
  });

  const importInput = document.createElement('input');
  importInput.type = 'file';
  importInput.accept = 'application/json,.json';
  importInput.hidden = true;
  importInput.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const restored = parseBackup(text);
      actions.onImportBackup(restored);
    } catch {
      actions.onNotify('Invalid backup JSON file.', true);
    } finally {
      importInput.value = '';
    }
  });

  const importBtn = document.createElement('button');
  importBtn.type = 'button';
  importBtn.className = 'btn btn-quiet';
  importBtn.textContent = 'Import JSON';
  importBtn.addEventListener('click', () => importInput.click());

  backupActions.append(exportBtn, importBtn, importInput);
  backupSection.append(backupTitle, backupActions);
  body.appendChild(backupSection);

  dialog.append(header, body);
  modalEl.appendChild(dialog);
}