import { D, isExpr, isGrammar, isKana, isKanji, isRadicalCard } from './data.ts';
import { S } from './store.ts';
import type {
  Expr,
  Grammar,
  GrammarExample,
  Item,
  Kana,
  KanjiInfo,
  Part,
  RadicalCard,
  StationInfo,
  Word,
} from './types.ts';
import { sample, shuffle } from './util.ts';

type Options = { a: string; o: string[] };
/** m says what is asked: meaning, sound, typed or chosen reading, kana, kanji meaning, or a gap to fill. */
export type Question = { t: 'q'; key: string } & (
  | { m: 'type'; w: Word }
  | ({ m: 'fr' | 'listen' | 'read'; w: Word | Expr } & Options)
  | ({ m: 'kana' | 'hear'; k: Kana } & Options)
  | ({ m: 'kfr'; k: KanjiInfo } & Options)
  | ({ m: 'rfr'; r: RadicalCard } & Options)
  | ({ m: 'cloze'; e: GrammarExample } & Options)
);
export type LessonStep =
  | Question
  | { t: 'word'; key: string; w: Word }
  | { t: 'kana'; key: string; k: Kana }
  | { t: 'kanji'; key: string; k: KanjiInfo }
  | { t: 'trace'; key: string; k: KanjiInfo }
  | { t: 'grammar'; key: string; g: Grammar };

const senses = (w: Word) =>
  w.fr
    .replace(/\(.*?\)/g, '')
    .split(/[,;]/)
    .map((s) => s.trim());
/** Wrong answers from the same level, never a near-synonym of the right one. */
function others(w: Word, f: (x: Word) => string) {
  const v = f(w),
    mine = senses(w);
  const pool = D.words.filter(
    (x) => x.l === w.l && x.id !== w.id && f(x) !== v && !x.en && !senses(x).some((s) => mine.includes(s)),
  );
  return [...new Set(shuffle(pool).slice(0, 60).map(f))].slice(0, 3);
}
type WordMode = 'fr' | 'listen' | 'read';
const wordModes = (w: Word): WordMode[] => (w.jp !== w.kana ? ['fr', 'listen', 'read'] : ['fr', 'listen']);
/** One question about a word; the reading is typed unless the reader prefers choices. */
function askWord(w: Word, m: WordMode): Question {
  if (m === 'read' && S.typing) return { t: 'q', key: w.key, m: 'type', w };
  const f = m === 'read' ? (x: Word) => x.kana : (x: Word) => x.fr;
  return { t: 'q', key: w.key, m, w, a: f(w), o: shuffle([f(w), ...others(w, f)]) };
}
function askKana(k: Kana, hear: boolean): Question {
  const pool = sample(
    D.kana.filter((x) => x.ro !== k.ro && x.c.length === k.c.length && x.c < '゠' === k.c < '゠'),
    3,
  );
  const f = hear ? (x: Kana) => x.c : (x: Kana) => x.ro;
  return { t: 'q', key: k.key, m: hear ? 'hear' : 'kana', k, a: f(k), o: shuffle([k, ...pool].map(f)) };
}
function askKanji(k: KanjiInfo): Question {
  const pool = new Set(
    Object.values(D.kanji)
      .filter((x) => x.l === k.l && x.fr !== k.fr)
      .map((x) => x.fr),
  );
  return { t: 'q', key: k.key, m: 'kfr', k, a: k.fr, o: shuffle([k.fr, ...sample([...pool], 3)]) };
}
function askRadical(r: RadicalCard): Question {
  const mine = r.fr.split(', '),
    pool = new Set(D.radicals.map((x) => x.fr).filter((f) => !f.split(', ').some((s) => mine.includes(s))));
  return { t: 'q', key: r.key, m: 'rfr', r, a: r.fr, o: shuffle([r.fr, ...sample([...pool], 3)]) };
}
function askGrammar(g: Grammar, e: GrammarExample): Question {
  const a = e.j.match(/\*(.+?)\*/)![1];
  return { t: 'q', key: g.key, m: 'cloze', e, a, o: shuffle([a, ...e.d]) };
}
/** An expression is asked by meaning, against others of its own level. */
function askExpr(x: Expr, n: number): Question {
  const pool = new Set(
    D.themes
      .filter((t) => t.l === x.l)
      .flatMap((t) => t.p.map((p) => p.fr))
      .filter((f) => f !== x.fr),
  );
  return { t: 'q', key: x.key, m: n % 2 ? 'listen' : 'fr', w: x, a: x.fr, o: shuffle([x.fr, ...sample([...pool], 3)]) };
}
/** One question about any studied item; `n` varies the form. */
export function askAny(x: Item, n: number): Question {
  if (isExpr(x)) return askExpr(x, n);
  if (isKana(x)) return askKana(x, n % 2 === 1);
  if (isKanji(x)) return askKanji(x);
  if (isRadicalCard(x)) return askRadical(x);
  if (isGrammar(x)) return askGrammar(x, sample(x.e, 1)[0]);
  const modes = wordModes(x);
  return askWord(x, modes.at(-1 - (n % modes.length))!);
}

const groups = <T>(xs: T[], n = 5) =>
  Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));
/** Turns a part of a station into an ordered list of steps: discover a few, then practise them. */
export function plan(st: StationInfo, p: Part): LessonStep[] {
  if (p === 'w')
    return groups((st.w ?? []).map((i) => D.words[i])).flatMap((g, n) => [
      ...g.map((w): LessonStep => ({ t: 'word', key: w.key, w })),
      ...shuffle(g.map((w, j) => askWord(w, wordModes(w)[(n * 5 + j) % wordModes(w).length]))),
    ]);
  if (p === 'a')
    return groups((st.c ?? []).map((i) => D.kana[i])).flatMap((g) => [
      ...g.map((k): LessonStep => ({ t: 'kana', key: k.key, k })),
      ...shuffle(g).map((k, j) => askKana(k, j % 2 === 0)),
    ]);
  if (p === 'k') {
    const ks = (st.k ?? []).map((c) => D.kanji[c]);
    return [
      ...ks.flatMap((k): LessonStep[] => [
        { t: 'kanji', key: k.key, k },
        { t: 'trace', key: k.key, k },
      ]),
      ...shuffle(ks).map(askKanji),
    ];
  }
  const g = D.byKey.get('g:' + st.g?.[0]) as Grammar;
  return [{ t: 'grammar', key: g.key, g }, ...g.e.map((e) => askGrammar(g, e))];
}
