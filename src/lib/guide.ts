import { D, LV, RUBY, strokesOf } from './data.ts';
import { toRomaji } from './kana.ts';
import { done } from './store.ts';
import type { KanjiInfo, KanjiPart, LineId, Radical, RadicalCard, VerbForm } from './types.ts';
import { conjugate, type FormId, type Group, type Verb } from './verbs.ts';

// ---------- kanji
const first = (s: string) => s.split(', ')[0];
const byNumber = new Map<number, Radical>(),
  byShape = new Map<string, Radical>(),
  members = new Map<number, KanjiInfo[]>();
function index() {
  if (byNumber.size) return;
  for (const r of D.guide.rad) {
    byNumber.set(r.n, r);
    for (const x of r.c + r.v) if (!byShape.has(x)) byShape.set(x, r);
  }
  // From N5 to N1, in the order of the lessons.
  for (const l of ['N5', 'N4', 'N3', 'N2', 'N1'] as LineId[])
    for (const c of D.lines[l].flatMap((s) => s.k ?? [])) {
      const n = D.guide.kanji[c][0];
      members.set(n, [...(members.get(n) ?? []), D.kanji[c]]);
    }
}
export const radical = (n: number) => (index(), byNumber.get(n));
export const withRadical = (n: number) => (index(), members.get(n) ?? []);
/** Radicals, the most shared first. */
export const radicals = () => (
  index(),
  [...D.guide.rad].sort((a, b) => withRadical(b.n).length - withRadical(a.n).length || a.n - b.n)
);
/** Shapes a radical takes, each with the simplest kanji that shows it. The most frequent shape comes first. */
export function shapes(n: number) {
  const m = new Map<string, { c: string; n: number; name: string }>();
  for (const k of withRadical(n)) {
    const s = D.guide.kanji[k.c][1];
    if (!s) continue;
    const x = m.get(s);
    if (x) x.n++;
    else m.set(s, { c: k.c, n: 1, name: byNumber.get(n)!.s.find(([y]) => y === s)?.[1] ?? '' });
  }
  return [...m.values()].sort((a, b) => b.n - a.n);
}
export { strokesOf };
export const isRadical = (c: string, p: KanjiPart) => !!p[2] && p[2] === D.guide.kanji[c][2];
/** What a part means, when it has a meaning of its own. 阝 is a hill on the left and a town on the right. */
export function partMeaning(c: string, p: KanjiPart) {
  index();
  const [el, place] = p;
  if (isRadical(c, p)) return first(byNumber.get(D.guide.kanji[c][0])!.fr);
  if ('阝⻏⻖'.includes(el) && el) return first(byNumber.get(place === 'left' ? 170 : 163)!.fr);
  const k = D.kanji[el];
  return first((k && !k.en ? k.fr : byShape.get(el)?.fr) ?? '');
}
export const PLACE: Record<string, string> = {
  left: 'à gauche',
  right: 'à droite',
  top: 'en haut',
  bottom: 'en bas',
  kamae: 'autour',
  tare: 'en haut et à gauche',
  nyo: 'à gauche et en bas',
  in: 'à l’intérieur',
};
/** Where the radical sits in a kanji, when it is one of its parts. */
export const placeOf = (c: string) => D.guide.kanji[c][3].find((p) => isRadical(c, p))?.[1];
/** Drawn like another radical: 月 is the moon or flesh, 阝 a hill or a town. Only a kanji tells them apart. */
export const lookalike = (x: RadicalCard) => {
  const drawn = (s: string) => s.replace(/[⻏⻖]/, '阝');
  return D.radicals.some((y) => y.n !== x.n && drawn(y.c) === drawn(x.c));
};
/** Kanji that share a part and its reading. */
export const soundFamily = (el: string, sound: string) =>
  Object.values(D.kanji)
    .filter((k) => D.guide.kanji[k.c][3].some((p) => p[0] === el && p[3] === sound))
    .sort((a, b) => b.l - a.l);

// ---------- verbs
export const GROUP: Record<Group, { name: string; jp: string }> = {
  5: { name: 'Groupe 1, godan', jp: '五段' },
  1: { name: 'Groupe 2, ichidan', jp: '一段' },
  0: { name: 'Irrégulier', jp: '不規則' },
};
export const written = (v: Verb) => v.j.replace(RUBY, '$1');
export const verbByName = (jp: string) => D.guide.verbs.find((v) => written(v) === jp);
export const formById = (id: string) => D.guide.forms.find((f) => f.id === id);
export const hasForm = (v: Verb, f: FormId) => !v.no?.includes(f);
export interface Conjugated {
  stem: string;
  end: string;
  kana: string;
  ro: string;
  a: string;
}
export function form(v: Verb, f: FormId): Conjugated {
  const [stem, end] = conjugate(v, f),
    kana = [stem, end].map((s) => s.replace(RUBY, '$2'));
  // A final う stays a sound of its own in the dictionary form: 思う is omou, but 行こう is ikō.
  const ro = f === 'dic' && /[うウ]$/.test(kana[1]) ? toRomaji(kana[0]) + 'u' : toRomaji(kana[0]) + toRomaji(kana[1]);
  return { stem, end, kana: kana.join(''), ro, a: v.a[D.guide.forms.findIndex((x) => x.id === f)] };
}
/** Verbs that behave alike: one per final kana for godan, then ichidan, then する and 来る. */
export const kindOf = (v: Verb) =>
  v.g === 5 ? v.j.at(-1)! : v.g === 1 ? 'ichidan' : v.j === '来[く]る' ? '来' : 'する';
export const drillKey = (id: string) => 'V-' + id;
export const drilled = (id: string) => done.has(drillKey(id));
export const nextForm = (): VerbForm | undefined => D.guide.forms.find((f) => !drilled(f.id));
/** The lesson that teaches a grammar point. */
export const lessonOf = (g: string) => {
  for (const line of (Object.keys(LV) as LineId[]).map((l) => D.lines[l]))
    for (const s of line) if (s.g?.includes(g)) return `#/lecon/${s.id}/g`;
};
