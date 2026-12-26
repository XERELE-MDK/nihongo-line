import { useState } from 'react';
import { toRomaji } from '../lib/kana.ts';
import { D } from '../lib/data.ts';
import { lookalike, PLACE, placeOf, radical, strokesOf } from '../lib/guide.ts';
import { tint } from '../lib/series.ts';
import { S } from '../lib/store.ts';
import type { KanjiInfo, RadicalCard, Step } from '../lib/types.ts';
import { Painted, Piece } from './Build.tsx';
import { Ask, FlashCard, Romaji, type FaceProps } from './Flash.tsx';
import { Pad, Strokes, Voices } from './parts.tsx';

const mean = (k: KanjiInfo) => k.fr.split(', ')[0];
/** The radical alone, cut out of a kanji that holds it. */
export const Shape = ({ x, s, className = 'stroke-cta' }: { x: RadicalCard; s: number; className?: string }) => (
  <Piece c={x.from} strokes={D.guide.kanji[x.from][2]} s={s} className={className} />
);
const Name = ({ x }: { x: RadicalCard }) => (
  <div className="flex flex-col items-center gap-1">
    <p className="font-jp text-2xl leading-tight font-bold" lang="ja">
      {x.name}
    </p>
    {S.romaji && <Romaji>{x.name.split('、').map(toRomaji).join(', ')}</Romaji>}
  </div>
);
const Meaning = ({ x }: { x: RadicalCard }) => (
  <p className="text-[25px] leading-tight font-bold text-balance">{x.fr}</p>
);
/** Kanji that hold the radical, with it in colour. */
const Examples = ({ ks }: { ks: KanjiInfo[] }) => (
  <ul className="grid grid-cols-4 gap-1.5 self-stretch border-t-2 border-dashed border-rule pt-3">
    {ks.slice(0, 4).map((k) => (
      <li key={k.c} className="flex min-w-0 flex-col items-center gap-0.5">
        <Painted c={k.c} only="radical" className="size-12" />
        <small className="w-full truncate text-[13px] leading-tight text-muted">{mean(k)}</small>
      </li>
    ))}
  </ul>
);
/** 氵 and 水 are one radical: the other shapes, each with its name. */
function Others({ x }: { x: RadicalCard }) {
  const rest = radical(x.n)!.s.filter(([s]) => s !== x.c);
  if (!rest.length) return null;
  return (
    <p className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-base leading-tight">
      Aussi
      {rest.map(([s, name]) => {
        const from = Object.keys(D.guide.kanji).find((c) => D.guide.kanji[c][0] === x.n && D.guide.kanji[c][1] === s)!;
        return (
          <span key={s} className="flex items-center gap-1.5">
            <Piece c={from} strokes={D.guide.kanji[from][2]} s={28} className="stroke-cta" />
            <span lang="ja">{name}</span>
          </span>
        );
      })}
    </p>
  );
}

/** A radical as a flashcard: its meaning, then finding it inside a kanji, then writing it. */
export function RadicalFlash({ x, step, ...card }: { x: RadicalCard; step: Step } & FaceProps) {
  // Another kanji at each visit, among the easiest: what is learnt is the radical, not the picture.
  const [k] = useState(() => {
    const ks = x.ks.filter((k) => !whole(k.c)).slice(0, 6);
    return ks[Math.floor(Math.random() * ks.length)] ?? x.ks[0];
  });
  const place = placeOf(k.c);
  const front = {
    1: (
      <>
        <Shape x={x} s={150} className="stroke-ink" />
        {lookalike(x) && (
          <p className="text-lg text-muted">
            comme dans{' '}
            <span className="font-jp font-bold text-ink" lang="ja">
              {x.ks
                .filter((k) => !whole(k.c))
                .slice(0, 3)
                .map((k) => k.c)
                .join(' ')}
            </span>
          </p>
        )}
      </>
    ),
    2: (
      <>
        <Painted c={k.c} only="none" className="size-[168px] max-[350px]:size-[132px]" />
        <Ask>Où est le radical ? Que veut-il dire ?</Ask>
      </>
    ),
    3: (
      <>
        <Meaning x={x} />
        <Name x={x} />
        <Pad />
      </>
    ),
  }[step];
  const back = {
    1: (
      <>
        <Shape x={x} s={84} />
        <Meaning x={x} />
        <Name x={x} />
        <Voices a={x.a} t={x.name} />
        <Others x={x} />
        <Examples ks={x.ks.filter((k) => !whole(k.c))} />
      </>
    ),
    2: (
      <>
        <Painted c={k.c} only="radical" className="size-[116px]" />
        <p className="-mt-2 text-base text-muted">{mean(k)}</p>
        <Meaning x={x} />
        <Name x={x} />
        {place && <p className="text-base">Ici, {PLACE[place]}.</p>}
        <Voices a={x.a} t={x.name} />
      </>
    ),
    3: (
      <>
        <div className="self-stretch [&>.strokes>svg]:w-[min(100%,200px,30dvh)]" onClick={(e) => e.stopPropagation()}>
          {card.open && <Strokes paths={x.s} />}
        </div>
        <Meaning x={x} />
        <Name x={x} />
      </>
    ),
  }[step];
  return (
    <FlashCard
      {...card}
      style={tint(x.deck)}
      seal="部"
      corner="Radical"
      backCorner={`${x.ks.length} kanji`}
      foot={step === 3 ? '' : undefined}
      front={front}
      back={back}
    />
  );
}
/** The radical is the whole kanji, as in 水. */
const whole = (c: string) => strokesOf(D.guide.kanji[c][2]).length === D.kanji[c].s.length;
