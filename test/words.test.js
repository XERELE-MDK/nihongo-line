import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { COURSE } from '../src/lib/videos.ts';
const json = n => JSON.parse(readFileSync(new URL(`../public/data/${n}.json`, import.meta.url)));
const core = json('core'), audio = new Set(json('audio')), W = core.words;
const bare = s => s.replace(/[一-龯々]+\[[^\]]+\]/g, '');

test('vocabulary: every N5 and N4 word, and every word of a theme, has a sentence with its meaning and its voice', () => {
  const ids = new Set([...W.filter(w => w[5] >= 4).map(w => w[0]), ...core.decks.flatMap(d => d.w)]);
  for (const i of ids) {
    const e = core.ex[i], name = W[i][1]; assert.ok(e, name + ' has no sentence');
    const [j, f, a] = e;
    assert.match(j, /^[^*]*\*[^*]+\*[^*]*$/, name + ': one marked word'); assert.ok(f.length > 2, name);
    assert.ok(!/[一-龯々]/.test(bare(j)), `${name}: kanji without furigana in ${j}`);
    assert.ok(audio.has(a) && existsSync(new URL(`../public/audio/${a}.mp3`, import.meta.url)), name + ': no voice');
  }
  assert.ok(ids.size > 1500);
});
test('vocabulary: the marked word is the word of the card, in its own reading', () => {
  for (const [i, [j]] of Object.entries(core.ex)) {
    const [, jp, kana] = W[i], said = j.match(/\*([^*]+)\*/)[1].replace(/[一-龯々]+\[([^\]]+)\]/g, '$1');
    let n = 0; while (n < said.length && said[n] === kana[n]) n++;
    assert.ok(n >= Math.max(1, kana.length - 2), `${jp} (${kana}) is read ${said} in ${j}`);
  }
});
test('word themes: thirteen of sixteen words, none twice, and the JLPT lists keep their place', () => {
  assert.equal(core.decks.length, 13); assert.equal(new Set(core.decks.map(d => d.id)).size, 13);
  for (const d of core.decks) { assert.equal(new Set(d.w).size, 16, d.id); assert.ok(d.c.length === 1 && [4, 5].includes(d.l)); }
  W.forEach((w, i) => assert.equal(w[0], i)); assert.ok(W.slice(0, 7740).every(w => !w[8])); assert.ok(W.slice(7740).every(w => w[8] === 1));
  const key = w => w[1] + '|' + w[2]; for (const w of W.slice(7740)) assert.ok(!W.slice(0, 7740).some(x => key(x) === key(w)), key(w));
});
test('videos about words lead to a series that exists', () => {
  const ids = new Set([...core.decks.map(d => d.id), ...Object.values(core.lines).flatMap((L, k) => L.map((s, i) => s.w?.length && `${Object.keys(core.lines)[k]}-${i + 1}`))]);
  const on = COURSE.filter(c => '数語'.includes(c.seal)).flatMap(c => c.v).flatMap(v => v.on);
  assert.ok(on.length > 30); for (const x of on) assert.ok(ids.has(x), x);
});
