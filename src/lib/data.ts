import type { Expr, Grammar, Guide, Item, Kana, KanjiInfo, LineId, Part, StationInfo, Theme, Word } from './types.ts';

type Core = {
  words: [number, string, string, string, string, number, string, number?][];
  kana: [string, string, string, string[][]][];
  grammar: Omit<Grammar, 'key'>[];
  lines: Record<LineId, Omit<StationInfo, 'id' | 'line' | 'i'>[]>;
  themes: (Omit<Theme, 'n' | 'p'> & {
    p: (Pick<Expr, 'j' | 'a' | 'pol' | 'sit' | 'n' | 'rep'> & { r: string; f: string })[];
  })[];
};
/** Question banks differ by exercise type; the exam screen knows the shape of each one. */
type Bank = Record<string, never[]>;

export const D = {
  words: [] as Word[],
  kana: [] as Kana[],
  grammar: [] as Grammar[],
  themes: [] as Theme[],
  lines: {} as Record<LineId, StationInfo[]>,
  kanji: {} as Record<string, KanjiInfo>,
  exams: {} as Record<string, Bank>,
  audio: new Set<string>(),
  byKey: new Map<string, Item>(),
  guide: {} as Guide,
};

/** Furigana notation: 漢字[かんじ]. */
export const RUBY = /((?:[一-龯々〆ヶ]|か(?=月\[))+)\[([^\]]+)\]/g;
export const plain = (s: string) => s.replace(RUBY, '$1').replace(/[*]|<\/?u>/g, '');

export async function loadData() {
  const get = async <T>(n: string): Promise<T> => {
    const r = await fetch(`/data/${n}.json`);
    if (!r.ok) throw new Error('Contenu introuvable : ' + n);
    return r.json();
  };
  const [core, kanji, exams, audio, guide] = await Promise.all([
    get<Core>('core'),
    get<Record<string, KanjiInfo>>('kanji'),
    get<Record<string, Bank>>('exams'),
    get<string[]>('audio'),
    get<Guide>('guide'),
  ]);
  D.words = core.words.map(([id, jp, kana, ro, fr, l, a, en]) => ({
    id,
    jp,
    kana,
    ro,
    fr,
    l,
    a,
    en,
    key: `w:${jp}|${kana}`,
  }));
  D.kana = core.kana.map(([c, ro, a, s]) => ({ c, ro, a, s, key: 'a:' + c }));
  D.grammar = core.grammar.map((g) => ({ ...g, key: 'g:' + g.id }));
  D.kanji = kanji;
  D.exams = exams;
  D.audio = new Set(audio);
  D.guide = guide;
  for (const [k, st] of Object.entries(core.lines) as [LineId, Core['lines'][LineId]][])
    D.lines[k] = st.map((s, i) => ({ ...s, id: `${k}-${i + 1}`, line: k, i }));
  D.themes = core.themes.map((t, n) => {
    const th: Theme = { ...t, n, p: [] };
    th.p = t.p.map(({ r, f, ...p }, i) => ({
      ...p,
      key: 'e:' + plain(p.j),
      jp: plain(p.j),
      kana: p.j.replace(RUBY, '$2'),
      ro: r,
      fr: f,
      l: t.l,
      th,
      i,
    }));
    return th;
  });
  for (const x of [...D.words, ...D.kana, ...D.grammar, ...D.themes.flatMap((t) => t.p)]) D.byKey.set(x.key, x);
  for (const [c, k] of Object.entries(kanji)) {
    k.c = c;
    k.key = 'k:' + c;
    // KANJIDIC lists radical numbers among the meanings: « deux, radical deux (no. 2) ».
    k.fr =
      k.fr
        .split(', ')
        .filter((m) => !/\bradical\b.*\(no\.? ?\d+\)$/i.test(m))
        .join(', ') || k.fr;
    D.byKey.set(k.key, k);
  }
}

export const LINES: LineId[] = ['K', 'N5', 'N4', 'N3', 'N2', 'N1'];
export const LV: Record<LineId, number> = { K: 9, N5: 5, N4: 4, N3: 3, N2: 2, N1: 1 };
export const LINE_NAME: Record<LineId, string> = { K: 'Kana', N5: 'N5', N4: 'N4', N3: 'N3', N2: 'N2', N1: 'N1' };
export const PART: Record<Part, string> = { a: 'Kana', w: 'Vocabulaire', k: 'Kanji', g: 'Grammaire' };
export const parts = (s: StationInfo): Part[] =>
  [s.c?.length && 'a', s.w?.length && 'w', s.k?.length && 'k', s.g?.length && 'g'].filter(Boolean) as Part[];

export const isExpr = (x: Item): x is Expr => x.key[0] === 'e';
export const isWord = (x: Item): x is Word => x.key[0] === 'w';
export const isKana = (x: Item): x is Kana => x.key[0] === 'a';
export const isKanji = (x: Item): x is KanjiInfo => x.key[0] === 'k';
export const isGrammar = (x: Item): x is Grammar => x.key[0] === 'g';
/** What a list shows for an item, whatever its kind, and what it means. */
export const face = (x: Item) => (isGrammar(x) ? x.t : isKana(x) || isKanji(x) ? x.c : x.jp);
export const gloss = (x: Item) => (isGrammar(x) ? x.p : isKana(x) ? x.ro : x.fr);
/** Line a studied item belongs to. */
export const lineOf = (x: Item): LineId => (isKana(x) ? 'K' : (`N${x.l}` as LineId));
