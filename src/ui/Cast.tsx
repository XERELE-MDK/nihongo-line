import type { CSSProperties, ReactNode } from 'react';
import { D } from '../lib/data.ts';
import { tint } from '../lib/series.ts';
import type { ImmersionScene } from '../lib/types.ts';
import { J } from './Japanese.tsx';

type Actor = 'shiba' | 'cat' | 'bear' | 'rabbit';
/** Fur, its darker parts, the face. */
const FUR: Record<Actor, [string, string, string]> = {
  shiba: ['#EC9548', '#DB7F35', '#FFF4E1'],
  cat: ['#8E93A8', '#757A91', '#F3F1F4'],
  bear: ['#9A6A45', '#7F5434', '#F1DDBF'],
  rabbit: ['#F4EDE6', '#E2D6CB', '#FFFFFF'],
};
const indexOf = (s: ImmersionScene) => D.scenes.indexOf(s);
export const sceneTint = (s: ImmersionScene): CSSProperties => tint({ n: indexOf(s) });
const partnerOf = (s: ImmersionScene): Actor => (['cat', 'bear', 'rabbit'] as const)[indexOf(s) % 3];
const OUTSIDE = ['eki', 'hajimete', 'shumatsu', 'sasou', 'tonari', 'hotel'];

const EARS: Record<Actor, ReactNode> = {
  shiba: (
    <>
      <path d="M21 58 24 19Q25 14 30 17L50 32zM99 58 96 19Q95 14 90 17L70 32z" fill={FUR.shiba[1]} />
      <path d="M28 44 30 26l12 10zM92 44 90 26 78 36z" fill="#FFE3C2" />
    </>
  ),
  cat: (
    <>
      <path d="M20 60 18 24Q18 18 24 21L52 34zM100 60 102 24Q102 18 96 21L68 34z" fill={FUR.cat[1]} />
      <path d="M26 46 25 31l14 8zM94 46 95 31 81 39z" fill="#FFB9B0" />
    </>
  ),
  bear: (
    <>
      <path d="M14 34a14 14 0 1 0 28 0 14 14 0 1 0-28 0zM78 34a14 14 0 1 0 28 0 14 14 0 1 0-28 0z" fill={FUR.bear[1]} />
      <path d="M21 35a7 7 0 1 0 14 0 7 7 0 1 0-14 0zM85 35a7 7 0 1 0 14 0 7 7 0 1 0-14 0z" fill="#E7BE93" />
    </>
  ),
  rabbit: (
    <>
      <path d="M33 18a9 27 0 1 0 18 0 9 27 0 1 0-18 0zM69 18a9 27 0 1 0 18 0 9 27 0 1 0-18 0z" fill={FUR.rabbit[1]} />
      <path
        d="M37.500 19a4.500 20 0 1 0 9 0 4.500 20 0 1 0-9 0zM73.500 19a4.500 20 0 1 0 9 0 4.500 20 0 1 0-9 0z"
        fill="#FFC2BC"
      />
    </>
  ),
};
/** One of the two people. The mouth and the head move while the voice speaks. */
const Head = ({ who, coat, talk, s }: { who: Actor; coat: string; talk: boolean; s: number }) => {
  const [fur, , face] = FUR[who];
  return (
    <svg className={talk ? 'talks' : ''} width={s} height={s} viewBox="0 0 120 120" overflow="visible" aria-hidden>
      <path d="M22 122C22 101 40 93 60 93s38 8 38 29z" fill={coat} />
      <path d="M48 94l12 14 12-14z" fill="#fff" />
      <g className="cast-head">
        {EARS[who]}
        <ellipse cx="60" cy="63" rx="42" ry="34" fill={fur} />
        {who === 'shiba' ? (
          <path d="M60 64C52 57 27 62 21 73c5 17 21 25 39 25s34-8 39-25c-6-11-31-16-39-9z" fill={face} />
        ) : (
          <ellipse cx="60" cy="80" rx="21" ry="15" fill={face} />
        )}
        {[43, 77].map((x) => (
          <g key={x}>
            <ellipse cx={x} cy="64" rx="4.300" ry="5.200" fill="#33243A" />
            <circle cx={x + 1.5} cy="62" r="1.500" fill="#fff" />
          </g>
        ))}
        <ellipse cx="30" cy="77" rx="6" ry="4" fill="#FF9E8A" opacity=".65" />
        <ellipse cx="90" cy="77" rx="6" ry="4" fill="#FF9E8A" opacity=".65" />
        <g fill="none" stroke="#33243A" strokeLinecap="round">
          {who === 'cat' && <path d="M20 72l12 2M19 80l13-1M100 72l-12 2M101 80l-13-1" strokeWidth="2" />}
          {talk ? (
            <ellipse className="cast-mouth" cx="60" cy="86" rx="7.500" ry="6" fill="#D63E26" strokeWidth="3.200" />
          ) : (
            <path d="M50 82q5 5 10 0 5 5 10 0" strokeWidth="3.200" />
          )}
        </g>
        <path d="M54 73q6-3 12 0-1 6-6 6t-6-6z" fill="#33243A" />
      </g>
    </svg>
  );
};
/** Mount Fuji keeps its shape; the hills stretch to the width of the stage. */
const Land = () => (
  <>
    <i className="absolute top-[14%] right-[20%] h-[24%] aspect-square rounded-full bg-[var(--sun)]" />
    <svg className="absolute inset-0 size-full" viewBox="0 0 120 74" preserveAspectRatio="xMidYMax meet" aria-hidden>
      <path className="fuji" d="M0 68q32-14 45-38 3-5 7-5h6q4 0 7 5 13 24 45 38z" />
      <path fill="#fff" d="M38 40q4-6 7-10 3-5 7-5h6q4 0 7 5 3 4 7 10l-6-2-4 4-5-5-4 5-5-4-4 4z" />
    </svg>
    <svg className="absolute inset-0 size-full" viewBox="0 0 160 74" preserveAspectRatio="none" aria-hidden>
      <path className="hill2" d="M0 58q30-12 70-3t90-4v23H0z" />
      <path className="hill1" d="M0 66q50-8 90-2t70-2v12H0z" />
    </svg>
  </>
);

