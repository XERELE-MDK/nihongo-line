import { useSyncExternalStore } from 'react';
import { next, isDue, dayOf, trackMiss } from './fsrs.ts';
import { native, nativeCall } from './native.ts';
import type { JournalEvent, LineId, Memory } from './types.ts';

// ---------- settings
export interface Settings {
  level: LineId;
  furi: 'all' | 'smart' | 'tap' | 'none';
  /** What furigana goes back to when they are shown again. */
  furiWas: 'all' | 'smart' | 'tap' | 'none';
  romaji: boolean;
  theme: 'auto' | 'light' | 'dark';
  /** Colour theme: one of PALETTES in theme.ts. */
  palette: string;
  cards: 'read' | 'mix' | 'listen';
  typing: boolean;
  rate: number;
  server: string;
  token: string;
  user: string;
  cursor: number;
  /** Number of the PC's journal. It changes when a backup is put back there. */
  epoch: number;
  examDate: string;
  welcomed: boolean;
  lastSync: number;
}
const DEF: Settings = {
  level: 'N5',
  furi: 'smart',
  furiWas: 'smart',
  romaji: true,
  theme: 'auto',
  palette: 'shu',
  cards: 'mix',
  typing: true,
  rate: 1,
  server: '',
  token: '',
  user: '',
  cursor: 0,
  epoch: 0,
  examDate: '',
  welcomed: false,
  lastSync: 0,
};
export const S: Settings = { ...DEF, ...JSON.parse(localStorage.getItem('jap') || '{}') };
const subs = new Set<() => void>();
let version = 0;
const subscribe = (f: () => void) => {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
};
const emit = () => {
  version++;
  subs.forEach((f) => f());
};
/** Re-renders the component after any change to the settings or the journal. */
export const useStore = () => useSyncExternalStore(subscribe, () => version);
export function set(p: Partial<Settings>) {
  Object.assign(S, p);
  localStorage.setItem('jap', JSON.stringify(S));
  emit();
}

// ---------- journal (append-only; every state below is derived from it)
let db: IDBDatabase;
const events = new Map<string, JournalEvent>();
export const cards = new Map<string, Memory>(),
  done = new Set<string>(),
  exams: JournalEvent[] = [],
  days = new Map<number, number>(),
  misses = new Map<string, number>(),
  favs = new Set<string>();
