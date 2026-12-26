// Romaji typed on an ordinary keyboard, turned into kana and compared leniently with a reading.
const T: Record<string, string> = {};
const row = (c: string, k: string) =>
  [...'aiueo'].forEach((v, i) => {
    if (k[i] !== '　') T[c + v] = k[i];
  });
Object.entries({
  '': 'あいうえお',
  k: 'かきくけこ',
  g: 'がぎぐげご',
  s: 'さしすせそ',
  z: 'ざじずぜぞ',
  t: 'たちつてと',
  d: 'だぢづでど',
  n: 'なにぬねの',
  h: 'はひふへほ',
  b: 'ばびぶべぼ',
  p: 'ぱぴぷぺぽ',
  m: 'まみむめも',
  y: 'や　ゆ　よ',
  r: 'らりるれろ',
  w: 'わ　　　を',
  x: 'ぁぃぅぇぉ',
}).forEach(([c, k]) => row(c, k));
const small: Record<string, string> = { a: 'ゃ', u: 'ゅ', o: 'ょ', e: 'ぇ' };
for (const [c, k] of Object.entries({
  ky: 'き',
  gy: 'ぎ',
  sy: 'し',
  sh: 'し',
  zy: 'じ',
  jy: 'じ',
  j: 'じ',
  ty: 'ち',
  ch: 'ち',
  cy: 'ち',
  dy: 'ぢ',
  ny: 'に',
  hy: 'ひ',
  by: 'び',
  py: 'ぴ',
  my: 'み',
  ry: 'り',
}))
  for (const v in small) T[c + v] = k + small[v];
for (const [v, s] of Object.entries({ a: 'ぁ', i: 'ぃ', e: 'ぇ', o: 'ぉ' })) {
  T['f' + v] = 'ふ' + s;
  T['v' + v] = 'ゔ' + s;
}
Object.assign(T, {
  shi: 'し',
  ji: 'じ',
  chi: 'ち',
  tsu: 'つ',
  fu: 'ふ',
  vu: 'ゔ',
  wi: 'うぃ',
  we: 'うぇ',
  xtsu: 'っ',
  xtu: 'っ',
  ltsu: 'っ',
  ltu: 'っ',
  xya: 'ゃ',
  xyu: 'ゅ',
  xyo: 'ょ',
  '-': 'ー',
});

const spread = (s: string) =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[āâ]/g, 'aa')
    .replace(/[īî]/g, 'ii')
    .replace(/[ūû]/g, 'uu')
    .replace(/[ēê]/g, 'ee')
    .replace(/[ōô]/g, 'ou');
/** Unfinished syllables stay in Latin letters. `ime`: "nn" always means ん, as on a Japanese keyboard. */
export function toKana(text: string, ime = false) {
  const s = spread(text).replace(/[’‘`]/g, "'");
  let o = '';
  for (let i = 0; i < s.length;) {
    const c = s[i],
      n = s[i + 1];
    if (c === 'n') {
      if (n === "'") {
        o += 'ん';
        i += 2;
        continue;
      }
      if (n === 'n') {
        const after = s[i + 2];
        if (ime || !after || !/[aiueoy]/.test(after)) {
          o += 'ん';
          i += 2;
          continue;
        }
        o += 'ん';
        i++;
        continue;
      }
      if (n && !/[aiueoy]/.test(n)) {
        o += 'ん';
        i++;
        continue;
      }
    } else if (/[a-z]/.test(c) && !/[aiueo]/.test(c) && (n === c || (c === 't' && n === 'c'))) {
      o += 'っ';
      i++;
      continue;
    }
    let k = 0;
    for (const len of [4, 3, 2, 1])
      if (T[s.slice(i, i + len)] && i + len <= s.length) {
        k = len;
        break;
      }
    if (k) {
      o += T[s.slice(i, i + k)];
      i += k;
    } else {
      if (!/[\s']/.test(c)) o += c;
      i++;
    }
  }
  return o;
}
const VOW: Record<string, string> = {
  a: 'あかがさざただなはばぱまやらわぁゃ',
  i: 'いきぎしじちぢにひびぴみりぃ',
  u: 'うくぐすずつづぬふぶぷむゆるぅゅゔ',
  e: 'えけげせぜてでねへべぺめれぇ',
  o: 'おこごそぞとどのほぼぽもよろをぉょ',
};
const LONG: Record<string, string> = { a: 'あ', i: 'い', u: 'う', e: 'え', o: 'う' };
const LEVEL: Record<string, string> = { ぢ: 'じ', づ: 'ず', を: 'お' };
/** Same sound, same spelling: katakana, ー, おお/おう, ぢ/づ and を are levelled. */
export function canon(kana: string) {
  let o = '';
  for (const c of kana
    .normalize('NFKC')
    .replace(/[ァ-ヴ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 96))
    .replace(/[\s〜~～・]/g, '')) {
    const v = Object.keys(VOW).find((v) => o !== '' && VOW[v].includes(o.at(-1)!));
    if (c === 'ー' && v) o += LONG[v];
    else if (c === 'お' && v === 'o') o += 'う';
    else o += LEVEL[c] ?? c;
  }
  return o;
}
/** Reading of a finished answer: a last lone n is ん. */
export const answerKana = (text: string, ime = false) => toKana(text, ime).replace(/n$/, 'ん');
const letters = (s: string) => spread(s).replace(/[^a-z]/g, '');
export function sameReading(typed: string, kana: string, ro = '') {
  if (!typed.trim()) return false;
  const want = canon(kana);
  return (
    canon(answerKana(typed)) === want ||
    canon(answerKana(typed, true)) === want ||
    (!!ro && letters(typed) !== '' && letters(typed) === letters(ro))
  );
}

const LATIN: Record<string, string> = {};
for (const [ro, k] of Object.entries(T)) if (!/^(x|si|ti|tu|hu|zi|di|du|sy|ty|cy|zy|jy|dy)/.test(ro)) LATIN[k] ??= ro;
Object.assign(LATIN, { ん: 'n', を: 'o', づ: 'zu', ぢ: 'ji' });
/** Hiragana as romaji, long vowels with a macron: いこう gives ikō. */
export function toRomaji(kana: string) {
  let out = '';
  for (let i = 0; i < kana.length; i++) {
    if (kana[i] === 'っ') {
      const next = LATIN[kana.slice(i + 1, i + 3)] ?? LATIN[kana[i + 1]] ?? '';
      out += next.startsWith('ch') ? 't' : (next[0] ?? '');
    } else if (LATIN[kana.slice(i, i + 2)] && kana.length > i + 1) out += LATIN[kana.slice(i, ++i + 1)];
    else out += LATIN[kana[i]] ?? kana[i];
  }
  return out.replace(/ou|oo/g, 'ō').replace(/uu/g, 'ū');
}
/** A word cut into beats: a small ゃ joins the sign before it; っ, ん and ー each last one. */
export const beats = (kana: string) => kana.match(/.[ゃゅょぁぃぅぇぉャュョァィゥェォ]?/gu) ?? [];
/** The beats of two close words that tell them apart, once their common start and end are set aside. */
export function differs(a: string, b: string): [number[], number[]] {
  const x = beats(a),
    y = beats(b);
  let i = 0,
    j = 0;
  while (i < Math.min(x.length, y.length) && x[i] === y[i]) i++;
  while (j < Math.min(x.length, y.length) - i && x.at(-1 - j) === y.at(-1 - j)) j++;
  const range = (n: number) => Array.from({ length: Math.max(0, n - i - j) }, (_, k) => i + k);
  return [range(x.length), range(y.length)];
}
