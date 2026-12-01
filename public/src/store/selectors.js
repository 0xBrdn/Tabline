export function selectFilteredItems(state) {
  const { items, ui } = state;
  return items.filter((item) => {
    if (item.status !== ui.activeStatus) return false;
    if (ui.activeTopic !== 'all' && item.topic !== ui.activeTopic) return false;
    return true;
  });
}

export function selectStatusCounts(state) {
  const counts = { inbox: 0, saved: 0, archived: 0 };
  for (const item of state.items) {
    if (Object.hasOwn(counts, item.status)) {
      counts[item.status] += 1;
    }
  }
  return counts;
}

export function selectTopicCounts(state) {
  const counts = { all: 0 };
  for (const topic of state.topics) {
    counts[topic] = 0;
  }

  for (const item of state.items) {
    if (item.status !== state.ui.activeStatus) continue;
    counts.all += 1;
    counts[item.topic] = (counts[item.topic] || 0) + 1;
  }

  return counts;
}

export function selectSelectedItem(state) {
  if (!state.ui.selectedItemId) return null;
  return state.items.find((item) => item.id === state.ui.selectedItemId) || null;
}

export function selectDigestGroups(state) {
  const inboxItems = state.items.filter((item) => item.status === 'inbox');
  const groups = new Map();

  for (const topic of state.topics) {
    groups.set(topic, []);
  }

  for (const item of inboxItems) {
    const key = item.topic || 'uncategorized';
    if (!groups.has(key)) {
      groups.set(key, []);
    }
    groups.get(key).push(item);
  }

  return Array.from(groups.entries())
    .filter(([, items]) => items.length > 0)
    .map(([topic, items]) => ({ topic, items }));
}