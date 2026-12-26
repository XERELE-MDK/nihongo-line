import type { CSSProperties } from 'react';
import { D } from './data.ts';
import { cards, done, S } from './store.ts';
import { hasAudio } from './audio.ts';
import type {
  Expr,
  Kana,
  KanjiDeck,
  KanjiInfo,
  LineId,
  RadicalDeck,
  StationInfo,
  Step,
  Theme,
  Word,
  WordDeck,
} from './types.ts';

/** The three passes over a theme. Each one asks for the same expressions in a harder way. */
export const STEPS: Record<Step, { seal: string; name: string; how: string; ask: string }> = {
  1: { seal: '読', name: 'Lire', how: 'Du japonais vers le sens', ask: 'Quel est le sens ?' },
  2: { seal: '聞', name: 'Écouter', how: 'La voix seule, sans texte', ask: 'Écoutez, puis retrouvez le sens' },
  3: { seal: '話', name: 'Dire', how: 'La situation, à vous de parler', ask: 'À vous de parler' },
};
export const ALL_STEPS: Step[] = [1, 2, 3];
export const POLITENESS: Record<Expr['pol'], string> = { F: 'Familier', P: 'Poli', T: 'Très poli', N: 'Partout' };

const TINT = ['#C25A00', '#4F7F22', '#C03A78', '#3558A8', '#8457B0'];
/** Each theme or deck has its own curtain colour, passed down as --k. */
export const tint = (t: { n: number }) => ({ '--k': TINT[t.n % TINT.length] }) as CSSProperties;

export const doneKey = (t: Theme, s: Step) => `E-${t.id}/${s}`;
export const isDone = (t: Theme, s: Step) => done.has(doneKey(t, s));
export const stepsDone = (t: Theme) => ALL_STEPS.filter((s) => isDone(t, s)).length;
export const known = (t: Theme) => t.p.filter((x) => cards.has(x.key)).length;
export const themeById = (id: string) => D.themes.find((t) => t.id === id);

/** The next series: a theme already begun first, then themes of the reader's level, then the easier ones. */
export function nextSeries(): { t: Theme; step: Step } | undefined {
  const level = +S.level[1] || 5;
  const rank = (t: Theme) => (t.l <= level ? 0 : 10) + (5 - t.l);
  const [t] = D.themes
    .filter((x) => stepsDone(x) < 3)
    .sort((a, b) => +(stepsDone(b) > 0) - +(stepsDone(a) > 0) || rank(a) - rank(b) || a.n - b.n);
  return t && { t, step: ALL_STEPS.find((s) => !isDone(t, s))! };
}

// ---------- kanji
export const KANJI_STEPS: typeof STEPS = {
  1: { seal: '意', name: 'Comprendre', how: 'Du kanji vers le sens', ask: 'Que veut dire ce kanji ?' },
  2: { seal: '読', name: 'Lire', how: 'Le kanji dans un mot, sans furigana', ask: 'Retrouvez la lecture' },
  3: { seal: '書', name: 'Écrire', how: 'Du sens vers le tracé', ask: 'Écrivez-le de mémoire' },
};
export const KANJI_LINES: LineId[] = ['N5', 'N4', 'N3', 'N2', 'N1'];
const DECK = 12;
const decks = new Map<LineId, KanjiDeck[]>(),
  home = new Map<string, KanjiDeck>();
