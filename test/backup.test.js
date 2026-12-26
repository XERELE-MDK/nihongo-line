import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDb } from '../server/db.js';
import { backupDaily, listBackups, places, restore, toKeep } from '../server/backup.js';

const ev = n => ({ id: 'evt-' + String(n).padStart(8, '0'), t: 1000 + n, k: 'r', c: 'w:人|ひと', g: 3 });
const day = n => new Date(2026, 0, n, 12);
function setup() {
  const root = mkdtempSync(join(tmpdir(), 'jap-save-')), data = join(root, 'data'), dir = join(root, 'copies');
  mkdirSync(join(data, 'certs'), { recursive: true }); writeFileSync(join(data, 'android.keystore'), 'key-1'); writeFileSync(join(data, 'certs/ca.key'), 'ca-1');
  const db = openDb(join(data, 'progress.db')), user = db.auth(db.register('Test', '1234'));
  test.after(() => rmSync(root, { recursive: true, force: true }));
  return { root, data, dir, db, user };
}

test('backup: one private copy a day, taken while the server works, with the keys', () => {
  const { data, dir, db, user } = setup();
  db.sync(user.id, [ev(1), ev(2)], 0);   // still in the write-ahead log
  const to = backupDaily(data, dir, day(1));
  assert.ok(to.endsWith('2026-01-01')); assert.equal(backupDaily(data, dir, day(1)), null);
  assert.deepEqual(readdirSync(to).sort(), ['android.keystore', 'certs', 'progress.db']); assert.equal(readFileSync(join(to, 'certs/ca.key'), 'utf8'), 'ca-1');
  assert.equal(statSync(dir).mode & 0o777, 0o700); assert.equal(statSync(to).mode & 0o777, 0o700);
  const copy = openDb(join(to, 'progress.db')); assert.equal(copy.sync(user.id, [], 0).events.length, 2); copy.close(); db.close();
});
test('backup: a damaged base makes no copy and removes none', () => {
  const { data, dir, db } = setup();
  backupDaily(data, dir, day(1)); db.close();
  writeFileSync(join(data, 'progress.db'), 'not a database at all'.repeat(400));
  assert.throws(() => backupDaily(data, dir, day(2))); assert.deepEqual(readdirSync(dir), ['2026-01-01']);
});
test('backup: thirty days and the first copy of twelve months stay, other folders are left alone', () => {
  const names = []; for (let d = new Date(2025, 0, 1, 12); d < new Date(2026, 6, 1); d.setDate(d.getDate() + 1)) names.push(d.toISOString().slice(0, 10));
  const keep = toKeep(names); assert.ok(keep.has('2026-06-30') && keep.has('2026-06-01') && keep.has('2025-07-01')); assert.ok(!keep.has('2026-05-31') && !keep.has('2025-06-01')); assert.equal(keep.size, 41);
  const { data, dir, db } = setup();
  mkdirSync(join(dir, 'mes-notes'), { recursive: true });
  for (let i = 1; i <= 35; i++) backupDaily(data, dir, day(i));
  assert.equal(listBackups(dir).length, 31); assert.ok(existsSync(join(dir, '2026-01-01')) && !existsSync(join(dir, '2026-01-02')) && existsSync(join(dir, 'mes-notes'))); db.close();
});
test('restore: refused while the server runs, sets the present data aside, and gives the journal a new number', () => {
  const { data, dir, db, user } = setup();
  db.sync(user.id, [ev(1)], 0); backupDaily(data, dir, day(1)); db.sync(user.id, [ev(2)], 0); writeFileSync(join(data, 'android.keystore'), 'key-2');
  assert.equal(db.sync(user.id, [], 0).epoch, 0);
  assert.throws(() => restore(data, dir, '2026-01-01'), /en marche/); assert.equal(db.sync(user.id, [], 0).events.length, 2);
  assert.throws(() => restore(data, dir, '../data'), /Aucune sauvegarde/);
  db.close();
  const r = restore(data, dir, '2026-01-01', day(3)); assert.deepEqual([r.users, r.events], [1, 1]);
  const now = openDb(join(data, 'progress.db')), old = openDb(join(r.aside, 'progress.db'));
  assert.equal(now.sync(user.id, [], 0).events.length, 1); assert.equal(now.sync(user.id, [], 0).epoch, Math.floor(day(3) / 1000)); assert.equal(readFileSync(join(data, 'android.keystore'), 'utf8'), 'key-1');
  assert.equal(old.sync(user.id, [], 0).events.length, 2); assert.equal(readFileSync(join(r.aside, 'android.keystore'), 'utf8'), 'key-2');
  now.close(); old.close(); backupDaily(data, dir, day(4)); assert.ok(existsSync(r.aside));
  const again = openDb(join(dir, '2026-01-04/progress.db')); assert.notEqual(again.sync(user.id, [], 0).epoch, 0); again.close();
});
test('restore: works when the data folder is gone or its base is damaged', () => {
  const { data, dir, db } = setup();
  backupDaily(data, dir, day(1)); db.close();
  writeFileSync(join(data, 'progress.db'), 'broken'.repeat(1000)); assert.ok(restore(data, dir, '2026-01-01', day(2)).aside);
  rmSync(data, { recursive: true }); assert.equal(restore(data, dir, '2026-01-01', day(3)).aside, null); assert.ok(existsSync(join(data, 'certs/ca.key')));
});
test('backup: a trial server on other data keeps away from the real copies', () => {
  assert.equal(places({ DATA_DIR: '/tmp/x' }).backups, null); assert.equal(places({ DATA_DIR: '/tmp/x', BACKUP_DIR: '/tmp/y' }).backups, '/tmp/y'); assert.match(places({}).backups, /nihongo-line\/backups$/);
  const { data, db } = setup(); assert.throws(() => backupDaily(data, join(data, 'copies')), /hors du dossier/); db.close();
});
