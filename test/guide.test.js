import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { conjugate } from '../src/lib/verbs.ts';
import { toRomaji } from '../src/lib/kana.ts';
const read = n => JSON.parse(readFileSync(new URL(`../public/data/${n}.json`, import.meta.url)));
const guide = read('guide'), kanji = read('kanji'), core = read('core'), audio = new Set(read('audio'));
const kana = s => s.replace(/[^\[\]ぁ-んー]+\[([^\]]+)\]/g, '$1');
const strokes = s => s ? s.split(',').flatMap(x => { const [a, b = a] = x.split('-').map(Number); return Array.from({ length: b - a + 1 }, (_, i) => a + i); }) : [];

// Written by hand, in the order of FORMS: one verb for each ending, then every exception.
const FORMS = ['dic', 'masu', 'nai', 'te', 'ta', 'pot', 'vol', 'ba', 'tara', 'pass', 'caus', 'cpas', 'imp', 'proh'];
const EXPECTED = `
買[か]う 5 かう かいます かわない かって かった かえる かおう かえば かったら かわれる かわせる かわされる かえ かうな
書[か]く 5 かく かきます かかない かいて かいた かける かこう かけば かいたら かかれる かかせる かかされる かけ かくな
泳[およ]ぐ 5 およぐ およぎます およがない およいで およいだ およげる およごう およげば およいだら およがれる およがせる およがされる およげ およぐな
話[はな]す 5 はなす はなします はなさない はなして はなした はなせる はなそう はなせば はなしたら はなされる はなさせる はなさせられる はなせ はなすな
待[ま]つ 5 まつ まちます またない まって まった まてる まとう まてば まったら またれる またせる またされる まて まつな
死[し]ぬ 5 しぬ しにます しなない しんで しんだ しねる しのう しねば しんだら しなれる しなせる しなされる しね しぬな
遊[あそ]ぶ 5 あそぶ あそびます あそばない あそんで あそんだ あそべる あそぼう あそべば あそんだら あそばれる あそばせる あそばされる あそべ あそぶな
飲[の]む 5 のむ のみます のまない のんで のんだ のめる のもう のめば のんだら のまれる のませる のまされる のめ のむな
帰[かえ]る 5 かえる かえります かえらない かえって かえった かえれる かえろう かえれば かえったら かえられる かえらせる かえらされる かえれ かえるな
行[い]く 5 いく いきます いかない いって いった いける いこう いけば いったら いかれる いかせる いかされる いけ いくな
食[た]べる 1 たべる たべます たべない たべて たべた たべられる たべよう たべれば たべたら たべられる たべさせる たべさせられる たべろ たべるな
する 0 する します しない して した できる しよう すれば したら される させる させられる しろ するな
来[く]る 0 くる きます こない きて きた こられる こよう くれば きたら こられる こさせる こさせられる こい くるな
勉強[べんきょう]する 0 べんきょうする べんきょうします べんきょうしない べんきょうして べんきょうした べんきょうできる べんきょうしよう べんきょうすれば べんきょうしたら べんきょうされる べんきょうさせる べんきょうさせられる べんきょうしろ べんきょうするな`;
test('every kind of verb conjugates as in a grammar book', () => {
  const say = (v, f) => kana(conjugate(v, f).join(''));
  for (const line of EXPECTED.trim().split('\n')) {
    const [j, g, ...forms] = line.split(' '); assert.equal(forms.length, FORMS.length, j);
    forms.forEach((x, i) => assert.equal(say({ j, g: +g }, FORMS[i]), x, `${j} ${FORMS[i]}`));
  }
  assert.equal(say({ j: 'ある', g: 5 }, 'nai'), 'ない'); assert.equal(say({ j: 'ある', g: 5 }, 'nakatta'), 'なかった'); assert.equal(say({ j: 'くれる', g: 1 }, 'imp'), 'くれ');
  for (const [f, x] of [['masen', 'のみません'], ['mashita', 'のみました'], ['masendeshita', 'のみませんでした'], ['tai', 'のみたい'], ['teiru', 'のんでいる'], ['nakatta', 'のまなかった']]) assert.equal(say({ j: '飲[の]む', g: 5 }, f), x);
});
test('verb guide: sixty verbs, a voice for each form in use, one for each example', () => {
  const heard = a => audio.has(a) && existsSync(new URL(`../public/audio/${a}.mp3`, import.meta.url)), ids = guide.forms.map(f => f.id);
  assert.equal(guide.verbs.length, 60); assert.equal(new Set(guide.verbs.map(v => v.j)).size, 60);
  for (const v of guide.verbs) { assert.ok(heard(v.ca), v.c); ids.forEach((f, i) => v.no?.includes(f) ? assert.equal(v.a[i], '', v.j + f) : assert.ok(heard(v.a[i]), v.j + f)); }
  const grammar = new Set(core.grammar.map(g => g.id));
  for (const f of guide.forms) { for (const g of '510') assert.ok(f.r[g], f.id + g); assert.equal(f.e.length, 2); for (const e of f.e) assert.ok(heard(e.a), e.j); if (f.g) assert.ok(grammar.has(f.g)); }
  for (const p of guide.pairs) assert.ok(heard(p[4]) && heard(p[5]), p[0]);
  for (const o of guide.oral) assert.ok(heard(o[4]), o[2]);
});
test('kanji structure: every kanji has a radical, and its parts share out all its strokes', () => {
  const known = new Set(guide.rad.map(r => r.n)); assert.deepEqual(Object.keys(guide.kanji).sort(), Object.keys(kanji).sort());
  for (const [c, [n, , rad, parts]] of Object.entries(guide.kanji)) {
    const all = kanji[c].s.length; assert.ok(known.has(n), c); assert.ok(strokes(rad).every(i => i < all), c);
    if (parts.length) assert.deepEqual(parts.flatMap(p => strokes(p[2])).sort((a, b) => a - b), Array.from({ length: all }, (_, i) => i), c);
    for (const p of parts) if (p[3]) assert.ok(kanji[c].on.includes(p[3]), c);
  }
  const [n, shape] = guide.kanji['海']; assert.equal(n, 85); assert.equal(shape, '氵'); assert.equal(guide.kanji['時'][3][1][3], 'じ');
});
test('romaji keeps long vowels and double consonants', () => {
  for (const [k, r] of [['いこう', 'ikō'], ['まって', 'matte'], ['はなして', 'hanashite'], ['べんきょう', 'benkyō'], ['つくる', 'tsukuru'], ['しんで', 'shinde'], ['まっち', 'matchi']]) assert.equal(toRomaji(k), r);
});
test('radicals: each shape in use has a name and a voice, and the 120 most shared cover most kanji', () => {
  const count = new Map(); for (const [n, shape] of Object.values(guide.kanji)) if (shape) count.set(`${n}:${shape}`, (count.get(`${n}:${shape}`) ?? 0) + 1);
  const listed = guide.rad.flatMap(r => r.s.map(([x, name, a]) => { assert.match(name, /^[ぁ-ん、]+$/, r.c); assert.ok(audio.has(a) && existsSync(new URL(`../public/audio/${a}.mp3`, import.meta.url)), name); return `${r.n}:${x}`; }));
  assert.deepEqual(listed.sort(), [...count.keys()].sort());
  const top = [...count.values()].sort((a, b) => b - a).slice(0, 120); assert.ok(top.at(-1) >= 3);
  assert.ok(top.reduce((a, b) => a + b) / Object.keys(guide.kanji).length > .9);
  const names = Object.fromEntries(guide.rad.flatMap(r => r.s.map(([x, name]) => [r.n + x, name])));
  // One radical, one name for each of its shapes; one drawing, two radicals.
  for (const [k, name] of [['85氵', 'さんずい'], ['85水', 'みず'], ['61忄', 'りっしんべん'], ['86灬', 'れっか'], ['130月', 'にくづき'], ['74月', 'つき、つきへん'], ['170⻖', 'こざとへん'], ['163⻏', 'おおざと'], ['94⺨', 'けものへん']]) assert.equal(names[k], name);
});
