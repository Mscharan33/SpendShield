'use strict';
/**
 * SpendShield proxy.
 * The phone calls this server; this server adds the Sarvam key and forwards the request.
 * No data is stored or logged beyond method, path, status and timing.
 * Zero dependencies: runs on Node 18 or newer.
 */
const http = require('node:http');
const { timingSafeEqual } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

// Load a local .env file if there is one (hosts normally set real environment variables instead).
try {
  const file = path.join(__dirname, '.env');
  if (fs.existsSync(file)) {
    for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
      if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2];
    }
  }
} catch {
  // A missing or unreadable .env is fine.
}

const SARVAM_BASE = process.env.SARVAM_BASE_URL || 'https://api.sarvam.ai';
const MAX_BODY_BYTES = 6 * 1024 * 1024; // voice clips are about 30 seconds
const UPSTREAM_TIMEOUT_MS = 45_000;

// Only these Sarvam endpoints can be reached through the proxy.
const ALLOWED_PATHS = new Set([
  '/v1/chat/completions',
  '/translate',
  '/speech-to-text',
  '/text-to-speech',
]);

function config() {
  return {
    key: (process.env.SARVAM_API_KEY || '').trim(),
    token: (process.env.APP_TOKEN || '').trim(),
    limit: Math.max(1, Number(process.env.RATE_LIMIT_PER_MIN) || 30),
    origins: (process.env.ALLOWED_ORIGINS || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  };
}

// ---- tiny in-memory rate limiter (per IP, per minute) ----
const hits = new Map();
function rateLimited(ip, limit, now = Date.now()) {
  const entry = hits.get(ip);
  if (!entry || now - entry.start >= 60_000) {
    hits.set(ip, { start: now, count: 1 });
    return false;
  }
  entry.count += 1;
  return entry.count > limit;
}
setInterval(() => {
  const now = Date.now();
  for (const [ip, e] of hits) if (now - e.start >= 60_000) hits.delete(ip);
}, 60_000).unref();

function tokenMatches(given, expected) {
  if (!expected || !given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

function send(res, status, body, headers = {}) {
  const text = typeof body === 'string' ? body : JSON.stringify(body);
  res.writeHead(status, { 'Content-Type': 'application/json', ...headers });
  res.end(text);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY_BYTES) {
        reject(Object.assign(new Error('Request too large'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function clientIp(req) {
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return fwd || req.socket.remoteAddress || 'unknown';
}

async function handle(req, res) {
  const started = Date.now();
  const cfg = config();
  const url = new URL(req.url, 'http://localhost');
  const origin = req.headers.origin;
  const cors = {};
  if (origin && cfg.origins.includes(origin)) {
    cors['Access-Control-Allow-Origin'] = origin;
    cors['Vary'] = 'Origin';
    cors['Access-Control-Allow-Headers'] = 'content-type, x-app-token';
    cors['Access-Control-Allow-Methods'] = 'POST, OPTIONS';
  }

  const done = (status, body) => {
    send(res, status, body, cors);
    console.log(`${req.method} ${url.pathname} ${status} ${Date.now() - started}ms`);
  };

  if (req.method === 'OPTIONS') return done(204, '');
  if (req.method === 'GET' && url.pathname === '/health') {
    return done(200, { ok: true, configured: Boolean(cfg.key && cfg.token) });
  }
  if (req.method !== 'POST' || !ALLOWED_PATHS.has(url.pathname)) {
    return done(404, { error: 'Not found' });
  }
  if (!cfg.key || !cfg.token) {
    return done(503, { error: 'The server is not configured yet.' });
  }
  if (!tokenMatches(String(req.headers['x-app-token'] || ''), cfg.token)) {
    return done(401, { error: 'Unauthorized' });
  }
  if (rateLimited(clientIp(req), cfg.limit)) {
    return done(429, { error: 'Too many requests. Please wait a moment.' });
  }

  let body;
  try {
    body = await readBody(req);
  } catch (e) {
    return done(e.status || 400, { error: e.message || 'Bad request' });
  }

  const headers = { 'api-subscription-key': cfg.key };
  if (req.headers['content-type']) headers['Content-Type'] = req.headers['content-type'];

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
  try {
    const upstream = await fetch(`${SARVAM_BASE}${url.pathname}`, {
      method: 'POST',
      headers,
      body,
      signal: controller.signal,
    });
    const text = await upstream.text();
    res.writeHead(upstream.status, {
      'Content-Type': upstream.headers.get('content-type') || 'application/json',
      ...cors,
    });
    res.end(text);
    console.log(`POST ${url.pathname} ${upstream.status} ${Date.now() - started}ms`);
  } catch (e) {
    return done(controller.signal.aborted ? 504 : 502, { error: 'The AI service did not respond.' });
  } finally {
    clearTimeout(timer);
  }
}

function createServer() {
  return http.createServer((req, res) => {
    handle(req, res).catch(() => {
      if (!res.headersSent) send(res, 500, { error: 'Server error' });
      else res.end();
    });
  });
}

module.exports = { createServer, rateLimited, tokenMatches, ALLOWED_PATHS };

if (require.main === module) {
  const port = Number(process.env.PORT) || 8787;
  createServer().listen(port, () => {
    const cfg = config();
    console.log(`SpendShield proxy on :${port}`);
    if (!cfg.key) console.warn('Warning: SARVAM_API_KEY is not set.');
    if (!cfg.token) console.warn('Warning: APP_TOKEN is not set.');
  });
}