export function decksOf(l: LineId): KanjiDeck[] {
  let list = decks.get(l);
  if (!list) {
    const ks = D.lines[l].flatMap((s) => s.k ?? []).map((c) => D.kanji[c]);
    list = Array.from({ length: Math.ceil(ks.length / DECK) }, (_, n) => ({
      id: `${l}-${n + 1}`,
      l,
      n,
      from: n * DECK + 1,
      ks: ks.slice(n * DECK, (n + 1) * DECK),
    }));
    decks.set(l, list);
    for (const d of list) for (const k of d.ks) home.set(k.c, d);
  }
  return list;
}
export const deckById = (id: string) => {
  const l = id.split('-')[0] as LineId;
  return KANJI_LINES.includes(l) ? decksOf(l).find((d) => d.id === id) : undefined;
};
export const deckOf = (k: KanjiInfo) => {
  decksOf(`N${k.l}` as LineId);
  return home.get(k.c);
};
export const deckName = (d: KanjiDeck) => `Kanji ${d.from} à ${d.from + d.ks.length - 1}`;
export const deckKey = (d: KanjiDeck, s: Step) => `C-${d.id}/${s}`;
export const deckDone = (d: KanjiDeck, s: Step) => done.has(deckKey(d, s));
export const kanjiKnown = (ks: KanjiInfo[]) => ks.filter((k) => cards.has(k.key)).length;
/** The level kanji cards open on: a kana beginner starts with N5. */
export const kanjiLevel = (): LineId => (S.level === 'K' ? 'N5' : S.level);
/** The next deck of a level: one already begun first. */
export function nextDeck(l = kanjiLevel()): { d: KanjiDeck; step: Step } | undefined {
  const left = decksOf(l).filter((d) => !ALL_STEPS.every((s) => deckDone(d, s))),
    d = left.find((x) => ALL_STEPS.some((s) => deckDone(x, s))) ?? left[0];
  return d && { d, step: ALL_STEPS.find((s) => !deckDone(d, s))! };
}

// ---------- vocabulary
export const WORD_STEPS: typeof STEPS = {
  1: { seal: '読', name: 'Lire', how: 'Du japonais vers le sens', ask: 'Que veut dire ce mot ?' },
  2: { seal: '聞', name: 'Écouter', how: 'La voix seule, sans texte', ask: 'Écoutez, puis retrouvez le sens' },
  3: { seal: '話', name: 'Dire', how: 'Du français vers le japonais', ask: 'Dites-le en japonais' },
};
/** N5 and N4 words are grouped by subject. From N3 on, the lists only follow frequency: their series are numbered. */
export const THEMED: LineId[] = ['N5', 'N4'];
const wordLists = new Map<LineId, WordDeck[]>();
export function wordDecks(l: LineId): WordDeck[] {
  let list = wordLists.get(l);
  if (!list) {
    let from = 1;
    list = D.lines[l]
      .filter((s) => s.w?.length)
      .map((s, n) => {
        const ws = s.w!.map((i) => D.words[i]),
          fr = THEMED.includes(l) ? s.fr : `Mots ${from} à ${from + ws.length - 1}`;
        from += ws.length;
        return { id: s.id, l, n, fr, jp: s.jp, c: [...s.jp].find((c) => D.kanji[c]) ?? s.jp[0], ws };
      });
    const extra = D.decks.filter((d) => `N${d.l}` === l);
    list.push(...extra.map((d, i) => ({ ...d, l, n: list!.length + i, ws: d.w.map((j) => D.words[j]) }) as WordDeck));
    wordLists.set(l, list);
  }
  return list;
}
export const isExtra = (d: WordDeck) => D.decks.some((x) => x.id === d.id);
export const wordDeck = (id: string) => KANJI_LINES.flatMap(wordDecks).find((d) => d.id === id);
export const wordsKey = (d: WordDeck, s: Step) => `W-${d.id}/${s}`;
export const wordsDone = (d: WordDeck, s: Step) => done.has(wordsKey(d, s));
export const wordsKnown = (ws: Word[]) => ws.filter((w) => cards.has(w.key)).length;
/** The next series of words of a level: one already begun first. */
export function nextWords(l = kanjiLevel()): { d: WordDeck; step: Step } | undefined {
  const left = wordDecks(l).filter((d) => !ALL_STEPS.every((s) => wordsDone(d, s))),
    d = left.find((x) => ALL_STEPS.some((s) => wordsDone(x, s))) ?? left[0];
  return d && { d, step: ALL_STEPS.find((s) => !wordsDone(d, s))! };
}

