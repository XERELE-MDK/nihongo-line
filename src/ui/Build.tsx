import { useLayoutEffect, useRef, useState } from 'react';
import { D } from '../lib/data.ts';
import { isRadical, partMeaning, PLACE, radical, strokesOf } from '../lib/guide.ts';
import type { KanjiInfo } from '../lib/types.ts';
import { go } from '../lib/util.ts';
import { Icon } from './Icon.tsx';

const LINE = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

/** A kanji drawn with its own strokes: radical in vermilion, the part that gives the reading in blue; `none` hides both. */
export function Painted({ c, className = '', only }: { c: string; className?: string; only?: 'radical' | 'none' }) {
  const [, , rad, parts] = D.guide.kanji[c],
    red = new Set(only === 'none' ? [] : strokesOf(rad)),
    blue = new Set(only ? [] : parts.filter((p) => p[3]).flatMap((p) => strokesOf(p[2])));
  return (
    <svg viewBox="4 4 101 101" className={className} role="img" aria-label={c}>
      {D.kanji[c].s.map((d, i) => (
        <path
          key={i}
          d={d}
          {...LINE}
          strokeWidth={6}
          className={red.has(i) ? 'stroke-cta' : blue.has(i) ? 'stroke-sound' : 'stroke-ink'}
        />
      ))}
    </svg>
  );
}
/** One part alone, cut out of a kanji that holds it. Fonts lack many of these shapes: 氵, 亻, 扌. */
export function Piece({
  c,
  strokes,
  className = 'stroke-ink',
  s = 40,
}: {
  c: string;
  strokes: string;
  className?: string;
  s?: number;
}) {
  const g = useRef<SVGGElement>(null),
    [box, setBox] = useState('0 0 109 109');
  useLayoutEffect(() => {
    const b = g.current!.getBBox(),
      side = Math.max(b.width, b.height, 34) + 9;
    setBox(`${b.x + (b.width - side) / 2} ${b.y + (b.height - side) / 2} ${side} ${side}`);
  }, [c, strokes]);
  // The line keeps the same thickness on screen whatever the zoom.
  const width = +box.split(' ')[2] * 0.078;
  return (
    <svg viewBox={box} width={s} height={s} className="flex-none" aria-hidden>
      <g ref={g} className={className}>
        {strokesOf(strokes).map((i) => (
          <path key={i} d={D.kanji[c].s[i]} {...LINE} strokeWidth={width} />
        ))}
      </g>
    </svg>
  );
}

/** « personne + arbre »: the parts of a kanji on one line, for the back of a card. */
export function PartsLine({ c }: { c: string }) {
  const parts = D.guide.kanji[c][3].map((p) => ({ p, fr: partMeaning(c, p) }));
  if (!parts.length || !parts.every((x) => x.fr)) return null;
  return (
    <p className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-base leading-tight">
      {parts.map(({ p, fr }, i) => (
        <span key={i} className="flex items-center gap-1.5">
          {i > 0 && <span className="text-muted">+</span>}
          <Piece
            c={c}
            strokes={p[2]}
            s={26}
            className={isRadical(c, p) ? 'stroke-cta' : p[3] ? 'stroke-sound' : 'stroke-ink'}
          />
          {fr}
        </span>
      ))}
    </p>
  );
}

const Tag = ({ className, children }: { className: string; children: string }) => (
  <span className={`rounded-[7px] px-2 py-0.5 text-[13px] font-bold ${className}`}>{children}</span>
);
/** What a kanji is made of, on its own page and in the lessons. */
export function Anatomy({ k }: { k: KanjiInfo }) {
  const c = k.c,
    [n, , strokes, parts] = D.guide.kanji[c],
    r = radical(n)!,
    shown = parts.some((p) => isRadical(c, p));
  const row = 'flex w-full items-center gap-3 px-3.5 py-2.5 text-left';
  return (
    <section className="flex flex-col gap-2.5">
      <h3 className="font-hd text-xl leading-tight font-bold">Sa structure</h3>
      <ul className="panel divide-y-2 divide-dashed divide-rule overflow-hidden">
        {!shown && (
          <li>
            <button className={row} onClick={() => go('#/radical/' + n)}>
              {strokes ? (
                <Piece c={c} strokes={strokes} className="stroke-cta" />
              ) : (
                <b className="w-10 text-center font-jp text-[32px] leading-none" lang="ja">
                  {r.c}
                </b>
              )}
              <span className="min-w-0 flex-1 leading-snug">
                <b className="block">{r.fr}</b>
                <Tag className="bg-cta text-white">Radical</Tag>
              </span>
              <Icon n="next" s={20} />
            </button>
          </li>
        )}
        {parts.map((p, i) => {
          const rad = isRadical(c, p),
            fr = partMeaning(c, p),
            own = !rad && D.kanji[p[0]],
            to = rad ? '#/radical/' + n : own ? '#/kanji/' + p[0] : '';
          const body = (
            <>
              <Piece c={c} strokes={p[2]} className={rad ? 'stroke-cta' : p[3] ? 'stroke-sound' : 'stroke-ink'} />
              <span className="min-w-0 flex-1 leading-snug">
                <b className="block">
                  {fr || 'Élément sans nom propre'}
                  {p[1] && <span className="font-normal text-muted">, {PLACE[p[1]]}</span>}
                </b>
                {rad && <Tag className="bg-cta text-white">Radical</Tag>}
                {p[3] && (
                  <span className="text-[15px]">
                    Se lit aussi{' '}
                    <b className="font-jp text-sound" lang="ja">
                      {p[3]}
                    </b>
                    , un indice pour la lecture
                  </span>
                )}
              </span>
              {to && <Icon n="next" s={20} />}
            </>
          );
          return (
            <li key={i}>
              {to ? (
                <button className={row} onClick={() => go(to)}>
                  {body}
                </button>
              ) : (
                <div className={row}>{body}</div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
