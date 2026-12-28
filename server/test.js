'use strict';
// Runs the proxy against a fake Sarvam server. No real key or network needed.
const assert = require('node:assert/strict');
const http = require('node:http');

process.env.SARVAM_API_KEY = 'test-key-123';
process.env.APP_TOKEN = 'app-token-abc';
process.env.RATE_LIMIT_PER_MIN = '4';

const seen = [];
const fake = http.createServer((req, res) => {
  const chunks = [];
  req.on('data', (c) => chunks.push(c));
  req.on('end', () => {
    seen.push({ url: req.url, key: req.headers['api-subscription-key'], body: Buffer.concat(chunks).toString() });
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, echoed: req.url }));
  });
});

async function main() {
  await new Promise((r) => fake.listen(0, r));
  process.env.SARVAM_BASE_URL = `http://127.0.0.1:${fake.address().port}`;
  const { createServer } = require('./index.js');
  const proxy = createServer();
  await new Promise((r) => proxy.listen(0, r));
  const base = `http://127.0.0.1:${proxy.address().port}`;
  const call = (path, init = {}) =>
    fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(init.headers || {}) }, body: init.body ?? '{"a":1}' });
  const good = { 'x-app-token': 'app-token-abc' };

  assert.equal((await fetch(base + '/health')).status, 200);
  assert.equal((await call('/translate')).status, 401, 'no token is rejected');
  assert.equal((await call('/translate', { headers: { 'x-app-token': 'wrong' } })).status, 401, 'wrong token is rejected');
  assert.equal((await call('/admin', { headers: good })).status, 404, 'unknown path is rejected');
  assert.equal(seen.length, 0, 'rejected calls never reach Sarvam');

  const ok = await call('/v1/chat/completions', { headers: good, body: '{"hello":"world"}' });
  assert.equal(ok.status, 200);
  assert.equal(seen[0].key, 'test-key-123', 'the proxy adds the real key');
  assert.equal(seen[0].body, '{"hello":"world"}', 'the body is forwarded unchanged');
  assert.equal(seen[0].url, '/v1/chat/completions');

  const text = await ok.text();
  assert.ok(!text.includes('test-key-123'), 'the key is never sent back to the app');

  // 1 good call so far, plus 3 more fill the limit of 4; the 5th is blocked.
  await call('/translate', { headers: good });
  await call('/text-to-speech', { headers: good });
  const fourth = await call('/speech-to-text', { headers: good });
  assert.equal(fourth.status, 200);
  assert.equal((await call('/translate', { headers: good })).status, 429, 'rate limit applies');

  proxy.close();
  fake.close();
  console.log('All proxy checks passed.');
}
main().catch((e) => {
  console.error('FAILED:', e.message);
  process.exit(1);
});
