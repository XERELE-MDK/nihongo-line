import { DatabaseSync } from 'node:sqlite';
import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

const sha = s => createHash('sha256').update(s).digest('hex');
const KINDS = new Set(['r', 's', 'x', 'p', 'f']);   // review, part finished, exam, practice, favourite

/** Profiles and their append-only study journal. Devices rebuild their state from the journal. */
export function openDb(file) {
  const db = new DatabaseSync(file);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE COLLATE NOCASE, salt TEXT NOT NULL, pin TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS tokens(hash TEXT PRIMARY KEY, user INTEGER NOT NULL REFERENCES users(id));
    CREATE TABLE IF NOT EXISTS events(seq INTEGER PRIMARY KEY AUTOINCREMENT, user INTEGER NOT NULL REFERENCES users(id),
      id TEXT NOT NULL, t INTEGER NOT NULL, body TEXT NOT NULL, UNIQUE(user, id));`);
  const q = {
    user: db.prepare('SELECT * FROM users WHERE name=?'),
    addUser: db.prepare('INSERT INTO users(name,salt,pin) VALUES(?,?,?)'),
    addToken: db.prepare('INSERT INTO tokens(hash,user) VALUES(?,?)'),
    byToken: db.prepare('SELECT u.id,u.name FROM tokens t JOIN users u ON u.id=t.user WHERE t.hash=?'),
    addEvent: db.prepare('INSERT OR IGNORE INTO events(user,id,t,body) VALUES(?,?,?,?)'),
    since: db.prepare('SELECT seq,body FROM events WHERE user=? AND seq>? ORDER BY seq LIMIT 5000'),
  };
  const hashPin = (pin, salt) => scryptSync(pin, salt, 32).toString('hex');
  const issue = user => { const t = randomBytes(24).toString('base64url'); q.addToken.run(sha(t), user); return t; };
  return {
    register(name, pin) {
      if (q.user.get(name)) return null;
      const salt = randomBytes(12).toString('hex');
      return issue(q.addUser.run(name, salt, hashPin(pin, salt)).lastInsertRowid);
    },
    login(name, pin) {
      const u = q.user.get(name);
      if (!u || !timingSafeEqual(Buffer.from(u.pin), Buffer.from(hashPin(pin, u.salt)))) return null;
      return { token: issue(u.id), name: u.name };
    },
    auth: token => q.byToken.get(sha(token)),
    sync(user, events, since) {
      db.exec('BEGIN');
      try {
        for (const e of events) q.addEvent.run(user, e.id, e.t, JSON.stringify(e));
        db.exec('COMMIT');
      } catch (err) { db.exec('ROLLBACK'); throw err; }
      const rows = q.since.all(user, since);
      const epoch = db.prepare('PRAGMA user_version').get().user_version;   // changes when a backup is put back
      return { epoch, events: rows.map(r => JSON.parse(r.body)), cursor: rows.length ? rows.at(-1).seq : since, more: rows.length === 5000 };
    },
    close: () => db.close(),
  };
}

export const validEvent = e => e && typeof e === 'object' && typeof e.id === 'string' && e.id.length > 7 && e.id.length <= 40
  && Number.isSafeInteger(e.t) && e.t > 0 && KINDS.has(e.k) && JSON.stringify(e).length < 8000;
