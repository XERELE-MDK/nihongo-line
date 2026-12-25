// The app and its lessons are stored at install; recorded voices live in their own cache (see Profil).
// vite.config.ts fills in the version and the file list.
const SHELL = 'jap-app-__VERSION__',
  VOICE = 'jap-voix',
  FILES = ['__FILES__'];
self.addEventListener('install', (e) =>
  e.waitUntil(
    caches
      .open(SHELL)
      .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener('activate', (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((k) => Promise.all(k.filter((n) => n !== SHELL && n !== VOICE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  ),
);

const fromVoices = async (request) => {
  const c = await caches.open(VOICE),
    hit = await c.match(request);
  if (hit) return hit;
  const r = await fetch(request);
  if (r.status === 200) c.put(request, r.clone());
  return r;
};
const fromShell = async (request, path) => {
  const hit = await (await caches.open(SHELL)).match(request, { ignoreSearch: true });
  if (!hit) return fetch(request);
  if (path.startsWith('/assets/')) return hit; // the name changes with the content
  // Fresh copy when the PC answers quickly, stored copy otherwise.
  return Promise.race([
    fetch(request)
      .then((r) => (r.ok ? r : hit))
      .catch(() => hit),
    new Promise((ok) => setTimeout(() => ok(hit), 1500)),
  ]);
};
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (
    e.request.method !== 'GET' ||
    u.origin !== location.origin ||
    /^\/(api|app\.apk|ca\.crt|install)/.test(u.pathname)
  )
    return;
  e.respondWith(u.pathname.startsWith('/audio/') ? fromVoices(e.request) : fromShell(e.request, u.pathname));
});
