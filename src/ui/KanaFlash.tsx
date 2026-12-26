import { useMemo } from 'react';
import { kanaDecks, scriptOf, tint, twin, wordWith } from '../lib/series.ts';
import type { Kana, StationInfo, Step } from '../lib/types.ts';
import { Ask, FlashCard, type FaceProps } from './Flash.tsx';
import { Pad, Say, Strokes, Voices } from './parts.tsx';

const Sound = ({ k, big }: { k: Kana; big?: boolean }) => (
  <p className={`font-hd leading-none font-extrabold ${big ? 'text-[84px]' : 'text-[44px]'}`}>{k.ro}</p>
);
const Glyph = ({ c, big }: { c: string; big?: boolean }) => (
  <b
    className={`font-jp leading-[1.15] font-bold ${big ? (c.length > 1 ? 'text-[112px] max-[350px]:text-[92px]' : 'text-[156px] max-[350px]:text-[128px]') : 'text-[84px]'}`}
    lang="ja"
  >
    {c}
  </b>
);
const Twin = ({ k }: { k: Kana }) => {
  const t = twin(k);
  return t ? (
    <p className="text-lg text-muted">
      En {k.c >= '゠' ? 'hiragana' : 'katakana'}{' '}
      <b className="font-jp text-2xl text-ink" lang="ja">
        {t.c}
      </b>
    </p>
  ) : null;
};
/** The kana at work in a word, in colour. */
function Example({ k }: { k: Kana }) {
  const w = useMemo(() => wordWith(k), [k]);
  if (!w) return null;
  const at = w.jp.indexOf(k.c);
  return (
    <div className="flex items-center gap-3 self-stretch border-t-2 border-dashed border-rule pt-3 text-left">
      <Say a={w.a} t={w.jp} />
      <p className="min-w-0 leading-snug">
        <b className="font-jp text-2xl" lang="ja">
          {w.jp.slice(0, at)}
          <span className="text-[var(--k)] dark:text-gold">{k.c}</span>
          {w.jp.slice(at + k.c.length)}
        </b>
        <span className="block text-base">
          {w.ro}, {w.fr}
        </span>
      </p>
    </div>
  );
}

/** A kana as a flashcard: its sound, then the sign behind a sound, then writing it. */
export function KanaFlash({ k, d, step, ...card }: { k: Kana; d: StationInfo; step: Step } & FaceProps) {
  const front = {
    1: <Glyph c={k.c} big />,
    2: (
      <>
        <Voices a={k.a} t={k.c} />
        <Ask>Quel {scriptOf(d)} entendez-vous ?</Ask>
      </>
    ),
    3: (
      <>
        <Sound k={k} />
        <Ask>En {scriptOf(d)}</Ask>
        <Pad />
      </>
    ),
  }[step];
  const back =
    step === 3 ? (
      <>
        <div
          className={`grid gap-2 self-stretch ${k.s.length > 1 ? 'grid-cols-2 [&_.row]:flex-col [&_.row]:gap-0 [&_.link]:px-0 [&_.link]:whitespace-nowrap [&_.link>svg]:hidden' : ''} [&>.strokes>svg]:w-[min(100%,200px,30dvh)]`}
          onClick={(e) => e.stopPropagation()}
        >
          {card.open && k.s.map((paths, i) => <Strokes key={i} paths={paths} />)}
        </div>
        <Sound k={k} />
        <Twin k={k} />
      </>
    ) : (
      <>
        {step === 1 ? <Sound k={k} big /> : <Glyph c={k.c} big />}
        {step === 2 && <Sound k={k} />}
        <Twin k={k} />
        <Voices a={k.a} t={k.c} />
        <Example k={k} />
      </>
    );
  return (
    <FlashCard
      {...card}
      style={tint(kanaTint(d))}
      seal={scriptOf(d) === 'katakana' ? 'カ' : 'か'}
      corner={scriptOf(d) === 'katakana' ? 'Katakana' : 'Hiragana'}
      backCorner={d.fr}
      foot={step === 3 ? '' : undefined}
      front={front}
      back={back}
    />
  );
}
export const kanaTint = (d: StationInfo) => ({ n: kanaDecks(scriptOf(d)).indexOf(d) });
