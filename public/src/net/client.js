export async function fetchResource(targetUrl) {
  const endpoint = `/api/fetch?url=${encodeURIComponent(targetUrl)}`;
  let response;

  try {
    response = await fetch(endpoint);
  } catch {
    throw new Error('Could not reach local Tabline server');
  }

  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error(`Invalid response from proxy (HTTP ${response.status})`);
  }

  if (!response.ok || !data?.ok) {
    throw new Error(data?.error || `Failed to load URL (HTTP ${response.status})`);
  }

  return {
    finalUrl: data.finalUrl || targetUrl,
    contentType: (data.contentType || '').toLowerCase(),
    body: data.body || '',
  };
}

export function detectResourceKind(contentType, body) {
  if (
    contentType.includes('application/rss+xml') ||
    contentType.includes('application/atom+xml') ||
    contentType.includes('application/xml') ||
    contentType.includes('text/xml')
  ) {
    return 'feed';
  }

  const head = body.trim().slice(0, 600).toLowerCase();
  if (
    head.startsWith('<?xml') &&
    (head.includes('<rss') || head.includes('<feed') || head.includes('<rdf:rdf'))
  ) {
    return 'feed';
  }

  if (head.startsWith('<rss') || head.startsWith('<feed')) {
    return 'feed';
  }

  return 'article';
}