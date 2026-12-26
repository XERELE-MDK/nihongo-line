import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ALIKE, DOUBLES } from '../src/lib/alike.ts';
import { COURSE, watchUrl } from '../src/lib/videos.ts';
import { beats, differs } from '../src/lib/kana.ts';
const text = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8'), json = n => JSON.parse(text(`public/data/${n}.json`));
const core = json('core'), guide = json('guide'), audio = new Set(json('audio'));
const signs = new Map(core.kana.map(([c, , , s]) => [c, s[0]]));

// ---------- colour themes
const css = text('src/styles/index.css') + text('src/styles/palettes.css');
const tokens = selector => { const at = css.indexOf(selector + ' {'); assert.ok(at >= 0, selector); return Object.fromEntries([...css.slice(at, css.indexOf('}', at)).matchAll(/--([\w-]+): (#[0-9a-f]+);/g)].map(m => [m[1], m[2]])); };
const light = h => { const s = h.length < 6 ? [...h.slice(1)].map(c => c + c).join('') : h.slice(1), [r, g, b] = [0, 2, 4].map(i => { const v = parseInt(s.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const ids = [...text('src/lib/theme.ts').matchAll(/^  \['(\w+)', '.', '/gm)].map(m => m[1]);
test('colour themes: each one is complete, and its text is readable in light and in dark', () => {
  assert.equal(ids.length, 8); assert.equal(ids[0], 'shu');
  const shu = tokens(`:root,\n[data-palette='shu']`), night = { ...shu, ...tokens(`[data-theme='dark']`) }, names = [];
  for (const id of ids.slice(1)) for (const [mode, sel, base] of [['light', '[data-palette]', shu], ['dark', `[data-theme='dark']`, night]]) {
    const own = tokens(`[data-palette='${id}']${sel}`), t = { ...base, ...own }, at = `${id} ${mode}`;
    names.push(Object.keys(own).join());
    for (const [a, b, least] of [['ink', 'bg', 7], ['ink', 'surface', 7], ['ink', 'soft', 6], ['ink', 'goldbg', 4.5], ['ink', 'goodbg', 4.5], ['ink', 'badbg', 4.5], ['muted', 'bg', 4.5], ['muted', 'surface', 4.5], ['muted', 'soft', 4.5], ['ctat', 'cta', 4.5], ['cta', 'bg', 4.5], ['cta', 'surface', 4.5], ['cta', 'soft', 3], ['skyt', 'sky1', 4.5], ['skyt', 'sky2', 4.5], ['good', 'surface', 4.5], ['bad', 'surface', 4.5], ['sound', 'surface', 4.5]])
      assert.ok(contrast(t[a], t[b]) >= least, `${at}: ${a} on ${b} is ${contrast(t[a], t[b]).toFixed(2)}`);
    assert.ok(contrast('#ffffff', t.seal) >= 4.5, at + ' seal'); assert.ok(contrast('#fff3dc', t.night) >= 7, at + ' night');
  }
  assert.equal(new Set(names).size, 1, 'every theme sets the same colours');
});

// ---------- reading rules and look-alikes
test('kana rules: four lessons, a voice for every word, the right spelling is among the known words', () => {
  assert.deepEqual(core.rules.map(r => r.id), ['allongements', 'pause', 'voiles', 'combines']);
  for (const r of core.rules) {
    for (const w of [...r.r.flatMap(x => x.w), ...r.p.flat()]) { assert.match(w[0], /^[ぁ-ゖァ-ヺー]+$/); assert.ok(audio.has(w[3]), w[0]); }
    for (const [a, b] of r.p) { assert.notEqual(a[0], b[0]); assert.ok(differs(a[0], b[0]).flat().length, a[0]); }
    for (const [ask, a, ...ws] of r.q) { assert.ok(ask && audio.has(a), ws[0]); assert.equal(new Set(ws).size, 3); }
    assert.ok(r.p.length >= 5 && r.q.length >= 5 && r.n.length >= 2, r.id);
  }
});
test('beats: a small ya joins its sign, a pause and a long mark last one', () => {
  for (const [w, n] of [['おばさん', 4], ['おばあさん', 5], ['きって', 3], ['びょういん', 4], ['びよういん', 5], ['コーヒー', 4], ['フォーク', 3]]) assert.equal(beats(w).length, n, w);
  assert.deepEqual(differs('おばさん', 'おばあさん'), [[], [2]]); assert.deepEqual(differs('きて', 'きって'), [[], [1]]); assert.deepEqual(differs('びよういん', 'びょういん'), [[0, 1], [0]]); assert.deepEqual(differs('かき', 'かぎ'), [[1], [1]]);
});
test('look-alikes: every sign has a drawing, and the coloured strokes exist in it', () => {
  for (const [script, range] of [['hiragana', /^[ぁ-ゖ]$/], ['katakana', /^[ァ-ヺ]$/]]) for (const g of ALIKE[script]) {
    assert.ok(g.tip && g.signs.length > 1);
    for (const [c, marks, why] of g.signs) { assert.match(c, range); assert.ok(why); for (const [i, a = 0, b = 1] of marks) assert.ok(signs.get(c)[i] && a < b && a >= 0 && b <= 1, c + i); }
  }
  for (const [k, c] of DOUBLES) { assert.ok(signs.has(k)); assert.notEqual(k, c); }
});

// ---------- videos
test('videos: well-formed addresses, no double, and each one leads to a lesson that exists', () => {
  const all = COURSE.flatMap(c => c.v), known = new Set(['alike', 'groupes', ...core.decks.map(d => d.id), ...Object.entries(core.lines).flatMap(([l, L]) => L.map((x, i) => `${l}-${i + 1}`)), ...core.rules.map(r => r.id), ...core.grammar.map(g => g.id), ...guide.forms.map(f => f.id)]);
  assert.equal(new Set(all.map(v => v.id)).size, all.length);
  for (const v of all) { assert.match(watchUrl(v), /^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/); assert.ok(v.s > 60); for (const x of v.on) assert.ok(known.has(x), v.t + x); }
  const title = id => core.grammar.find(g => g.id === id).t;
  for (const [id, t] of [['g540', 'よね'], ['g436', 'んです'], ['g437', 'たり'], ['g438', '始める'], ['g403', 'ながら']]) assert.ok(title(id).includes(t), id);
});
test('grammar: every lesson has a station, and only one', () => {
  const at = Object.values(core.lines).flat().flatMap(s => s.g ?? []); assert.equal(at.length, new Set(at).size); assert.deepEqual([...at].sort(), core.grammar.map(g => g.id).sort());
});
