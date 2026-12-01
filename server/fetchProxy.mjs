import net from 'node:net';

const FETCH_TIMEOUT_MS = 8000;
const MAX_BODY_BYTES = 2 * 1024 * 1024;
const USER_AGENT = 'Tabline/0.1 (+http://localhost)';

function isBlockedHost(hostname) {
  const host = hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host === '0.0.0.0'
  ) {
    return true;
  }

  const ipType = net.isIP(host);
  if (ipType === 4) {
    const parts = host.split('.').map(Number);
    if (parts[0] === 10 || parts[0] === 127 || parts[0] === 0) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
  }

  if (ipType === 6) {
    if (host === '::1' || host.startsWith('fc') || host.startsWith('fd') || host.startsWith('fe80')) {
      return true;
    }
  }

  return false;
}

async function readTextWithLimit(response, limitBytes) {
  if (!response.body) return '';
  const reader = response.body.getReader();
  const chunks = [];
  let received = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    received += value.byteLength;
    if (received > limitBytes) {
      await reader.cancel();
      throw new Error('Response exceeded maximum size limit');
    }
    chunks.push(value);
  }

  return Buffer.concat(chunks).toString('utf-8');
}

export async function fetchRemoteUrl(targetUrl) {
  let parsed;
  try {
    parsed = new URL(targetUrl);
  } catch {
    return { status: 400, payload: { error: 'Invalid URL' } };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { status: 400, payload: { error: 'Only HTTP and HTTPS protocols are supported' } };
  }

  if (isBlockedHost(parsed.hostname)) {
    return { status: 403, payload: { error: 'Fetching private or loopback addresses is blocked' } };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(parsed.toString(), {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'text/html,application/xhtml+xml,application/xml,application/rss+xml,application/atom+xml;q=0.9,*/*;q=0.8',
      },
    });

    if (!response.ok) {
      return {
        status: 502,
        payload: { error: `Upstream responded with HTTP ${response.status}` },
      };
    }

    const contentType = response.headers.get('content-type') || 'text/plain';
    const body = await readTextWithLimit(response, MAX_BODY_BYTES);

    return {
      status: 200,
      payload: {
        ok: true,
        finalUrl: response.url || parsed.toString(),
        contentType,
        body,
      },
    };
  } catch (err) {
    if (err.name === 'AbortError') {
      return { status: 504, payload: { error: 'Request timed out after 8 seconds' } };
    }
    return { status: 502, payload: { error: err.message || 'Failed to fetch remote resource' } };
  } finally {
    clearTimeout(timer);
  }
}