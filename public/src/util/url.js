const TRACKING_PARAMS = new Set([
  'fbclid',
  'gclid',
  'dclid',
  'msclkid',
  'mc_cid',
  'mc_eid',
  'ref',
  'ref_src',
  'ref_url',
  'source',
  'vero_id',
  'wickedid',
  '_hsenc',
  '_hsmi',
  'igshid',
]);

export function normalizeUrl(rawInput) {
  if (!rawInput || typeof rawInput !== 'string') return null;

  let trimmed = rawInput.trim();
  if (!trimmed) return null;

  if (!/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed)) {
    trimmed = `https://${trimmed}`;
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return null;
  }

  // Upgrade http to https unless targeting localhost or loopback
  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  if (!host) return null;

  const isLocal = host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
  const protocol = !isLocal && parsed.protocol === 'http:' ? 'https:' : parsed.protocol;

  parsed.protocol = protocol;
  parsed.hostname = host;
  parsed.hash = '';

  const keptParams = [];
  for (const [key, value] of parsed.searchParams.entries()) {
    const lowerKey = key.toLowerCase();
    if (lowerKey.startsWith('utm_') || TRACKING_PARAMS.has(lowerKey)) {
      continue;
    }
    keptParams.push([key, value]);
  }

  keptParams.sort(([a], [b]) => a.localeCompare(b));
  parsed.search = '';
  for (const [key, value] of keptParams) {
    parsed.searchParams.append(key, value);
  }

  if (parsed.pathname.length > 1 && parsed.pathname.endsWith('/')) {
    parsed.pathname = parsed.pathname.replace(/\/+$/, '');
  }

  return parsed.toString();
}

export function extractDomain(rawUrl) {
  const normalized = normalizeUrl(rawUrl);
  if (!normalized) return '';
  try {
    return new URL(normalized).hostname;
  } catch {
    return '';
  }
}

export function resolveRelativeUrl(candidate, baseUrl) {
  if (!candidate || typeof candidate !== 'string') return null;
  try {
    return normalizeUrl(new URL(candidate.trim(), baseUrl).toString());
  } catch {
    return null;
  }
}