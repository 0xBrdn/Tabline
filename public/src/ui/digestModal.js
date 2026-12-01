import { selectDigestGroups } from '../store/selectors.js';
import { icon } from './icons.js';

export function buildMarkdownDigest(groups) {
  const dateLabel = new Date().toISOString().slice(0, 10);
  if (groups.length === 0) {
    return `# Tabline Daily Digest (${dateLabel})\n\nInbox is empty.\n`;
  }

  const lines = [`# Tabline Daily Digest (${dateLabel})`, ''];
  for (const group of groups) {
    lines.push(`## #${group.topic} (${group.items.length})`);
    for (const item of group.items) {
      const url = item.originalUrl || item.canonicalUrl;
      const summary = item.aiSummary || item.excerpt;
      lines.push(`- [${item.title}](${url}) — *${item.domain}* (${item.readingTimeMin} min)`);
      if (summary) {
        lines.push(`  > ${summary.replace(/\s+/g, ' ').trim()}`);
      }
    }
    lines.push('');
  }

  return lines.join('\n').trim() + '\n';
}

export function renderDigestModal({ modalEl, state, onClose, onCopySuccess, onCopyError }) {
  if (!state.ui.digestOpen) {
    modalEl.hidden = true;
    modalEl.innerHTML = '';
    return;
  }

  const groups = selectDigestGroups(state);
  const totalUnread = groups.reduce((acc, g) => acc + g.items.length, 0);

  modalEl.hidden = false;
  modalEl.innerHTML = '';

  const dialog = document.createElement('div');
  dialog.className = 'modal-card';
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-label', 'Daily Digest');

  const header = document.createElement('div');
  header.className = 'modal-header';

  const heading = document.createElement('h2');
  heading.textContent = 'Daily digest';
  const count = document.createElement('span');
  count.className = 'modal-count';
  count.textContent = `${totalUnread} unread`;
  heading.appendChild(count);

  const headerActions = document.createElement('div');
  headerActions.className = 'modal-actions';

  const copyBtn = document.createElement('button');
  copyBtn.type = 'button';
  copyBtn.className = 'btn btn-primary';
  copyBtn.append(icon('copy'), document.createTextNode('Copy Markdown'));
  copyBtn.addEventListener('click', async () => {
    const markdown = buildMarkdownDigest(groups);
    try {
      await navigator.clipboard.writeText(markdown);
      onCopySuccess();
    } catch {
      onCopyError();
    }
  });

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'btn btn-icon';
  closeBtn.setAttribute('aria-label', 'Close digest');
  closeBtn.appendChild(icon('close'));
  closeBtn.addEventListener('click', onClose);

  headerActions.append(copyBtn, closeBtn);
  header.append(heading, headerActions);

  const body = document.createElement('div');
  body.className = 'modal-body';

  if (groups.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    empty.textContent = 'Nothing unread in your inbox.';
    body.appendChild(empty);
  } else {
    for (const group of groups) {
      const section = document.createElement('section');
      section.className = 'digest-group';

      const groupTitle = document.createElement('h3');
      groupTitle.className = 'digest-group-title';
      groupTitle.dataset.topic = group.topic;
      const groupDot = document.createElement('span');
      groupDot.className = 'topic-dot';
      const groupName = document.createElement('span');
      groupName.textContent = group.topic;
      const groupCount = document.createElement('span');
      groupCount.className = 'digest-group-count';
      groupCount.textContent = String(group.items.length);
      groupTitle.append(groupDot, groupName, groupCount);
      section.appendChild(groupTitle);

      const list = document.createElement('ul');
      list.className = 'digest-list';

      for (const item of group.items) {
        const li = document.createElement('li');
        li.className = 'digest-item';

        const link = document.createElement('a');
        link.href = item.originalUrl || item.canonicalUrl;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = item.title;

        const meta = document.createElement('span');
        meta.className = 'item-meta';
        meta.textContent = `${item.domain} · ${item.readingTimeMin} min`;

        li.append(meta, link);

        const summary = item.aiSummary || item.excerpt;
        if (summary) {
          const p = document.createElement('p');
          p.className = 'item-excerpt';
          p.textContent = summary;
          li.appendChild(p);
        }

        list.appendChild(li);
      }

      section.appendChild(list);
      body.appendChild(section);
    }
  }

  dialog.append(header, body);
  modalEl.appendChild(dialog);
}