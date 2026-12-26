import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { next, isDue, dayOf, trackMiss } from '../src/lib/fsrs.ts';
import { toKana, sameReading } from '../src/lib/kana.ts';
const read = n => JSON.parse(readFileSync(new URL(`../public/data/${n}.json`, import.meta.url)));
const core = read('core'), exams = read('exams'), kanji = read('kanji'), audio = new Set(read('audio'));

test('every N5-N3 word, sentence, phrase and dialogue has a voice file', () => {
  const ids = [...core.words.filter(w => w[5] >= 3).map(w => w[6]), ...core.kana.flatMap(k => [k[2], ...(k[4] ? [k[4][3]] : [])]), ...core.grammar.flatMap(g => g.e.map(e => e.a)), ...core.themes.flatMap(t => t.p.map(p => p.a)), ...Object.values(exams).flatMap(E => ['task', 'point', 'say', 'quick'].flatMap(k => E[k].map(q => q.a)))];
  const missing = ids.filter(a => !audio.has(a) || !existsSync(new URL(`../public/audio/${a}.mp3`, import.meta.url)));
  assert.equal(missing.length, 0, `${missing.length} missing`);
});
test('exam questions have distinct options', () => {
  for (const [l, E] of Object.entries(exams)) for (const k of ['yomi', 'kaki', 'context', 'synonym', 'usage']) for (const q of E[k]) assert.equal(new Set(q.o).size, 4, `${l} ${k} ${q.q}`);
  for (const E of Object.values(exams)) for (const k of ['cloze', 'read-short', 'read-mid', 'read-info']) for (const t of E[k]) for (const q of t.q) assert.equal(new Set(q.o).size, 4, t.t);
  for (const E of Object.values(exams)) for (const t of E.cloze) assert.equal((t.j.match(/【\d】/g) || []).length, t.q.length);
  for (const E of Object.values(exams)) for (const [k, n] of [['task', 4], ['point', 4], ['say', 3], ['quick', 3]]) for (const q of E[k]) { assert.equal(q.o.length, n); assert.ok(q.f); }
});
test('stations point to existing content', () => {
  const g = new Set(core.grammar.map(x => x.id)), seen = new Set();
  for (const [l, L] of Object.entries(core.lines)) for (const s of L) {
    (s.w || []).forEach(i => { assert.ok(core.words[i]); assert.ok(core.words[i][4], core.words[i][1] + ' has no meaning'); assert.ok(!seen.has(i)); seen.add(i); });
    (s.k || []).forEach(c => assert.ok(kanji[c].s.length)); (s.g || []).forEach(x => assert.ok(g.has(x), l + x));
  }
});
test('scheduler: good answers space out, a miss comes back the same day', () => {
  let t = Date.UTC(2027, 0, 1, 12), c = next(undefined, 3, t), last = 0;
  for (let i = 0; i < 6; i++) { assert.ok(c.iv > last, `${c.iv} > ${last}`); last = c.iv; assert.ok(!isDue(c, t)); t += c.iv * 864e5; assert.ok(isDue(c, t)); c = next(c, 3, t); }
  const m = next(c, 1, t); assert.ok(m.s < c.s); assert.ok(isDue(m, t + 11 * 6e4));
  assert.equal(dayOf(new Date(2027, 0, 2, 1).getTime()), dayOf(new Date(2027, 0, 1, 22).getTime()));
});
test('typed readings: every word accepts its own romaji and kana', () => {
  const bad = core.words.filter(w => w[1] !== w[2] && !(sameReading(w[3], w[2]) && sameReading(w[2], w[2], w[3])));
  assert.equal(bad.length, 0, bad.slice(0, 20).map(w => w.slice(1, 4).join(' ')).join(' | '));
  for (const [t, k] of [['otousan', 'おとうさん'], ['konnichi', 'こんにち'], ['hannbunn', 'はんぶん'], ["kin'youbi", 'きんようび'], ['kinnyoubi', 'きんようび'], ['ookii', 'おおきい'], ['sinbun', 'しんぶん'], ['zassi', 'ざっし'], ['matchi', 'まっち'], ['taberu', 'たべる'], ['きって', 'きって']]) assert.ok(sameReading(t, k), t);
  for (const [t, k] of [['obasan', 'おばあさん'], ['kite', 'きって'], ['', 'あ'], ['taber', 'たべる'], ['biyouin', 'びょういん']]) assert.ok(!sameReading(t, k), t);
  assert.equal(toKana('tabe'), 'たべ'); assert.equal(toKana('gakk'), 'がっk');
});
test('mistakes leave the list after a practice success or a later review', () => {
  const m = new Map(), t = Date.UTC(2027, 0, 1, 12), e = (g, dt = 0, p) => trackMiss(m, { c: 'x', g, t: t + dt, p });
  e(1); e(3, 6e5); assert.equal(m.size, 1); e(3, 864e5); assert.equal(m.size, 0);
  e(1); e(2, 864e5); assert.equal(m.size, 1); e(3, 6e4, 1); assert.equal(m.size, 0);
});
test('expressions: thirty-two themes of fifteen, each with its situation and its own card', () => {
  const ps = core.themes.flatMap(t => t.p), key = p => p.j.replace(/\[[^\]]+\]/g, '');
  assert.equal(core.themes.length, 32); for (const t of core.themes) { assert.equal(t.p.length, 15, t.id); assert.ok([3, 4, 5].includes(t.l) && t.c.length === 1, t.id); }
  assert.equal(new Set(ps.map(key)).size, ps.length);
  for (const p of ps) { assert.ok(p.r && p.f && p.sit && 'FPTN'.includes(p.pol), p.j); if (p.rep) assert.equal(p.rep.length, 2, p.j); }
});
test('kana: every sign is in one station, with its strokes, and katakana has all of hiragana plus the foreign sounds', () => {
  const all = core.kana.map(k => k[0]), at = core.lines.K.flatMap(s => s.c), up = c => [...c].map(x => String.fromCharCode(x.charCodeAt(0) + 96)).join('');
  assert.equal(new Set(all).size, all.length); assert.deepEqual([...at].sort((a, b) => a - b), all.map((_, i) => i));
  for (const [c, ro, , s, x] of core.kana) { assert.ok(ro, c); assert.equal(s.length, c.length, c); assert.ok(s.every(p => p.length), c); if (x) assert.ok(x[0].includes(c) && x[1] && x[2], c); }
  const kata = new Set(all.filter(c => c > '゠')), hira = all.filter(c => c < '゠');
  assert.equal(hira.length, 104); assert.ok(hira.every(c => kata.has(up(c)))); assert.equal(kata.size, 123);
  for (const c of ['ファ', 'ティ', 'ウィ', 'ジェ', 'デュ', 'ヴ', 'ギャ', 'ピョ']) assert.ok(kata.has(c), c);
  assert.deepEqual(core.lines.K.slice(0, 24).map(s => s.c[0]), [0, 5, 10, 15, 20, 25, 30, 35, 43, 46, 56, 71, 89, 94, 99, 104, 109, 114, 119, 124, 132, 135, 145, 160]);
});
test('every kanji is in exactly one station, so the flashcard series cover them all once', () => {
  const core = JSON.parse(readFileSync(new URL('../public/data/core.json', import.meta.url), 'utf8')), kanji = JSON.parse(readFileSync(new URL('../public/data/kanji.json', import.meta.url), 'utf8'));
  for (const [line, stations] of Object.entries(core.lines)) for (const c of stations.flatMap(s => s.k ?? [])) assert.equal(`N${kanji[c].l}`, line, c);
  const all = Object.values(core.lines).flatMap(l => l.flatMap(s => s.k ?? []));
  assert.equal(new Set(all).size, all.length); assert.equal(all.length, Object.keys(kanji).length);
});
