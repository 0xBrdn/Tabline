import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fetchRemoteUrl } from './fetchProxy.mjs';
import { checkOllamaHealth, forwardOllamaGenerate } from './ollamaProxy.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, '../public');
const PORT = Number(process.env.PORT) || 4173;
const HOST = process.env.HOST || '127.0.0.1';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

async function readJsonBody(req, maxBytes = 256 * 1024) {
  const chunks = [];
  let total = 0;

  for await (const chunk of req) {
    total += chunk.byteLength;
    if (total > maxBytes) {
      throw new Error('Request payload too large');
    }
    chunks.push(chunk);
  }

  const raw = Buffer.concat(chunks).toString('utf-8');
  return raw ? JSON.parse(raw) : {};
}

async function serveStatic(reqPath, res) {
  const normalized = reqPath === '/' ? '/index.html' : reqPath;
  const resolvedPath = path.resolve(PUBLIC_DIR, `.${normalized}`);

  // Prevent directory traversal outside public/
  if (!resolvedPath.startsWith(PUBLIC_DIR)) {
    sendJson(res, 403, { error: 'Forbidden' });
    return;
  }

  try {
    const stat = await fs.stat(resolvedPath);
    if (!stat.isFile()) {
      sendJson(res, 404, { error: 'Not found' });
      return;
    }

    const ext = path.extname(resolvedPath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const content = await fs.readFile(resolvedPath);

    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': content.byteLength,
      'Cache-Control': 'no-cache',
    });
    res.end(content);
  } catch (err) {
    if (err.code === 'ENOENT') {
      sendJson(res, 404, { error: 'Not found' });
      return;
    }
    sendJson(res, 500, { error: 'Internal server error' });
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

  if (url.pathname === '/api/health') {
    sendJson(res, 200, { ok: true, service: 'tabline' });
    return;
  }

  if (url.pathname === '/api/fetch' && req.method === 'GET') {
    const targetUrl = url.searchParams.get('url');
    if (!targetUrl) {
      sendJson(res, 400, { error: 'Missing url query parameter' });
      return;
    }
    const result = await fetchRemoteUrl(targetUrl);
    sendJson(res, result.status, result.payload);
    return;
  }

  if (url.pathname === '/api/ai/health' && req.method === 'GET') {
    const model = url.searchParams.get('model') || 'llama3.2';
    const result = await checkOllamaHealth(model);
    sendJson(res, result.status, result.payload);
    return;
  }

  if (url.pathname === '/api/ai/generate' && req.method === 'POST') {
    try {
      const payload = await readJsonBody(req);
      const result = await forwardOllamaGenerate(payload);
      sendJson(res, result.status, result.payload);
    } catch (err) {
      sendJson(res, 400, { ok: false, error: err.message || 'Invalid JSON body' });
    }
    return;
  }

  if (url.pathname.startsWith('/api/')) {
    sendJson(res, 404, { error: 'Unknown API route' });
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  await serveStatic(url.pathname, res);
});

server.listen(PORT, HOST, () => {
  console.log(`Tabline listening on http://${HOST}:${PORT}`);
});