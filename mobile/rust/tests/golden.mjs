// Writes golden.json: answers of the web app's own code, which the Rust engine must give too.
// Usage: node mobile/rust/tests/golden.mjs   from the root of the project.
import { readFileSync, writeFileSync } from 'node:fs';
import { next, isDue } from '../../../src/lib/fsrs.ts';
import { beats, canon, differs, sameReading, toKana, toRomaji } from '../../../src/lib/kana.ts';
import { conjugate } from '../../../src/lib/verbs.ts';
const core = JSON.parse(readFileSync('public/data/core.json')), guide = JSON.parse(readFileSync('public/data/guide.json'));
let seed = 7;
const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n;
const T0 = Date.UTC(2026, 0, 5, 9);
const fsrs = Array.from({ length: 300 }, () => {
  let c, t = T0;
  const log = Array.from({ length: 2 + rnd(9) }, () => { t += rnd(3) ? rnd(40 * 864e5) : rnd(4 * 36e5); const g = 1 + rnd(4); c = next(c, g, t); return [g, t]; });
  const at = t + rnd(90 * 864e5);
  return { log, out: [c.s, c.d, c.iv, c.n, c.lapses], at, due: isDue(c, at) };
});
const words = core.words.filter((_, i) => i % 9 === 0);
const typed = ['konnichiwa', 'konnnichiwa', 'kon\'ya', 'gakkou', 'matcha', 'tōkyō', 'shinkansen', 'nn', 'ryokou', 'ｋａｎａ', 'kana desu', 'jyuu', 'xtsu', 'ko-hi-', 'zutto', 'annnai', 'hon'];
const forms = guide.forms.map((f) => f.id);
writeFileSync('mobile/rust/tests/golden.json', JSON.stringify({
  fsrs,
  toKana: typed.flatMap((t) => [[t, false, toKana(t)], [t, true, toKana(t, true)]]),
  words: words.map((w) => [w[2], w[3], canon(w[2]), toRomaji(w[2]), sameReading(w[3], w[2], w[3]), beats(w[2])]),
  same: [['taberu', 'たべる', ''], ['tabero', 'たべる', ''], ['おおきい', 'おおきい', ''], ['ookii', 'おおきい', 'ōkii'], ['oukii', 'おおきい', ''], ['koohii', 'コーヒー', 'kōhī'], [' ', 'あ', 'a'], ['hon', 'ほん', 'hon']].map((x) => [...x, sameReading(...x)]),
  differs: core.rules.flatMap((r) => r.p.map(([a, b]) => [a[0], b[0], differs(a[0], b[0])])),
  verbs: guide.verbs.map((v) => [v.j, v.g, forms.map((f) => [f, ...conjugate(v, f)])]),
}));
