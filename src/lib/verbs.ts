/** 5: godan, the last kana moves along its row. 1: ichidan, る drops. 0: する, 来る and what is built on them. */
export type Group = 5 | 1 | 0;
export type FormId =
  | 'masu'
  | 'te'
  | 'nai'
  | 'ta'
  | 'masen'
  | 'mashita'
  | 'teiru'
  | 'tai'
  | 'masendeshita'
  | 'nakatta'
  | 'dic'
  | 'pot'
  | 'vol'
  | 'tara'
  | 'ba'
  | 'pass'
  | 'caus'
  | 'cpas'
  | 'imp'
  | 'proh';

/** c: a common phrase and its meaning. a: a voice for each form, in the order of the forms. no: forms nobody uses. */
export interface Verb {
  j: string;
  g: Group;
  fr: string;
  c: string;
  cf: string;
  ca: string;
  n?: string;
  no?: FormId[];
  a: string[];
}

/** Last kana of a godan verb, moved to the vowels a, i, u, e and o. */
export const ROWS: Record<string, string> = {
  う: 'わいうえお',
  く: 'かきくけこ',
  ぐ: 'がぎぐげご',
  す: 'さしすせそ',
  つ: 'たちつてと',
  ぬ: 'なにぬねの',
  ぶ: 'ばびぶべぼ',
  む: 'まみむめも',
  る: 'らりるれろ',
};
/** The same kana in the て form. */
export const TE: Record<string, string> = {
  う: 'って',
  つ: 'って',
  る: 'って',
  む: 'んで',
  ぶ: 'んで',
  ぬ: 'んで',
  く: 'いて',
  ぐ: 'いで',
  す: 'して',
};
const toTa = (te: string) => te.slice(0, -1) + (te.endsWith('で') ? 'だ' : 'た');

/** How a form is built: the base it hangs on, then what is added. */
const ON_MASU: Partial<Record<FormId, string>> = {
  masu: 'ます',
  masen: 'ません',
  mashita: 'ました',
  masendeshita: 'ませんでした',
  tai: 'たい',
};
interface Bases {
  /** Base of ます, of ない, and the て form. */
  i: string;
  a: string;
  te: string;
  rest: Record<'dic' | 'pot' | 'vol' | 'ba' | 'pass' | 'caus' | 'cpas' | 'imp', string>;
}
const ICHIDAN: Bases = {
  i: '',
  a: '',
  te: 'て',
  rest: {
    dic: 'る',
    pot: 'られる',
    vol: 'よう',
    ba: 'れば',
    pass: 'られる',
    caus: 'させる',
    cpas: 'させられる',
    imp: 'ろ',
  },
};
const SURU: Bases = {
  i: 'し',
  a: 'し',
  te: 'して',
  rest: {
    dic: 'する',
    pot: 'できる',
    vol: 'しよう',
    ba: 'すれば',
    pass: 'される',
    caus: 'させる',
    cpas: 'させられる',
    imp: 'しろ',
  },
};
/** 来る keeps its kanji but not its reading. */
const KURU: Bases = {
  i: '来[き]',
  a: '来[こ]',
  te: '来[き]て',
  rest: {
    dic: '来[く]る',
    pot: '来[こ]られる',
    vol: '来[こ]よう',
    ba: '来[く]れば',
    pass: '来[こ]られる',
    caus: '来[こ]させる',
    cpas: '来[こ]させられる',
    imp: '来[こ]い',
  },
};
function godan(last: string, stem: string): Bases {
  const [a, i, u, e, o] = ROWS[last];
  return {
    i,
    a,
    te: /行\[い\]$/.test(stem) ? 'って' : TE[last],
    rest: {
      dic: u,
      pot: e + 'る',
      vol: o + 'う',
      ba: e + 'ば',
      pass: a + 'れる',
      caus: a + 'せる',
      cpas: a + (last === 'す' ? 'せられる' : 'される'),
      imp: e,
    },
  };
}

/** A form cut in two: what never changes, and what carries the conjugation. Furigana notation is kept. */
export function conjugate({ j, g }: { j: string; g: Group }, f: FormId): [string, string] {
  const kuru = j === '来[く]る',
    stem = kuru ? '' : j.slice(0, g ? -1 : -2),
    b = kuru ? KURU : g === 0 ? SURU : g === 1 ? ICHIDAN : godan(j.at(-1)!, stem);
  if (j === 'ある' && (f === 'nai' || f === 'nakatta')) return ['', f === 'nai' ? 'ない' : 'なかった'];
  if (j === 'くれる' && f === 'imp') return ['くれ', ''];
  const end =
    f in ON_MASU
      ? b.i + ON_MASU[f]
      : f === 'nai'
        ? b.a + 'ない'
        : f === 'nakatta'
          ? b.a + 'なかった'
          : f === 'te'
            ? b.te
            : f === 'teiru'
              ? b.te + 'いる'
              : f === 'ta'
                ? toTa(b.te)
                : f === 'tara'
                  ? toTa(b.te) + 'ら'
                  : f === 'proh'
                    ? b.rest.dic + 'な'
                    : b.rest[f as keyof Bases['rest']];
  return [stem, end];
}
