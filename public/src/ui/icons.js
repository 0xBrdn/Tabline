const ICONS = {
  inbox:
    '<path d="M2 9l1.8-5a1 1 0 0 1 .94-.66h6.52a1 1 0 0 1 .94.66L14 9v3.5a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1z"/><path d="M2 9h3.5l.8 1.5h3.4L10.5 9H14"/>',
  saved:
    '<path d="M4 2.5h8a.5.5 0 0 1 .5.5v10.4a.3.3 0 0 1-.48.24L8 10.6l-4.02 3.04a.3.3 0 0 1-.48-.24V3a.5.5 0 0 1 .5-.5z"/>',
  archived:
    '<path d="M2 3.5h12v3H2z"/><path d="M3 6.5v6a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1v-6"/><path d="M6.5 9h3"/>',
  digest: '<path d="M3 4h10M3 8h10M3 12h6"/>',
  feeds:
    '<path d="M3 3.5a9.5 9.5 0 0 1 9.5 9.5"/><path d="M3 7.5a5.5 5.5 0 0 1 5.5 5.5"/><circle cx="3.9" cy="12.1" r="0.9" fill="currentColor" stroke="none"/>',
  close: '<path d="M4 4l8 8M12 4l-8 8"/>',
  external:
    '<path d="M9.5 3H13v3.5"/><path d="M13 3L7.5 8.5"/><path d="M11.5 9.5V12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5.5a1 1 0 0 1 1-1h2.5"/>',
  link:
    '<path d="M6.5 9.5a2.5 2.5 0 0 0 3.5 0l2.2-2.2a2.5 2.5 0 0 0-3.5-3.5l-.6.6"/><path d="M9.5 6.5a2.5 2.5 0 0 0-3.5 0L3.8 8.7a2.5 2.5 0 0 0 3.5 3.5l.6-.6"/>',
  restore: '<path d="M3.5 7a4.5 4.5 0 1 1 1.3 3.2"/><path d="M3.5 3.5V7H7"/>',
  copy: '<rect x="5.5" y="5.5" width="8" height="8" rx="1.5"/><path d="M10.5 5.5V4a1.5 1.5 0 0 0-1.5-1.5H4A1.5 1.5 0 0 0 2.5 4v5A1.5 1.5 0 0 0 4 10.5h1.5"/>',
  refresh: '<path d="M13 8a5 5 0 1 1-1.5-3.5"/><path d="M13 2.5v3h-3"/>',
};

export function icon(name, size = 16) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.5');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('icon');
  svg.innerHTML = ICONS[name] || '';
  return svg;
}

export function hydrateIcons(root = document) {
  for (const slot of root.querySelectorAll('[data-icon]')) {
    slot.replaceChildren(icon(slot.dataset.icon));
  }
}
