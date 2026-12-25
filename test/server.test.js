import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../server/server.js';

const app = createApp({ dbFile: join(mkdtempSync(join(tmpdir(), 'jap-')), 'p.db') });
const srv = http.createServer(app.handler).listen(0, '127.0.0.1');
await new Promise(ok => srv.once('listening', ok));
const url = `http://127.0.0.1:${srv.address().port}`;
test.after(() => { srv.close(); srv.closeAllConnections(); app.close(); });
const post = async (p, body, token) => { const r = await fetch(url + p, { method: 'POST', body: JSON.stringify(body), headers: token ? { authorization: 'Bearer ' + token } : {} }); return [r.status, await r.json()]; };
const ev = (id, x = {}) => ({ id: 'evt-' + id.padStart(8, '0'), t: 1000, k: 'r', c: 'w:人|ひと', g: 3, ...x });

test('two devices on one profile converge', async () => {
  const [, a] = await post('/api/register', { name: 'Test A', pin: '1234' });
  const [, b] = await post('/api/login', { name: 'test a', pin: '1234' });
  await post('/api/sync', { since: 0, events: [ev('1'), ev('2')] }, a.token);
  const [, rb] = await post('/api/sync', { since: 0, events: [ev('3')] }, b.token);
  assert.equal(rb.events.length, 3);
  const [, ra] = await post('/api/sync', { since: 2, events: [ev('1')] }, a.token);   // resend is harmless
  assert.deepEqual(ra.events.map(e => e.id), [ev('3').id]);
});
test('profiles are isolated and protected', async () => {
  const [, c] = await post('/api/register', { name: 'Test C', pin: '9999' });
  assert.equal((await post('/api/sync', { since: 0, events: [] }, c.token))[1].events.length, 0);
  assert.equal((await post('/api/sync', { since: 0, events: [] }, 'faux'))[0], 401);
  assert.equal((await post('/api/register', { name: 'TEST C', pin: '1111' }))[0], 409);
  assert.equal((await post('/api/register', { name: 'x', pin: '1111' }))[0], 400);
  assert.equal((await post('/api/sync', { since: 0, events: [{ id: 'x' }] }, c.token))[0], 400);
  for (let i = 0; i < 5; i++) assert.equal((await post('/api/login', { name: 'Test C', pin: '0000' }))[0], 401);
  assert.equal((await post('/api/login', { name: 'Test C', pin: '9999' }))[0], 429);
});
test('practice answers and favourites are stored and returned', async () => {
  const [, a] = await post('/api/register', { name: 'Test F', pin: '1234' });
  const [st, r] = await post('/api/sync', { since: 0, events: [ev('p', { k: 'p', g: 1 }), ev('f', { k: 'f', on: 1 })] }, a.token);
  assert.equal(st, 200); assert.deepEqual(r.events.map(e => e.k), ['p', 'f']);
});
test('files: ranges, no escape from the web folder', async () => {
  const r = await fetch(url + '/icons/icon-192.png', { headers: { range: 'bytes=0-9' } });
  assert.equal(r.status, 206); assert.equal((await r.arrayBuffer()).byteLength, 10);
  const raw = p => new Promise(ok => http.get({ host: '127.0.0.1', port: srv.address().port, path: p }, x => { x.resume(); ok(x.statusCode); }));
  assert.equal(await raw('/../package.json'), 404); assert.equal(await raw('/..%2fpackage.json'), 404); assert.equal(await raw('/%zz'), 400);
});
test('offline: every file the service worker stores is served', { skip: !existsSync(new URL('../web/sw.js', import.meta.url)) && 'run npm run build first' }, async () => {
  const files = JSON.parse(/FILES = (\[.*?\]);/s.exec(readFileSync(new URL('../web/sw.js', import.meta.url), 'utf8'))[1]);
  assert.ok(files.length > 15);
  for (const f of files) { const r = await fetch(url + f, { method: 'HEAD' }); assert.equal(r.status, 200, f); }
});
