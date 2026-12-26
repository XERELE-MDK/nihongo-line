import http from 'node:http';
import https from 'node:https';
import dgram from 'node:dgram';
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { backupDaily, places } from './backup.js';
import { openDb, validEvent } from './db.js';
import { certificates, lanAddresses } from './net.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BUILT = join(ROOT, 'web'), PUBLIC = join(ROOT, 'public');   // the compiled app, then its data, fonts and voices
const APK = join(ROOT, 'dist/nihongo-line.apk');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg' };
const MAX_BODY = 2_000_000;

class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }
const json = (res, status, body) => { res.writeHead(status, { 'content-type': TYPES['.json'], 'cache-control': 'no-store' }); res.end(JSON.stringify(body)); };
async function readJson(req) {
  const parts = []; let n = 0;
  for await (const c of req) { n += c.length; if (n > MAX_BODY) throw new HttpError(413, 'Envoi trop volumineux.'); parts.push(c); }
  try { const v = JSON.parse(Buffer.concat(parts).toString()); if (v && typeof v === 'object') return v; } catch { /* handled below */ }
  throw new HttpError(400, 'Requête illisible.');
}

export function createApp({ dbFile, port = 5858, tlsPort = 5859, ca = null }) {
  const db = openDb(dbFile);
  const fails = new Map();   // ip+name -> [count, resetAt]
  const zipped = new Map();  // path -> {mtime, body}

  const credentials = b => {
    const name = String(b.name ?? '').trim().replace(/\s+/g, ' '), pin = String(b.pin ?? '');
    if (name.length < 2 || name.length > 24) throw new HttpError(400, 'Le nom doit faire de 2 à 24 caractères.');
    if (!/^\d{4,8}$/.test(pin)) throw new HttpError(400, 'Le code doit faire de 4 à 8 chiffres.');
    return { name, pin };
  };

  const api = {
    'GET /api/info': () => ({ app: 'nihongo-line', port, tlsPort, addresses: lanAddresses(), apk: existsSync(APK) ? statSync(APK).size : 0 }),
    'POST /api/register': async req => {
      const { name, pin } = credentials(await readJson(req));
      const token = db.register(name, pin);
      if (!token) throw new HttpError(409, 'Ce nom est déjà pris. Connectez-vous avec son code, ou choisissez un autre nom.');
      return { token, name };
    },
    'POST /api/login': async req => {
      const { name, pin } = credentials(await readJson(req));
      const key = req.socket.remoteAddress + '|' + name.toLowerCase(), f = fails.get(key);
      if (f && f[1] < Date.now()) fails.delete(key);
      else if (f && f[0] >= 5) throw new HttpError(429, 'Trop d’essais. Réessayez dans cinq minutes.');
      const r = db.login(name, pin);
      if (!r) { fails.set(key, [(fails.get(key)?.[0] ?? 0) + 1, Date.now() + 3e5]); throw new HttpError(401, 'Nom ou code incorrect.'); }
      fails.delete(key); return r;
    },
    'POST /api/sync': async req => {
      const user = db.auth((req.headers.authorization ?? '').replace(/^Bearer /, ''));
      if (!user) throw new HttpError(401, 'Profil non reconnu. Reconnectez-vous.');
      const b = await readJson(req);
      const events = Array.isArray(b.events) ? b.events : [];
      if (events.length > 3000 || !events.every(validEvent)) throw new HttpError(400, 'Données de progression invalides.');
      return db.sync(user.id, events, Number.isSafeInteger(b.since) && b.since >= 0 ? b.since : 0);
    },
  };

  function serveFile(req, res, file, headers = {}) {
    let st; try { st = statSync(file); } catch { /* 404 below */ }
    if (!st?.isFile()) { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); return res.end('Introuvable'); }
    const ext = extname(file), etag = `"${st.size}-${Math.floor(st.mtimeMs)}"`;
    const h = { 'content-type': TYPES[ext] ?? 'application/octet-stream', etag, 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff', 'accept-ranges': 'bytes', ...headers };
    if (req.headers['if-none-match'] === etag) { res.writeHead(304, h); return res.end(); }
    if (/^\.(html|js|css|json|svg)$/.test(ext) && /gzip/.test(req.headers['accept-encoding'] ?? '')) {
      let z = zipped.get(file);
      if (z?.mtime !== st.mtimeMs) zipped.set(file, z = { mtime: st.mtimeMs, body: gzipSync(readFileSync(file)) });
      res.writeHead(200, { ...h, 'content-encoding': 'gzip', 'content-length': z.body.length, vary: 'accept-encoding' });
      return res.end(req.method === 'HEAD' ? undefined : z.body);
    }
    const m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? '');
    let start = 0, end = st.size - 1, status = 200;
    if (m) {
      start = +m[1]; end = m[2] ? Math.min(+m[2], end) : end;
      if (start > end) { res.writeHead(416, { 'content-range': `bytes */${st.size}` }); return res.end(); }
      status = 206; h['content-range'] = `bytes ${start}-${end}/${st.size}`;
    }
    res.writeHead(status, { ...h, 'content-length': Math.max(0, end - start + 1) });
    if (req.method === 'HEAD' || !st.size) return res.end();
    createReadStream(file, { start, end }).on('error', () => res.destroy()).pipe(res);
  }

  const handler = async (req, res) => {
    try {
      const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      const route = api[`${req.method} ${path}`];
      if (route) return json(res, 200, await route(req));
      if (path.startsWith('/api/')) throw new HttpError(404, 'Adresse inconnue.');
      if (req.method !== 'GET' && req.method !== 'HEAD') throw new HttpError(405, 'Méthode refusée.');
      if (path === '/app.apk') return serveFile(req, res, APK, { 'content-type': 'application/vnd.android.package-archive', 'content-disposition': 'attachment; filename="nihongo-line.apk"' });
      if (path === '/ca.crt' && ca) { res.writeHead(200, { 'content-type': 'application/x-x509-ca-cert', 'content-disposition': 'attachment; filename="nihongo-line.crt"' }); return res.end(ca); }
      if (path === '/install') return serveFile(req, res, join(BUILT, 'install.html'));
      const files = [BUILT, PUBLIC].map(dir => [dir, normalize(join(dir, path === '/' ? 'index.html' : path))]);
      if (files.some(([dir, f]) => !f.startsWith(dir + sep))) throw new HttpError(404, 'Introuvable');
      const file = files.map(([, f]) => f).find(f => existsSync(f)) ?? files[0][1];
      // Names under assets/ change with their content, so a copy never goes stale.
      serveFile(req, res, file, path.startsWith('/assets/') ? { 'cache-control': 'public, max-age=31536000, immutable' } : {});
    } catch (e) {
      if (!e.status && !(e instanceof URIError)) console.error(e);
      if (res.headersSent) return res.destroy();
      json(res, e.status ?? (e instanceof URIError ? 400 : 500), { error: e.status ? e.message : 'Erreur du serveur.' });
    }
  };
  return { handler, close: () => db.close() };
}

