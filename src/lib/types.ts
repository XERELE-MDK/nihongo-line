export type LineId = 'K' | 'N5' | 'N4' | 'N3' | 'N2' | 'N1';
/** Parts of a station: kana, words, kanji, grammar. */
export type Part = 'a' | 'w' | 'k' | 'g';
export type Step = 1 | 2 | 3;

export interface Word {
  id: number;
  jp: string;
  kana: string;
  ro: string;
  fr: string;
  l: number;
  a: string;
  en?: number;
  key: string;
}
export interface Kana {
  c: string;
  ro: string;
  a: string;
  s: string[][];
  key: string;
}
export interface GrammarExample {
  j: string;
  f: string;
  a: string;
  d: string[];
}
export interface Grammar {
  id: string;
  l: number;
  t: string;
  p: string;
  x: string;
  e: GrammarExample[];
  key: string;
}
export interface KanjiInfo {
  c: string;
  l: number;
  fr: string;
  s: string[];
  on: string[];
  kun: string[];
  w: number[];
  key: string;
}
/** j: Japanese with furigana, pol: politeness, sit: when to say it, n: note, rep: usual reply and its meaning. */
export interface Expr {
  key: string;
  j: string;
  jp: string;
  kana: string;
  ro: string;
  fr: string;
  l: number;
  a: string;
  pol: 'F' | 'P' | 'T' | 'N';
  sit: string;
  n?: string;
  rep?: [string, string];
  th: Theme;
  i: number;
}
export interface Theme {
  id: string;
  fr: string;
  jp: string;
  c: string;
  l: number;
  n: number;
  p: Expr[];
}
/** A dozen kanji of one level, in the order of the stations. */
export interface KanjiDeck {
  id: string;
  l: LineId;
  n: number;
  from: number;
  ks: KanjiInfo[];
}
export interface StationInfo {
  id: string;
  line: LineId;
  i: number;
  fr: string;
  jp: string;
  kana: string;
  ro: string;
  c?: number[];
  w?: number[];
  k?: string[];
  g?: string[];
}
/** Anything that can be reviewed. The first letter of its key tells which kind it is. */
export type Item = Word | Kana | Grammar | KanjiInfo | Expr;

/** One line of the journal. r: scheduled review, p: practice, s: part finished, x: exam, f: favourite. */
export interface JournalEvent {
  id: string;
  t: number;
  k: 'r' | 'p' | 's' | 'x' | 'f';
  c?: string;
  g?: number;
  p?: number;
  s?: string;
  on?: number;
  l?: LineId;
  m?: string;
  ok?: number;
  n?: number;
  pass?: number;
  by?: Record<string, [number, number]>;
  u?: number;
}
export interface Memory {
  s: number;
  d: number;
  t: number;
  iv: number;
  n: number;
  lapses: number;
}
