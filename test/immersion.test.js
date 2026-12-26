import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
const json = n => JSON.parse(readFileSync(new URL(`../public/data/${n}.json`, import.meta.url)));
const core = json('core'), scenes = json('immersion'), audio = new Set(json('audio'));
const bare = s => s.replace(/[一-龯々]+\[[^\]]+\]/g, '');
const voiced = (a, name) => assert.ok(audio.has(a) && existsSync(new URL(`../public/audio/${a}.mp3`, import.meta.url)), name + ': no voice');

test('immersion: every scene has two people, a place, a dialogue and a part to play, all voiced and with furigana', () => {
  assert.equal(new Set(scenes.map(s => s.id)).size, scenes.length); for (const l of [5, 4, 3]) assert.ok(scenes.filter(s => s.l === l).length >= 5, 'N' + l);
  for (const s of scenes) {
    assert.deepEqual(Object.keys(s.who).sort(), ['A', 'B'], s.id); assert.ok(s.who[s.me], s.id); assert.equal([...s.c].length, 1);
    assert.ok(s.t.length >= 8 && s.t.filter(x => x.w === s.me).length >= 3, s.id + ': too few lines');
    for (const x of [s.at, ...s.t]) { assert.ok(!/[一-龯々]/.test(bare(x.j)), `${s.id}: kanji without furigana in ${x.j}`); assert.ok(x.f.length > 1, x.j); voiced(x.a, x.j); }
    for (const x of s.t) assert.ok(s.who[x.w], x.j);
  }
});
test('immersion: three questions in Japanese, each with three different answers', () => {
  for (const s of scenes) {
    assert.equal(s.q.length, 3, s.id);
    for (const q of s.q) { voiced(q.a, q.j); assert.equal(new Set(q.o).size, 3, q.j); for (const j of [q.j, ...q.o]) assert.ok(!/[一-龯々]/.test(bare(j)), `${s.id}: kanji without furigana in ${j}`); }
  }
});
test('immersion: what a scene offers to keep exists in the lessons', () => {
  const words = new Set(core.words.map(w => `w:${w[1]}|${w[2]}`)), all = JSON.stringify(core).replace(/([一-龯々])\[[^\]]+\]/g, '$1');
  for (const s of scenes) { assert.ok(s.k.length >= 3, s.id); for (const k of s.k) assert.ok(k.startsWith('w:') ? words.has(k) : all.includes(JSON.stringify(k.slice(2)).slice(1, -1)), `${s.id}: ${k}`); }
});