function main() {
  if (!existsSync(join(BUILT, 'index.html'))) { console.error('L’application n’est pas encore construite. Lancez d’abord : npm install && npm run build'); process.exit(1); }
  const port = Number(process.env.PORT ?? 5858), tlsPort = Number(process.env.TLS_PORT ?? port + 1);
  const { data, backups } = places();
  mkdirSync(data, { recursive: true, mode: 0o700 });
  let tls = null, ips = lanAddresses();
  try { tls = certificates(join(data, 'certs'), ips); } catch (e) { console.warn('HTTPS indisponible (openssl) :', e.message); }
  const app = createApp({ dbFile: join(data, 'progress.db'), port, tlsPort, ca: tls?.ca });
  const die = e => { console.error(e.code === 'EADDRINUSE' ? `Le port ${e.port} est déjà utilisé. Le serveur tourne peut-être déjà. Sinon : PORT=6060 npm start` : e); process.exit(1); };
  http.createServer(app.handler).on('error', die).listen(port, () => {
    console.log('\n  Nihongo Line est en service\n\n  Sur ce PC        http://localhost:' + port);
    for (const ip of ips) console.log(`  Sur le téléphone http://${ip}:${port}/install`);
    console.log('\n  Le téléphone doit être sur le même réseau Wi-Fi. Ctrl+C pour arrêter.\n');
  });
  if (tls) {
    const s = https.createServer({ key: tls.key, cert: tls.cert }, app.handler).on('error', die).listen(tlsPort);
    setInterval(() => {   // the PC may join another network while running
      const now = lanAddresses();
      if (now.join() === ips.join()) return;
      ips = now;
      try { const c = certificates(join(data, 'certs'), ips); s.setSecureContext({ key: c.key, cert: c.cert }); console.log('  Nouvelle adresse :', ips.join(', ') || 'aucune'); } catch (e) { console.warn(e.message); }
    }, 15000).unref();
  }
  const save = () => {
    try { const to = backupDaily(data, backups); if (to) console.log('  Sauvegarde du jour :', to); } catch (e) { console.warn('  Sauvegarde impossible :', e.message); }
  };
  if (backups) { save(); setInterval(save, 36e5).unref(); }   // each hour, so a new day or a failure is caught up
  else console.log('  Sauvegarde coupée : DATA_DIR est défini sans BACKUP_DIR.');
  const udp = dgram.createSocket({ type: 'udp4', reuseAddr: true });
  udp.on('error', e => { console.warn('Détection automatique indisponible :', e.message); udp.close(); });
  udp.on('message', (m, from) => { if (m.toString() === 'nihongo-line?') udp.send(`nihongo-line!${port}`, from.port, from.address); });
  udp.bind(port);
  const stop = () => { app.close(); process.exit(0); };
  process.on('SIGINT', stop); process.on('SIGTERM', stop);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
