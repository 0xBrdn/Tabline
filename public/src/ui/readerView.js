import { icon } from './icons.js';

function createActionButton({ iconName, label, hint, onClick }) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'btn btn-quiet';
  btn.append(icon(iconName), document.createTextNode(label));
  if (hint) {
    const kbd = document.createElement('kbd');
    kbd.textContent = hint;
    btn.appendChild(kbd);
  }
  btn.addEventListener('click', onClick);
  return btn;
}

function renderBody(text) {
  const body = document.createElement('div');
  body.className = 'reader-body';
  const paragraphs = text.split(/\n{2,}/).map((chunk) => chunk.trim()).filter(Boolean);
  for (const chunk of paragraphs) {
    const p = document.createElement('p');
    p.textContent = chunk;
    body.appendChild(p);
  }
  return body;
}

export function renderReaderPane({ paneEl, contentEl, state, selectedItem, actions }) {
  if (!state.ui.readerOpen || !selectedItem) {
    paneEl.hidden = true;
    return;
  }

  const switchedItem = paneEl.dataset.itemId !== selectedItem.id;
  paneEl.dataset.itemId = selectedItem.id;
  paneEl.hidden = false;
  contentEl.innerHTML = '';

  const toolbar = document.createElement('div');
  toolbar.className = 'reader-toolbar';

  const statusActions = document.createElement('div');
  statusActions.className = 'reader-actions';

  const isSaved = selectedItem.status === 'saved';
  const isArchived = selectedItem.status === 'archived';

  statusActions.append(
    createActionButton({
      iconName: isSaved ? 'restore' : 'saved',
      label: isSaved ? 'Back to inbox' : 'Save',
      hint: isSaved ? null : 's',
      onClick: () => actions.onSetStatus(selectedItem.id, isSaved ? 'inbox' : 'saved'),
    }),
    createActionButton({
      iconName: isArchived ? 'restore' : 'archived',
      label: isArchived ? 'Restore' : 'Archive',
      hint: isArchived ? null : 'e',
      onClick: () => actions.onSetStatus(selectedItem.id, isArchived ? 'inbox' : 'archived'),
    })
  );

  const openLink = document.createElement('a');
  openLink.className = 'btn btn-quiet';
  openLink.href = selectedItem.originalUrl || selectedItem.canonicalUrl;
  openLink.target = '_blank';
  openLink.rel = 'noopener noreferrer';
  openLink.append(icon('external'), document.createTextNode('Open original'));
  const openHint = document.createElement('kbd');
  openHint.textContent = 'o';
  openLink.appendChild(openHint);
  statusActions.appendChild(openLink);

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'btn btn-icon';
  closeBtn.setAttribute('aria-label', 'Close reader');
  closeBtn.appendChild(icon('close'));
  closeBtn.addEventListener('click', actions.onClose);

  toolbar.append(statusActions, closeBtn);

  const article = document.createElement('article');
  article.className = 'reader-article';
  if (switchedItem) article.classList.add('is-entering');

  const title = document.createElement('h2');
  title.className = 'reader-title';
  title.textContent = selectedItem.title;

  const metaRow = document.createElement('div');
  metaRow.className = 'reader-meta-row';

  const metaText = document.createElement('p');
  metaText.className = 'reader-byline';
  const parts = [selectedItem.domain];
  if (selectedItem.sourceTitle) parts.push(selectedItem.sourceTitle);
  parts.push(`${selectedItem.readingTimeMin} min read`);
  metaText.textContent = parts.join(' · ');

  const topicSelect = document.createElement('select');
  topicSelect.className = 'topic-select';
  topicSelect.dataset.topic = selectedItem.topic;
  topicSelect.setAttribute('aria-label', 'Change item topic');
  for (const topic of state.topics) {
    const opt = document.createElement('option');
    opt.value = topic;
    opt.textContent = topic;
    opt.selected = topic === selectedItem.topic;
    topicSelect.appendChild(opt);
  }
  topicSelect.addEventListener('change', (event) => {
    actions.onChangeTopic(selectedItem.id, event.target.value);
  });

  metaRow.append(metaText, topicSelect);
  article.append(title, metaRow);

  if (selectedItem.aiSummary) {
    const aiBox = document.createElement('blockquote');
    aiBox.className = 'reader-takeaway';
    const label = document.createElement('span');
    label.className = 'takeaway-label';
    label.textContent = 'Summarized locally';
    const text = document.createElement('p');
    text.textContent = selectedItem.aiSummary;
    aiBox.append(label, text);
    article.appendChild(aiBox);
  }

  article.appendChild(
    renderBody(selectedItem.content || selectedItem.excerpt || 'No extracted text available.')
  );

  contentEl.append(toolbar, article);
}
