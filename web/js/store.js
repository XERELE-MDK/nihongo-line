import { next, isDue, dayOf, trackMiss } from './fsrs.js';
import { native, nativeCall } from './native.js';

// ---------- settings
const DEF = { level: 'N5', furi: 'smart', romaji: true, theme: 'auto', cards: 'mix', typing: true, rate: 1, server: '', token: '', user: '', cursor: 0, examDate: '', welcomed: false, lastSync: 0 };
export const S = { ...DEF, ...JSON.parse(localStorage.getItem('jap') || '{}') };
const subs = new Set();
export const subscribe = f => (subs.add(f), () => subs.delete(f));
export const emit = () => subs.forEach(f => f());
export function set(p) { Object.assign(S, p); localStorage.setItem('jap', JSON.stringify(S)); emit(); }

// ---------- journal (append-only; every state below is derived from it)
let db; const events = new Map();
export const cards = new Map(), done = new Set(), exams = [], days = new Map(), misses = new Map(), favs = new Set();
const open = () => new Promise((ok, no) => {
  const r = indexedDB.open('jap', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('events', { keyPath: 'id' });
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
const put = list => new Promise((ok, no) => { const tx = db.transaction('events', 'readwrite'); list.forEach(e => tx.objectStore('events').put(e)); tx.oncomplete = ok; tx.onerror = tx.onabort = () => no(tx.error); });
const byTime = (a, b) => a.t - b.t || (a.id < b.id ? -1 : 1);
function rebuild() {
  cards.clear(); done.clear(); exams.length = 0; days.clear(); misses.clear(); favs.clear();
  for (const e of [...events.values()].sort(byTime)) apply(e);
}
function apply(e) {
  if (e.k === 'f') { e.on ? favs.add(e.c) : favs.delete(e.c); return; }   // not study time
  if (e.k === 'r') cards.set(e.c, next(cards.get(e.c), e.g, e.t));
  if (e.k === 'r' || e.k === 'p') trackMiss(misses, e);
  if (e.k === 's') done.add(e.s);
  else if (e.k === 'x') exams.push(e);
  const d = dayOf(e.t); days.set(d, (days.get(d) || 0) + 1);
}
export async function load() {
  db = await open();
  const all = await new Promise((ok, no) => { const r = db.transaction('events').objectStore('events').getAll(); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  all.forEach(e => events.set(e.id, e)); rebuild();
  navigator.storage?.persist?.();
}
const uid = () => [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join('');
let syncTimer;
export function log(e) {
  e = { id: uid(), t: Date.now(), ...e, u: 1 };   // u: not yet sent to the PC
  events.set(e.id, e); apply(e); emit();
  clearTimeout(syncTimer); syncTimer = setTimeout(() => sync().catch(() => {}), 4000);
  return put([e]);
}
export const review = (c, g) => log({ k: 'r', c, g });
/** Answer outside the schedule: it only moves the card when the card was due anyway. */
export const practise = (c, ok) => log({ k: cards.has(c) && isDue(cards.get(c), Date.now()) ? 'r' : 'p', c, g: ok ? 3 : 1, p: 1 });
export const favourite = (c, on) => log({ k: 'f', c, on: on ? 1 : 0 });
export const due = (now = Date.now()) => [...cards].filter(([, c]) => isDue(c, now)).sort((a, b) => (a[1].t + a[1].iv * 864e5) - (b[1].t + b[1].iv * 864e5)).map(([k]) => k);
export const pending = () => [...events.values()].filter(e => e.u).length;
export function streak() { let d = dayOf(Date.now()), n = 0; if (!days.has(d)) d--; while (days.has(d)) { n++; d--; } return n; }

// ---------- talking to the PC
export const base = () => native ? S.server : '';
export async function request(path, body, server = base()) {
  if (native && !server) throw new Error('Aucun PC associé.');
  const headers = { 'content-type': 'application/json', ...(S.token ? { authorization: 'Bearer ' + S.token } : {}) };
  let status, text;
  if (native) ({ status, text } = await nativeCall('http', body ? 'POST' : 'GET', server + path, JSON.stringify(headers), body ? JSON.stringify(body) : ''));
  else { const r = await fetch(path, { method: body ? 'POST' : 'GET', headers, body: body && JSON.stringify(body) }).catch(() => { throw new Error('Le PC ne répond pas.'); }); status = r.status; text = await r.text(); }
  let j; try { j = JSON.parse(text); } catch { throw new Error('Le PC ne répond pas.'); }
  if (status !== 200) { const e = new Error(j.error || 'Le PC a refusé la demande.'); e.status = status; throw e; }
  return j;
}
let running = null;
export const sync = () => running ??= doSync().finally(() => { running = null; });
async function doSync() {
  if (!S.token) return;
  for (let more = true; more;) {
    const token = S.token, out = [...events.values()].filter(e => e.u).slice(0, 1000);
    const r = await request('/api/sync', { since: S.cursor, events: out.map(({ u, ...e }) => e) });
    if (S.token !== token) return;
    out.forEach(e => { delete e.u; });
    const fresh = r.events.filter(e => !events.has(e.id)); fresh.forEach(e => events.set(e.id, e));
    await put([...out, ...fresh]);
    if (fresh.length) rebuild();
    set({ cursor: r.cursor, lastSync: Date.now() });
    more = r.more || out.length === 1000;
  }
}
/** Attach this device to a profile. What was studied before signing in is kept and sent. */
export async function signIn(mode, name, pin, server) {
  const r = await request('/api/' + mode, { name, pin }, server ?? base());
  for (const e of events.values()) e.u = 1;
  set({ token: r.token, user: r.name, cursor: 0, ...(server ? { server } : {}) });
  await sync();
}
export async function signOut() {
  if (pending()) await sync();
  events.clear(); await new Promise(ok => { const t = db.transaction('events', 'readwrite'); t.objectStore('events').clear(); t.oncomplete = ok; });
  rebuild(); set({ token: '', user: '', cursor: 0, lastSync: 0 });
}
