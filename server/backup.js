import { cpSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const DAY = /^\d{4}-\d\d-\d\d$/;
const two = n => String(n).padStart(2, '0');
export const dayName = (d = new Date()) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;

/** Where the data and its copies are. Copies stay off when only DATA_DIR is set: a trial server must not mix its data with yours. */
export function places(env = process.env) {
  const data = resolve(env.DATA_DIR ?? fileURLToPath(new URL('../data', import.meta.url)));
  const own = join(env.XDG_DATA_HOME || join(homedir(), '.local/share'), 'nihongo-line/backups');
  return { data, backups: env.BACKUP_DIR ? resolve(env.BACKUP_DIR) : env.DATA_DIR ? null : own };
}
export const listBackups = dir => existsSync(dir) ? readdirSync(dir).filter(n => DAY.test(n)).sort() : [];

/** The last thirty days, then the first copy of each of the last twelve months. */
export function toKeep(names) {
  const months = new Map();
  for (const n of [...names].sort()) if (!months.has(n.slice(0, 7))) months.set(n.slice(0, 7), n);
  return new Set([...[...names].sort().slice(-30), ...[...months.values()].slice(-12)]);
}

/** Copies the data folder into a folder named after the day, once a day. Returns its path, or null when today's copy exists. */
export function backupDaily(data, dir, now = new Date()) {
  if (!relative(data, dir).startsWith('..')) throw new Error('Le dossier des sauvegardes doit être hors du dossier des données.');
  const to = join(dir, dayName(now)), part = to + '.partial';
  if (existsSync(to)) return null;
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  rmSync(part, { recursive: true, force: true });
  try {
    mkdirSync(part, { mode: 0o700 });
    cpSync(data, part, { recursive: true, filter: f => !/^progress\.db/.test(basename(f)) });
    // SQLite writes the copy itself, so it is whole even while a phone is syncing.
    const db = new DatabaseSync(join(data, 'progress.db'), { timeout: 5000 });
    try { db.prepare('VACUUM INTO ?').run(join(part, 'progress.db')); } finally { db.close(); }
    check(join(part, 'progress.db'));
    renameSync(part, to);
  } catch (e) { rmSync(part, { recursive: true, force: true }); throw e; }
  const all = listBackups(dir), keep = toKeep(all);
  for (const n of all) if (!keep.has(n)) rmSync(join(dir, n), { recursive: true, force: true });
  return to;
}
function check(file) {
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    if (db.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok') throw new Error('La copie de la base est abîmée.');
    return db.prepare('SELECT (SELECT count(*) FROM users) AS users, (SELECT count(*) FROM events) AS events').get();
  } finally { db.close(); }
}

/** Puts a copy back in place. What was there is first set aside among the copies, and never deleted. */
export function restore(data, dir, name, now = new Date()) {
  if (!listBackups(dir).includes(name)) throw new Error(`Aucune sauvegarde du ${name}.`);
  const from = join(dir, name), file = join(data, 'progress.db'), found = check(join(from, 'progress.db'));
  let aside = null;
  if (existsSync(data) && readdirSync(data).length) {
    if (existsSync(file)) {
      const db = new DatabaseSync(file);
      // Leaving the WAL mode needs the file for oneself: it fails while the server runs. A damaged base goes on.
      try { db.exec('PRAGMA journal_mode=DELETE'); } catch (e) { if (e.errcode === 5) throw new Error('Le serveur est en marche. Arrêtez-le avant de restaurer.'); } finally { db.close(); }
    }
    aside = join(dir, `avant-restauration-${dayName(now)}-${two(now.getHours())}${two(now.getMinutes())}${two(now.getSeconds())}`);
    cpSync(data, aside, { recursive: true, errorOnExist: true, force: false });
  }
  mkdirSync(data, { recursive: true, mode: 0o700 });
  for (const x of ['', '-wal', '-shm', '-journal']) rmSync(file + x, { force: true });
  cpSync(from, data, { recursive: true });
  // A new number for the journal: devices that see it change send and read everything again.
  const db = new DatabaseSync(file);
  try { db.exec(`PRAGMA user_version=${Math.floor(now / 1000)}`); } finally { db.close(); }
  return { aside, ...found };
}

function main() {
  const { data, backups } = places(), name = process.argv[2];
  if (!backups) throw new Error('DATA_DIR est défini : indiquez aussi BACKUP_DIR.');
  const all = listBackups(backups);
  if (!name) {
    console.log(all.length ? `Sauvegardes dans ${backups} :\n` : `Aucune sauvegarde dans ${backups}.`);
    for (const n of all) { const c = check(join(backups, n, 'progress.db')); console.log(`  ${n}   profils : ${c.users}, actions : ${c.events}`); }
    if (all.length) console.log(`\nPour en remettre une, arrêtez le serveur puis lancez : npm run restore -- ${all.at(-1)}`);
    return;
  }
  const r = restore(data, backups, name);
  console.log(`Sauvegarde du ${name} remise en place (profils : ${r.users}, actions : ${r.events}).`);
  if (r.aside) console.log(`Les données d’avant sont gardées dans ${r.aside}`);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { main(); } catch (e) { console.error(e.message); process.exitCode = 1; }
}
