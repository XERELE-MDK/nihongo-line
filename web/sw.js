// App shell and lessons are stored at install; recorded voices live in their own cache (see Profil).
const SHELL = 'jap-app-4', VOICE = 'jap-voix';
const FILES = ['./', 'app.css', 'app.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png',
  ...['app', 'lib', 'lib2', 'native', 'store', 'fsrs', 'kana', 'scene', 'strokes', 'lesson', 'review', 'speak', 'cards', 'exam', 'search', 'me', 'vendor/preact', 'vendor/qrcode'].map(n => `js/${n}.js`),
  ...['core', 'kanji', 'exams', 'audio'].map(n => `data/${n}.json`),
  ...['zen-Medium', 'zen-Bold', 'Nunito-Regular', 'Nunito-Bold', 'Baloo2-Bold', 'Baloo2-ExtraBold'].map(n => `fonts/${n}.woff2`)];
self.addEventListener('install', e => e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== SHELL && n !== VOICE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || /^\/(api|app\.apk|ca\.crt|install)/.test(u.pathname)) return;
  if (u.pathname.includes('/audio/')) return e.respondWith(caches.open(VOICE).then(async c => await c.match(e.request) || fetch(e.request).then(r => { if (r.status === 200) c.put(e.request, r.clone()); return r; })));
  // Fresh copy when the PC answers quickly, stored copy otherwise.
  e.respondWith((async () => {
    const c = await caches.open(SHELL), hit = await c.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; });
    if (!hit) return net;
    return Promise.race([net.catch(() => hit), new Promise(ok => setTimeout(() => ok(hit), 1500))]);
  })());
});
