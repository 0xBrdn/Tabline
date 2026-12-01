import { selectFilteredItems, selectSelectedItem } from '../store/selectors.js';

function isEditableTarget(target) {
  if (!target) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

export function attachKeyboardNavigation({ store, quickAddInput, toast }) {
  function moveSelection(delta) {
    const state = store.getState();
    const items = selectFilteredItems(state);
    if (items.length === 0) return;

    const currentIndex = items.findIndex((item) => item.id === state.ui.selectedItemId);
    let nextIndex;

    if (currentIndex === -1) {
      nextIndex = delta > 0 ? 0 : items.length - 1;
    } else {
      nextIndex = Math.max(0, Math.min(items.length - 1, currentIndex + delta));
    }

    const nextItem = items[nextIndex];
    store.setUi({ selectedItemId: nextItem.id });

    const el = document.querySelector(`.item-card[data-id="${nextItem.id}"]`);
    el?.scrollIntoView({ block: 'nearest' });
  }

  function advanceAfterTriage(currentId, nextStatus) {
    const state = store.getState();
    const items = selectFilteredItems(state);
    const index = items.findIndex((item) => item.id === currentId);
    const nextCandidate = items[index + 1] || items[index - 1] || null;

    store.setItemStatus(currentId, nextStatus);
    store.setUi({
      selectedItemId: nextCandidate ? nextCandidate.id : null,
      readerOpen: Boolean(nextCandidate && state.ui.readerOpen),
    });
  }

  function handleKeyDown(event) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;

    if (event.key === 'Escape') {
      const state = store.getState();
      if (state.ui.digestOpen || state.ui.feedsModalOpen) {
        store.setUi({ digestOpen: false, feedsModalOpen: false });
        return;
      }
      if (state.ui.readerOpen) {
        store.setUi({ readerOpen: false });
        return;
      }
      if (document.activeElement === quickAddInput) {
        quickAddInput.blur();
      }
      return;
    }

    if (isEditableTarget(event.target)) return;

    const state = store.getState();
    if (state.ui.digestOpen || state.ui.feedsModalOpen) return;

    const selected = selectSelectedItem(state);

    switch (event.key) {
      case '/':
        event.preventDefault();
        quickAddInput.focus();
        quickAddInput.select();
        break;

      case 'j':
      case 'ArrowDown':
        event.preventDefault();
        moveSelection(1);
        break;

      case 'k':
      case 'ArrowUp':
        event.preventDefault();
        moveSelection(-1);
        break;

      case 'Enter':
      case ' ':
        if (selected) {
          event.preventDefault();
          store.setUi({ readerOpen: !state.ui.readerOpen });
        }
        break;

      case 's':
        if (selected) {
          event.preventDefault();
          const targetStatus = selected.status === 'saved' ? 'inbox' : 'saved';
          advanceAfterTriage(selected.id, targetStatus);
          toast.show(`Moved to ${targetStatus}.`);
        }
        break;

      case 'e':
        if (selected) {
          event.preventDefault();
          const targetStatus = selected.status === 'archived' ? 'inbox' : 'archived';
          advanceAfterTriage(selected.id, targetStatus);
          toast.show(`Moved to ${targetStatus}.`);
        }
        break;

      case 'o':
        if (selected) {
          event.preventDefault();
          const url = selected.originalUrl || selected.canonicalUrl;
          window.open(url, '_blank', 'noopener,noreferrer');
        }
        break;

      default:
        break;
    }
  }

  document.addEventListener('keydown', handleKeyDown);
  return () => document.removeEventListener('keydown', handleKeyDown);
}