/**
 * The scene on stage. `speaker` is A or B while that person talks, _ while the voice sets the place.
 * The learner is always the shiba, on the right.
 */
export function Theatre({
  s,
  speaker,
  h = 230,
  names = true,
}: {
  s: ImmersionScene;
  speaker?: string | null;
  h?: number;
  names?: boolean;
}) {
  const out = OUTSIDE.includes(s.id),
    sky = 'bg-linear-to-b from-[var(--sky1)] to-[var(--sky2)]';
  return (
    <span className="relative block w-full flex-none overflow-hidden rounded-[20px] bg-goldbg" style={{ height: h }}>
      {out ? (
        <span className={`absolute inset-x-0 top-0 bottom-[14%] ${sky}`}>
          <Land />
        </span>
      ) : (
        <span
          className={`absolute top-1/2 left-1/2 block h-[56%] aspect-square -translate-1/2 overflow-hidden rounded-full border-[7px] border-[var(--k)] ${sky}`}
        >
          <Land />
          <i className="absolute inset-y-0 left-1/2 w-[3px] -translate-x-1/2 bg-[var(--k)]" />
          <i className="absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 bg-[var(--k)]" />
        </span>
      )}
      <i
        className="absolute inset-x-0 bottom-0 h-[16%]"
        style={{ background: out ? 'var(--hill1)' : 'color-mix(in srgb, var(--goldbg), var(--k) 32%)' }}
      />
      <span className="absolute inset-x-0 top-0 flex justify-center gap-[3px]" lang="ja" aria-hidden>
        {['', s.c, ''].map((c, i) => (
          <b
            key={i}
            className="grid h-11 w-[52px] place-items-center rounded-b-lg bg-[var(--k)] font-jp text-[26px] leading-none font-bold text-white"
          >
            {c}
          </b>
        ))}
      </span>
      <span className="absolute inset-0 mx-auto flex max-w-[520px] items-end">
        {[s.me === 'A' ? 'B' : 'A', s.me].map((who) => {
          const on = speaker === who,
            quiet = !!speaker && speaker !== '_' && !on;
          return (
            <span
              key={who}
              className={`flex flex-1 flex-col items-center transition-opacity duration-150 ${quiet ? 'opacity-60' : ''}`}
            >
              <Head
                who={who === s.me ? 'shiba' : partnerOf(s)}
                coat={who === s.me ? 'var(--cta)' : 'var(--k)'}
                talk={on}
                s={h * 0.5}
              />
              {names && (
                <span
                  className={`relative mb-2 rounded-xl px-2.5 pb-0.5 text-[15px] leading-tight font-bold ${on ? 'bg-ink text-surface' : 'bg-surface text-ink'}`}
                >
                  <J t={s.who[who]} mode="all" />
                </span>
              )}
            </span>
          );
        })}
      </span>
    </span>
  );
}
