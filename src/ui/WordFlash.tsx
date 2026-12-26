import { D, plain, rubyOf } from '../lib/data.ts';
import { firstMeaning, tint } from '../lib/series.ts';
import { S } from '../lib/store.ts';
import type { LineId, Step, Word } from '../lib/types.ts';
import { Ask, FlashCard, Romaji, type FaceProps } from './Flash.tsx';
import { Badge, J, Kippu, Say, Voices } from './parts.tsx';

const SIZES: [number, string][] = [
  [4, 'text-[72px] max-[350px]:text-[60px]'],
  [6, 'text-[52px] max-[350px]:text-[42px]'],
  [8, 'text-[40px] max-[350px]:text-[33px]'],
  [99, 'text-[30px] max-[350px]:text-[25px]'],
];
const Big = ({ w, all }: { w: Word; all?: boolean }) => (
  <div
    className={`max-w-full font-jp font-bold text-balance [word-break:keep-all] ${all ? 'leading-[1.35]' : 'leading-[1.5]'} ${SIZES[Math.min(SIZES.findIndex(([n]) => w.jp.length < n) + (all ? 1 : 0), 3)][1]}`}
  >
    <J t={rubyOf(w)} mode={all ? 'all' : undefined} />
  </div>
);
/** The word at work in a sentence, with its voice. */
export function Example({ w, className = '' }: { w: Word; className?: string }) {
  if (!w.ex) return null;
  const [j, fr, a] = w.ex;
  return (
    <div className={`flex items-center gap-3 text-left ${className}`}>
      <Say a={a} t={plain(j).replace(/ /g, '')} label="Écouter la phrase" />
      <p className="min-w-0 flex-1 leading-snug">
        <span className="block text-[21px] leading-[1.7] [overflow-wrap:anywhere] [word-break:keep-all]">
          <J t={j} />
        </span>
        <span className="block text-base text-muted">{fr}</span>
      </p>
    </div>
  );
}
/** What each kanji of the word means on its own. */
export function Inside({ w }: { w: Word }) {
  const ks = [...new Set(w.jp)].filter((c) => D.kanji[c]);
  if (!ks.length) return null;
  return (
    <ul className="flex flex-wrap justify-center gap-x-4 gap-y-1 self-stretch border-t-2 border-dashed border-rule pt-3 text-base leading-tight">
      {ks.map((c) => (
        <li key={c} className="flex items-center gap-1.5">
          <b className="font-jp text-2xl leading-none" lang="ja">
            {c}
          </b>
          {firstMeaning(D.kanji[c].fr)}
        </li>
      ))}
    </ul>
  );
}

/** A word as a flashcard: read, heard, then said from its French meaning. */
export function WordFlash({
  w,
  step,
  d,
  ...card
}: { w: Word; step: Step; d?: { n: number; c: string; fr: string } } & FaceProps) {
  const line = `N${w.l}` as LineId;
  const front = {
    1: (
      <>
        <Big w={w} />
        {S.romaji && <Romaji>{w.ro}</Romaji>}
      </>
    ),
    2: (
      <>
        <Voices a={w.a} t={w.kana} />
        <Ask>Quel mot entendez-vous ?</Ask>
      </>
    ),
    3: (
      <>
        <Kippu s={84} />
        <p className="text-[27px] leading-tight font-bold text-balance">{w.fr}</p>
        {w.ex && (
          <div className="flex flex-col gap-1 self-stretch border-t-2 border-dashed border-rule pt-3">
            <div className="text-xl leading-[1.8] [overflow-wrap:anywhere] [word-break:keep-all]">
              <J t={w.ex[0]} blank />
            </div>
            <p className="text-base leading-snug text-muted">{w.ex[1]}</p>
          </div>
        )}
        <Ask>Comment dit-on ?</Ask>
      </>
    ),
  }[step];
  return (
    <FlashCard
      {...card}
      style={tint(d ?? { n: 0 })}
      seal={d?.c ?? '語'}
      corner={d?.fr ?? 'Vocabulaire'}
      backCorner={<Badge line={line} />}
      front={front}
      back={
        <>
          <Big w={w} all />
          {S.furi === 'none' && w.jp !== w.kana && (
            <p className="font-jp text-2xl leading-tight font-bold" lang="ja">
              {w.kana}
            </p>
          )}
          {S.romaji && <Romaji>{w.ro}</Romaji>}
          <p className="text-[25px] leading-tight font-bold text-balance">{w.fr}</p>
          {!!w.en && <p className="text-[15px] text-muted">En anglais : ce mot manque au dictionnaire français.</p>}
          <Voices a={w.a} t={w.kana} />
          <Example w={w} className="self-stretch border-t-2 border-dashed border-rule pt-3" />
          <Inside w={w} />
        </>
      }
    />
  );
}
