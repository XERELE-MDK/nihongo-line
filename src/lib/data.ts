import type {
  Expr,
  Grammar,
  Guide,
  ImmersionScene,
  Item,
  Kana,
  KanaRule,
  KanjiInfo,
  LineId,
  Part,
  RadicalCard,
  RadicalDeck,
  StationInfo,
  Theme,
  Word,
} from './types.ts';

type Core = {
  words: [number, string, string, string, string, number, string, number?, number?][];
  /** Example sentences, by word. */
  ex: Record<string, NonNullable<Word['ex']>>;
  decks: { id: string; jp: string; kana: string; fr: string; c: string; l: number; w: number[] }[];
  kana: [string, string, string, string[][], Kana['x']?][];
  grammar: Omit<Grammar, 'key'>[];
  rules: KanaRule[];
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
  radicals: [] as RadicalCard[],
  rules: [] as KanaRule[],
  /** Themes of words beyond the JLPT lists. */
  decks: [] as Core['decks'],
  scenes: [] as ImmersionScene[],
};
/** Words whose spelling was put right: their cards keep the name they were studied under. */
const FORMER: Record<string, string> = {
  '下がる|さがる': '下る|さがる',
  '落ちる|おちる': '落る|おちる',
  '固い|かたい': '堅|かたい',
};

/** Furigana notation: 漢字[かんじ]. */
export const RUBY = /((?:[一-龯々〆ヶ]|か(?=月\[))+)\[([^\]]+)\]/g;
export const plain = (s: string) => s.replace(RUBY, '$1').replace(/[*]|<\/?u>/g, '');

/** Furigana over each kanji of a word: 食べ物, たべもの gives 食[た]べ物[もの]. */
export function rubyOf({ jp, kana }: { jp: string; kana: string }): string {
  if (jp === kana) return jp;
  const parts = jp.match(/[一-龯々〆ヶ]+|[^一-龯々〆ヶ]+/g) ?? [jp],
    kanji = (p: string) => /^[一-龯々〆ヶ]/.test(p);
  const m = kana.match(new RegExp(`^${parts.map((p) => (kanji(p) ? '(.+?)' : p)).join('')}$`));
  if (!m) return jp;
  let i = 0;
  return parts.map((p) => (kanji(p) ? `${p}[${m[++i]}]` : p)).join('');
}

export async function loadData() {
  const get = async <T>(n: string): Promise<T> => {
    const r = await fetch(`/data/${n}.json`);
    if (!r.ok) throw new Error('Contenu introuvable : ' + n);
    return r.json();
  };
  const [core, kanji, exams, audio, guide, scenes] = await Promise.all([
    get<Core>('core'),
    get<Record<string, KanjiInfo>>('kanji'),
    get<Record<string, Bank>>('exams'),
    get<string[]>('audio'),
    get<Guide>('guide'),
    get<ImmersionScene[]>('immersion'),
  ]);
  D.words = core.words.map(([id, jp, kana, ro, fr, l, a, en, x]) => ({
    id,
    jp,
    kana,
    ro,
    fr,
    l,
    a,
    en,
    x,
    ex: core.ex[id],
    key: 'w:' + (FORMER[`${jp}|${kana}`] ?? `${jp}|${kana}`),
  }));
  D.kana = core.kana.map(([c, ro, a, s, x]) => ({ c, ro, a, s, x, key: 'a:' + c }));
  D.rules = core.rules;
  D.decks = core.decks;
  D.grammar = core.grammar.map((g) => ({ ...g, key: 'g:' + g.id }));
  D.kanji = kanji;
  D.exams = exams;
  D.audio = new Set(audio);
  D.guide = guide;
  D.scenes = scenes;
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
  D.radicals = radicalCards();
  for (const r of D.radicals) D.byKey.set(r.key, r);
}
/** The shapes most kanji share, in decks of twelve. Rarer ones are easier learnt with their own kanji. */
const RADICALS = 120,
  DECK = 12;
function radicalCards(): RadicalCard[] {
  const by = new Map<string, KanjiInfo[]>();
  for (const l of KANJI_ORDER)
    for (const c of D.lines[l].flatMap((s) => s.k ?? [])) {
      const [n, shape] = D.guide.kanji[c];
      if (shape) by.set(`${n}:${shape}`, [...(by.get(`${n}:${shape}`) ?? []), D.kanji[c]]);
    }
  const own = new Map(D.guide.rad.map((r) => [r.n, r]));
  const all = [...by]
    .map(([id, ks]) => ({ n: +id.split(':')[0], c: id.split(':')[1], id, ks }))
    .sort((a, b) => b.ks.length - a.ks.length || a.n - b.n)
    .slice(0, RADICALS);
  const decks = Array.from({ length: Math.ceil(all.length / DECK) }, (_, n): RadicalDeck => ({
    id: String(n + 1),
    n,
    rs: [],
  }));
  return all.map(({ n, c, id, ks }, i) => {
    const r = own.get(n)!,
      [, name, a] = r.s.find(([x]) => x === c)!,
      deck = decks[Math.floor(i / DECK)];
    // Drawn from the kanji made of the radical alone when there is one: 口 is small and low in 右.
    const count = (k: KanjiInfo) => strokesOf(D.guide.kanji[k.c][2]).length;
    const from = ks.find((k) => count(k) === k.s.length) ?? ks[0];
    const s = strokesOf(D.guide.kanji[from.c][2]).map((j) => from.s[j]);
    const card = { key: 'r:' + id, n, c, fr: r.fr, name, a, l: ks[0].l, ks, from: from.c, s, deck };
    deck.rs.push(card);
    return card;
  });
}
/** '0-2,7' as a list of stroke indexes. */
export const strokesOf = (s: string) =>
  s
    ? s.split(',').flatMap((x) => {
        const [a, b = a] = x.split('-').map(Number);
        return Array.from({ length: b - a + 1 }, (_, i) => a + i);
      })
    : [];

const KANJI_ORDER: LineId[] = ['N5', 'N4', 'N3', 'N2', 'N1'];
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
export const isRadicalCard = (x: Item): x is RadicalCard => x.key[0] === 'r';
export const isGrammar = (x: Item): x is Grammar => x.key[0] === 'g';
/** What a list shows for an item, whatever its kind, and what it means. */
export const face = (x: Item) => (isGrammar(x) ? x.t : isKana(x) || isKanji(x) || isRadicalCard(x) ? x.c : x.jp);
export const gloss = (x: Item) => (isGrammar(x) ? x.p : isKana(x) ? x.ro : x.fr);
/** Line a studied item belongs to. */
export const lineOf = (x: Item): LineId => (isKana(x) ? 'K' : (`N${x.l}` as LineId));
