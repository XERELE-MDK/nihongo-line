import { hasAudio } from '../lib/audio.ts';
import { D } from '../lib/data.ts';
import { deckOf, tint } from '../lib/series.ts';
import { S } from '../lib/store.ts';
import type { KanjiInfo, Step, Word } from '../lib/types.ts';
import { PartsLine } from './Build.tsx';
import { Ask, FlashCard, Romaji, type FaceProps } from './Flash.tsx';
import { Badge, Pad, Say, Strokes, Voices } from './parts.tsx';

/**
 * The word a kanji is read in. Rare kanji have none. A recorded word comes first, and one where the kanji keeps
 * a reading of its own: 今 is better learnt from いま than from 今日, read きょう as a whole.
 */
export const wordFor = (k: KanjiInfo): Word | undefined => {
  const own = [...k.on, ...k.kun].map((r) => r.replace(/-/g, '').split('.')[0]);
  const score = (w: Word) => +hasAudio(w.a) * 2 + +own.some((r) => w.kana.includes(r));
  return k.w.map((i) => D.words[i]).reduce<Word | undefined>((a, b) => (a && score(a) >= score(b) ? a : b), undefined);
};

/** A dictionary word with its reading above the kanji only: お母さん gets かあ, not おかあさん. */
function WordRuby({ w }: { w: Word }) {
  const { jp, kana } = w;
  if (jp === kana || S.furi === 'none') return <>{jp}</>;
  let a = 0,
    z = 0;
  while (a < jp.length && a < kana.length - 1 && jp[a] === kana[a]) a++;
  while (z < jp.length - a - 1 && z < kana.length - a - 1 && jp.at(-1 - z) === kana.at(-1 - z)) z++;
  return (
    <>
      {jp.slice(0, a)}
      <ruby>
        {jp.slice(a, jp.length - z)}
        <rt>{kana.slice(a, kana.length - z)}</rt>
      </ruby>
      {jp.slice(jp.length - z)}
    </>
  );
}
const size = (n: number, small?: boolean) =>
  small
    ? n < 6
      ? 'text-[40px]'
      : 'text-[30px]'
    : n < 4
      ? 'text-[62px] max-[350px]:text-[52px]'
      : n < 6
        ? 'text-[46px] max-[350px]:text-[38px]'
        : 'text-[32px]';
/** The word with the studied kanji in colour, or replaced by an empty box. */
const Within = ({ w, c, hole }: { w: Word; c: string; hole?: boolean }) => (
  <p className={`font-jp leading-[1.3] font-bold ${size(w.jp.length, hole)}`} lang="ja">
    {[...w.jp].map((x, i) =>
      x !== c ? (
        x
      ) : hole ? (
        <span
          key={i}
          className="mx-1 inline-block size-[.9em] rounded-lg border-3 border-dashed border-[var(--k)] align-[-.12em]"
          role="img"
          aria-label="kanji à retrouver"
        />
      ) : (
        <span key={i} className="text-[var(--k)] dark:text-gold">
          {x}
        </span>
      ),
    )}
  </p>
);
const Meaning = ({ children }: { children: string }) => (
  <p className="text-[25px] leading-tight font-bold text-balance">{children}</p>
);
const Readings = ({ k }: { k: KanjiInfo }) => (
  <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-3.5 gap-y-1 self-stretch border-t-2 border-dashed border-rule pt-3 text-left [&_dd]:font-jp [&_dd]:text-lg [&_dd]:leading-snug [&_dd]:font-medium [&_dt]:text-[15px] [&_dt]:font-bold [&_dt]:text-muted">
    {k.on.length > 0 && (
      <>
        <dt>Chinoise</dt>
        <dd lang="ja">{k.on.join('、')}</dd>
      </>
    )}
    {k.kun.length > 0 && (
      <>
        <dt>Japonaise</dt>
        <dd lang="ja">{k.kun.join('、')}</dd>
      </>
    )}
  </dl>
);
const Examples = ({ k, skip }: { k: KanjiInfo; skip?: Word }) => {
  const ws = k.w
    .map((i) => D.words[i])
    .filter((w) => w !== skip)
    .slice(0, 3);
  return (
    ws.length > 0 && (
      <ul className="flex flex-col gap-2 self-stretch text-left">
        {ws.map((w) => (
          <li key={w.id} className="flex items-center gap-3">
            <Say a={w.a} t={w.kana} />
            <div className="min-w-0 leading-snug">
              <b className="font-jp text-xl" lang="ja">
                <WordRuby w={w} />
              </b>
              {S.romaji && <span className="ml-2 text-[15px] text-muted">{w.ro}</span>}
              <p className="text-[15px]">{w.fr}</p>
            </div>
          </li>
        ))}
      </ul>
    )
  );
};
const Glyph = ({ c, big }: { c: string; big?: boolean }) => (
  <b
    className={`font-jp leading-[1.15] font-bold ${big ? 'text-[156px] max-[350px]:text-[128px]' : 'text-[84px]'}`}
    lang="ja"
  >
    {c}
  </b>
);

/** A kanji as a flashcard: its meaning, then its reading in a word, then writing it from memory. */
export function KanjiFlash({ x: k, step, ...card }: { x: KanjiInfo; step: Step } & FaceProps) {
  const w = wordFor(k),
    d = deckOf(k);
  const front = {
    1: <Glyph c={k.c} big />,
    2: (
      <>
        {w ? <Within w={w} c={k.c} /> : <Glyph c={k.c} big />}
        <Ask>{w ? 'Comment se lit ce mot ?' : 'Quelles sont ses lectures ?'}</Ask>
      </>
    ),
    3: (
      <>
        <Meaning>{k.fr}</Meaning>
        {w && (
          <>
            {w.jp.length > 1 && <Within w={w} c={k.c} hole />}
            <p className="text-lg leading-snug">
              <span className="font-jp font-bold" lang="ja">
                {w.kana}
              </span>
              , {w.fr}
            </p>
          </>
        )}
        <Pad />
      </>
    ),
  }[step];
  const back = {
    1: (
      <>
        <Glyph c={k.c} />
        <Meaning>{k.fr}</Meaning>
        <PartsLine c={k.c} />
        <Readings k={k} />
        <Examples k={k} />
      </>
    ),
    2: (
      <>
        {w ? (
          <>
            <Within w={w} c={k.c} />
            <p className="font-jp text-[27px] leading-tight font-bold" lang="ja">
              {w.kana}
            </p>
            {S.romaji && <Romaji>{w.ro}</Romaji>}
            <p className="text-xl leading-tight font-bold text-balance">{w.fr}</p>
            <Voices a={w.a} t={w.kana} />
          </>
        ) : (
          <>
            <Glyph c={k.c} />
            <Meaning>{k.fr}</Meaning>
          </>
        )}
        <Readings k={k} />
        <Examples k={k} skip={w} />
      </>
    ),
    3: (
      <>
        {/* Mounted when the card turns, so the strokes are drawn in front of the reader. */}
        <div className="self-stretch [&>.strokes>svg]:w-[min(100%,200px,30dvh)]" onClick={(e) => e.stopPropagation()}>
          {card.open && <Strokes paths={k.s} />}
        </div>
        <Meaning>{k.fr}</Meaning>
        <Readings k={k} />
      </>
    ),
  }[step];
  return (
    <FlashCard
      {...card}
      style={tint(d ?? { n: 0 })}
      seal="漢"
      corner={`Kanji N${k.l}`}
      backCorner={<Badge line={`N${k.l}` as 'N5'} />}
      foot={step === 3 ? '' : undefined}
      front={front}
      back={back}
    />
  );
}
