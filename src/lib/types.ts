import type { FormId, Verb } from './verbs.ts';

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
  /** 1 for a word of the extra themes, which no JLPT list holds. */
  x?: number;
  /** The word in a sentence, between asterisks, its meaning and its voice. */
  ex?: [string, string, string];
  key: string;
}
/** A series of vocabulary cards: a theme, or twenty words of a level by frequency. */
export interface WordDeck {
  id: string;
  l: LineId;
  n: number;
  fr: string;
  jp: string;
  c: string;
  ws: Word[];
}
export interface Kana {
  c: string;
  ro: string;
  a: string;
  s: string[][];
  /** A chosen word where the vocabulary has none that suits: word, romaji, meaning, voice. */
  x?: [string, string, string, string];
  key: string;
}
/** Kana, romaji, meaning, voice. */
export type RuleWord = [string, string, string, string];
/** A reading rule of kana: long vowels, the small っ… */
export interface KanaRule {
  id: string;
  c: string;
  t: string;
  s: string;
  /** Introduction. */
  x: string[];
  /** Each way to write it, with words. */
  r: { k: string; x: string; w: RuleWord[] }[];
  /** Words that only this sound tells apart. */
  p: [RuleWord, RuleWord][];
  n: string[];
  /** Question, voice, right spelling, then the wrong ones. */
  q: string[][];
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
  /** 1 when the meaning is only known in English. */
  en?: number;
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
export interface Radical {
  n: number;
  c: string;
  v: string;
  fr: string;
  jp: string;
  /** Shapes in use, the most frequent first: the shape, its name, the voice that says it. */
  s: [shape: string, name: string, voice: string][];
}
/** One shape of a radical, as a card to remember. */
export interface RadicalCard {
  key: string;
  n: number;
  c: string;
  fr: string;
  name: string;
  a: string;
  /** Level of its easiest kanji. */
  l: number;
  /** Kanji that hold it, from N5 to N1, then the one it is drawn from, and its strokes. */
  ks: KanjiInfo[];
  from: string;
  s: string[];
  deck: RadicalDeck;
}
export interface RadicalDeck {
  id: string;
  n: number;
  rs: RadicalCard[];
}
/** Shape, place, strokes ('0-3,7') and, when it has the same Chinese reading as the kanji, that reading. */
export type KanjiPart = [el: string, place: string, strokes: string, sound: string];
/** Number of the radical, the shape it takes, its strokes, then the parts of the kanji. */
export type KanjiBuild = [radical: number, shape: string, strokes: string, parts: KanjiPart[]];
export interface VerbForm {
  id: FormId;
  fr: string;
  jp: string;
  l: number;
  /** When to use it, how each group builds it, a warning, a related grammar point. */
  u: string;
  r: Record<'5' | '1' | '0', string>;
  n?: string;
  g?: string;
  e: { j: string; f: string; a: string }[];
}
export interface Guide {
  rad: Radical[];
  kanji: Record<string, KanjiBuild>;
  forms: VerbForm[];
  verbs: Verb[];
  pairs: [string, string, string, string, string, string][];
  polite: [string, string, string, string][];
  oral: [string, string, string, string, string][];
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
export type Item = Word | Kana | Grammar | KanjiInfo | Expr | RadicalCard;

/** Who speaks, the line, its meaning, its voice. */
export interface SceneLine {
  w: string;
  j: string;
  f: string;
  a: string;
}
/** A scene to live entirely in Japanese. */
export interface ImmersionScene {
  id: string;
  jp: string;
  fr: string;
  c: string;
  l: number;
  /** The learner's part, A or B, and who the two people are. */
  me: string;
  who: Record<string, string>;
  /** The sentence that sets the place. */
  at: Omit<SceneLine, 'w'>;
  t: SceneLine[];
  /** Questions in Japanese; the first answer is the right one. */
  q: { j: string; a: string; o: string[] }[];
  /** Keys of the items worth keeping. */
  k: string[];
}
/** One line of the journal. r: scheduled review, p: practice, s: part finished (n: seconds of immersion), x: exam, f: favourite. */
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
