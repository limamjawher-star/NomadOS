import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';

assert.ok(existsSync('dist/index.html'));
assert.ok(existsSync('build-server/server.mjs'));
assert.ok(!existsSync('dist/server.cjs'));
assert.ok(!existsSync('dist/server.cjs.map'));
const probe = createServer();
probe.listen(0, '127.0.0.1');
await once(probe, 'listening');
const port = probe.address().port;
await new Promise((resolve, reject) => probe.close(err => err ? reject(err) : resolve()));
const child = spawn(process.execPath, ['build-server/server.mjs', '--production'], {
  env: { ...process.env, NODE_ENV: 'production', PORT: String(port), GEMINI_API_KEY: '' },
  stdio: 'inherit',
});
const request = (path, options = {}) => fetch('http://127.0.0.1:' + port + path, { ...options, signal: AbortSignal.timeout(3000) });
try {
  let health;
  for (let i = 0; i < 40; i++) {
    if (child.exitCode !== null) throw new Error('Server exited: ' + child.exitCode);
    try { health = await request('/api/health'); if (health.ok) break; } catch {}
    await delay(250);
  }
  assert.ok(health?.ok, 'Production server health check failed');
  assert.deepEqual(await health.json(), { status: 'ok', aiEnabled: false });
  const home = await request('/');
  assert.equal(home.status, 200);
  assert.match(home.headers.get('content-type') || '', /text\/html/);
  const missing = await request('/api/not-a-real-route');
  assert.equal(missing.status, 404);
  assert.match(missing.headers.get('content-type') || '', /application\/json/);
  for (const route of ['/api/ai/chat', '/api/ai/optimize-route']) {
    const response = await request(route, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    assert.equal(response.status, 503);
  }
  for (const route of ['/server.cjs', '/server.cjs.map', '/build-server/server.mjs']) {
    const response = await request(route);
    assert.doesNotMatch(response.headers.get('content-type') || '', /javascript|octet-stream/);
  }
  console.log('Production smoke checks passed');
} finally {
  if (child.exitCode === null) child.kill();
}