const open = () =>
  new Promise<IDBDatabase>((ok, no) => {
    const r = indexedDB.open('jap', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('events', { keyPath: 'id' });
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
const put = (list: JournalEvent[]) =>
  new Promise<void>((ok, no) => {
    const tx = db.transaction('events', 'readwrite');
    list.forEach((e) => tx.objectStore('events').put(e));
    tx.oncomplete = () => ok();
    tx.onerror = tx.onabort = () => no(tx.error);
  });
const byTime = (a: JournalEvent, b: JournalEvent) => a.t - b.t || (a.id < b.id ? -1 : 1);
function rebuild() {
  cards.clear();
  done.clear();
  exams.length = 0;
  days.clear();
  misses.clear();
  favs.clear();
  for (const e of [...events.values()].sort(byTime)) apply(e);
}
function apply(e: JournalEvent) {
  if (e.k === 'f') {
    if (e.on) favs.add(e.c!);
    else favs.delete(e.c!);
    return;
  } // not study time
  if (e.k === 'r') cards.set(e.c!, next(cards.get(e.c!), e.g!, e.t));
  if (e.k === 'r' || e.k === 'p') trackMiss(misses, e as { c: string; g: number; t: number; p?: number });
  if (e.k === 's') done.add(e.s!);
  else if (e.k === 'x') exams.push(e);
  const d = dayOf(e.t);
  days.set(d, (days.get(d) || 0) + 1);
}
export async function load() {
  db = await open();
  const all = await new Promise<JournalEvent[]>((ok, no) => {
    const r = db.transaction('events').objectStore('events').getAll();
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
  all.forEach((e) => events.set(e.id, e));
  rebuild();
  navigator.storage?.persist?.();
}
const uid = () => [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, '0')).join('');
let syncTimer: ReturnType<typeof setTimeout>;
export function log(entry: Omit<JournalEvent, 'id' | 't'>) {
  const e: JournalEvent = { id: uid(), t: Date.now(), ...entry, u: 1 }; // u: not yet sent to the PC
  events.set(e.id, e);
  apply(e);
  emit();
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => sync().catch(() => {}), 4000);
  return put([e]);
}
export const review = (c: string, g: number) => log({ k: 'r', c, g });
/** Answer outside the schedule: it only moves the card when the card was due anyway. */
export const practise = (c: string, ok: boolean) =>
  log({ k: cards.has(c) && isDue(cards.get(c)!, Date.now()) ? 'r' : 'p', c, g: ok ? 3 : 1, p: 1 });
export const favourite = (c: string, on: boolean) => log({ k: 'f', c, on: on ? 1 : 0 });
export const due = (now = Date.now()) =>
  [...cards]
    .filter(([, c]) => isDue(c, now))
    .sort((a, b) => a[1].t + a[1].iv * 864e5 - (b[1].t + b[1].iv * 864e5))
    .map(([k]) => k);
/** The PC no longer knows this device, which keeps its progress and the name of its profile. */
export const cutOff = () => !S.token && !!S.user;
export const pending = () => [...events.values()].filter((e) => e.u).length;
export function streak() {
  let d = dayOf(Date.now()),
    n = 0;
  if (!days.has(d)) d--;
  while (days.has(d)) {
    n++;
    d--;
  }
  return n;
}

// ---------- talking to the PC
export const base = () => (native ? S.server : '');
/** The PC answered, but said no. */
export class Refused extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}
export async function request<T>(path: string, body?: unknown, server = base()): Promise<T> {
  if (native && !server) throw new Error('Aucun PC associé.');
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    ...(S.token ? { authorization: 'Bearer ' + S.token } : {}),
  };
  let status: number, text: string;
  if (native)
    ({ status, text } = await nativeCall(
      'http',
      body ? 'POST' : 'GET',
      server + path,
      JSON.stringify(headers),
      body ? JSON.stringify(body) : '',
    ));
  else {
    const r = await fetch(path, {
      method: body ? 'POST' : 'GET',
      headers,
      body: body ? JSON.stringify(body) : undefined,
    }).catch(() => {
      throw new Error('Le PC ne répond pas.');
    });
    status = r.status;
    text = await r.text();
  }
  let j;
  try {
    j = JSON.parse(text);
  } catch {
    throw new Error('Le PC ne répond pas.');
  }
  if (status !== 200) {
    throw new Refused(j.error || 'Le PC a refusé la demande.', status);
  }
  return j;
}
let running: Promise<void> | null = null;
export const sync = () =>
  (running ??= doSync().finally(() => {
    running = null;
  }));
/** The next sync sends the whole journal again. The PC ignores what it already has. */
function resend() {
  for (const e of events.values()) e.u = 1;
  return put([...events.values()]);
}
async function doSync() {
  if (!S.token) return;
  for (let more = true; more;) {
    const token = S.token,
      out = [...events.values()].filter((e) => e.u).slice(0, 1000);
    const r = await request<{ events: JournalEvent[]; cursor: number; more: boolean; epoch?: number }>('/api/sync', {
      since: S.cursor,
      events: out.map(({ u: _, ...e }) => e),
    }).catch((e) => {
      // Unknown to the PC, for example since a backup was put back: the progress stays here until the next sign-in.
      if (e instanceof Refused && e.status === 401 && S.token === token) set({ token: '' });
      throw e;
    });
    if (S.token !== token) return;
    if ((r.epoch ?? 0) !== S.epoch) {
      // The PC went back to a backup: it may lack what this device sent, and its numbering started again.
      await resend();
      set({ epoch: r.epoch ?? 0, cursor: 0 });
      continue;
    }
    out.forEach((e) => {
      delete e.u;
    });
    const fresh = r.events.filter((e) => !events.has(e.id));
    fresh.forEach((e) => events.set(e.id, e));
    await put([...out, ...fresh]);
    if (fresh.length) rebuild();
    set({ cursor: r.cursor, lastSync: Date.now() });
    more = r.more || out.length === 1000;
  }
}
/** Attach this device to a profile. What was studied before signing in is kept and sent. */
export async function signIn(mode: 'register' | 'login', name: string, pin: string, server?: string) {
  const r = await request<{ token: string; name: string }>('/api/' + mode, { name, pin }, server ?? base());
  await resend();
  set({ token: r.token, user: r.name, cursor: 0, ...(server ? { server } : {}) });
  await sync();
}
export async function signOut() {
  if (pending()) await sync();
  events.clear();
  await new Promise<void>((ok) => {
    const t = db.transaction('events', 'readwrite');
    t.objectStore('events').clear();
    t.oncomplete = () => ok();
  });
  rebuild();
  set({ token: '', user: '', cursor: 0, lastSync: 0 });
}
