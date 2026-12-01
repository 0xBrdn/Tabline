export function renderReaderPane({ paneEl, contentEl, state, selectedItem, actions }) {
  if (!state.ui.readerOpen || !selectedItem) {
    paneEl.hidden = true;
    return;
  }

  paneEl.hidden = false;
  contentEl.innerHTML = '';

  const toolbar = document.createElement('div');
  toolbar.className = 'reader-toolbar';

  const statusActions = document.createElement('div');
  statusActions.className = 'reader-actions';

  const saveBtn = document.createElement('button');
  saveBtn.type = 'button';
  saveBtn.className = 'btn btn-ghost';
  saveBtn.textContent = selectedItem.status === 'saved' ? 'Move to Inbox' : 'Save (s)';
  saveBtn.addEventListener('click', () => {
    actions.onSetStatus(selectedItem.id, selectedItem.status === 'saved' ? 'inbox' : 'saved');
  });

  const archiveBtn = document.createElement('button');
  archiveBtn.type = 'button';
  archiveBtn.className = 'btn btn-ghost';
  archiveBtn.textContent = selectedItem.status === 'archived' ? 'Restore' : 'Archive (e)';
  archiveBtn.addEventListener('click', () => {
    actions.onSetStatus(selectedItem.id, selectedItem.status === 'archived' ? 'inbox' : 'archived');
  });

  const openLink = document.createElement('a');
  openLink.className = 'btn btn-ghost';
  openLink.href = selectedItem.originalUrl || selectedItem.canonicalUrl;
  openLink.target = '_blank';
  openLink.rel = 'noopener noreferrer';
  openLink.textContent = 'Open Original (o)';

  statusActions.append(saveBtn, archiveBtn, openLink);

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'btn btn-ghost';
  closeBtn.setAttribute('aria-label', 'Close reader');
  closeBtn.textContent = '✕';
  closeBtn.addEventListener('click', actions.onClose);

  toolbar.append(statusActions, closeBtn);

  const title = document.createElement('h2');
  title.className = 'reader-title';
  title.textContent = selectedItem.title;

  const metaRow = document.createElement('div');
  metaRow.className = 'reader-meta-row';

  const metaText = document.createElement('span');
  metaText.className = 'item-meta';
  const sourceLabel = selectedItem.sourceTitle ? ` · ${selectedItem.sourceTitle}` : '';
  metaText.textContent = `${selectedItem.domain}${sourceLabel} · ${selectedItem.readingTimeMin} min read`;

  const topicSelect = document.createElement('select');
  topicSelect.className = 'topic-select';
  topicSelect.setAttribute('aria-label', 'Change item topic');
  for (const topic of state.topics) {
    const opt = document.createElement('option');
    opt.value = topic;
    opt.textContent = `#${topic}`;
    opt.selected = topic === selectedItem.topic;
    topicSelect.appendChild(opt);
  }
  topicSelect.addEventListener('change', (event) => {
    actions.onChangeTopic(selectedItem.id, event.target.value);
  });

  metaRow.append(metaText, topicSelect);

  contentEl.append(toolbar, title, metaRow);

  if (selectedItem.aiSummary) {
    const aiBox = document.createElement('blockquote');
    aiBox.className = 'reader-takeaway';
    aiBox.textContent = selectedItem.aiSummary;
    contentEl.appendChild(aiBox);
  }

  const body = document.createElement('div');
  body.className = 'reader-body';
  body.textContent = selectedItem.content || selectedItem.excerpt || 'No extracted text available.';

  contentEl.appendChild(body);
}