// ---------- radicals
export const RADICAL_STEPS: typeof STEPS = {
  1: { seal: '意', name: 'Comprendre', how: 'Du radical vers le sens', ask: 'Que veut dire ce radical ?' },
  2: { seal: '探', name: 'Repérer', how: 'Le radical caché dans un kanji', ask: 'Trouvez son radical' },
  3: { seal: '書', name: 'Écrire', how: 'Du sens vers le tracé', ask: 'Écrivez-le de mémoire' },
};
export const radicalDecks = () => [...new Set(D.radicals.map((r) => r.deck))];
export const radicalDeck = (id: string) => radicalDecks().find((d) => d.id === id);
export const radicalsKey = (d: RadicalDeck, s: Step) => `R-${d.id}/${s}`;
export const radicalsDone = (d: RadicalDeck, s: Step) => done.has(radicalsKey(d, s));
/** The next series of radicals, in order of frequency. */
export function nextRadicals(): { d: RadicalDeck; step: Step } | undefined {
  const d = radicalDecks().find((x) => !ALL_STEPS.every((s) => radicalsDone(x, s)));
  return d && { d, step: ALL_STEPS.find((s) => !radicalsDone(d, s))! };
}

// ---------- kana
export const KANA_STEPS: typeof STEPS = {
  1: { seal: '読', name: 'Lire', how: 'Du signe vers le son', ask: 'Comment se lit ce kana ?' },
  2: { seal: '聞', name: 'Écouter', how: 'La voix seule, sans le signe', ask: 'Écoutez, puis retrouvez le signe' },
  3: { seal: '書', name: 'Écrire', how: 'Du son vers le tracé', ask: 'Écrivez-le de mémoire' },
};
export type Script = 'hiragana' | 'katakana';
/** A series is a station of the kana line. */
export const scriptOf = (d: StationInfo): Script => (d.jp === 'カタカナ' ? 'katakana' : 'hiragana');
export const kanaDecks = (s: Script) => D.lines.K.filter((d) => scriptOf(d) === s);
export const kanaDeck = (id: string) => D.lines.K.find((d) => d.id === id);
export const kanaIn = (d: StationInfo): Kana[] => (d.c ?? []).map((i) => D.kana[i]);
export const kanaKey = (d: StationInfo, s: Step) => `A-${d.id}/${s}`;
export const kanaDone = (d: StationInfo, s: Step) => done.has(kanaKey(d, s));
/** The next series of a syllabary, one already begun first. */
export function nextKana(script: Script): { d: StationInfo; step: Step } | undefined {
  const left = kanaDecks(script).filter((d) => !ALL_STEPS.every((s) => kanaDone(d, s))),
    d = left.find((x) => ALL_STEPS.some((s) => kanaDone(x, s))) ?? left[0];
  return d && { d, step: ALL_STEPS.find((s) => !kanaDone(d, s))! };
}
/** The same sound in the other syllabary. Foreign sounds only exist in katakana. */
export const twin = (k: Kana): Kana | undefined => {
  const move = k.c >= '゠' ? -96 : 96;
  return D.byKey.get('a:' + [...k.c].map((c) => String.fromCharCode(c.charCodeAt(0) + move)).join('')) as
    Kana | undefined;
};
const SMALL = /[ゃゅょぁぃぅぇぉャュョァィゥェォ]/;
/** « (mon) épouse, femme » gives « épouse ». */
export const firstMeaning = (fr: string) =>
  fr
    .replace(/\([^)]*\)/g, '')
    .split(/[,;]/)[0]
    .trim();
/** The easiest word written with this kana, where it keeps its own sound. */
export function wordWith(k: Kana): { jp: string; ro: string; fr: string; a: string } | undefined {
  if (k.x) return { jp: k.x[0], ro: k.x[1], fr: k.x[2], a: k.x[3] };
  const [w] = D.words
    .filter((w) => {
      const at = w.kana.indexOf(k.c);
      return at >= 0 && !SMALL.test(w.kana[at + k.c.length] ?? '') && !w.en && hasAudio(w.a);
    })
    .sort((a, b) => b.l - a.l || a.kana.length - b.kana.length);
  return w && { jp: w.kana, ro: w.ro, fr: firstMeaning(w.fr), a: w.a };
}
