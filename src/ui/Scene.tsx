import type { ReactNode } from 'react';
import type { LineId } from '../lib/types.ts';

export type Mood = 'calm' | 'happy' | 'sad' | 'sleep';

/** Kippu ("ticket"), the shiba stationmaster. Moods: calm, happy, sad, sleep. */
export const Kippu = ({ mood = 'calm', s = 96 }: { mood?: Mood; s?: number }) => (
  <svg className={`kippu ${mood}`} width={s} height={s} viewBox="0 0 120 120" aria-hidden="true">
    <path d="M26 122C26 99 42 93 60 93s34 6 34 29z" fill="#2F3F7A" />
    <path d="M42 95q18 12 36 0l-3 11q-15 7-30 0z" fill="#D63E26" />
    <circle cx="60" cy="113" r="3" fill="#FFC845" />
    <g className="k-head">
      <path d="M21 58 24 19Q25 14 30 17L50 32zM99 58 96 19Q95 14 90 17L70 32z" fill="#DB7F35" />
      <path d="M28 44 30 26l12 10zM92 44 90 26 78 36z" fill="#FFE3C2" />
      <ellipse cx="60" cy="63" rx="42" ry="34" fill="#EC9548" />
      <path d="M60 64C52 57 27 62 21 73c5 17 21 25 39 25s34-8 39-25c-6-11-31-16-39-9z" fill="#FFF4E1" />
      <ellipse cx="44" cy="52" rx="5" ry="3.500" fill="#FFF4E1" />
      <ellipse cx="76" cy="52" rx="5" ry="3.500" fill="#FFF4E1" />
      <ellipse cx="31" cy="77" rx="6" ry="4" fill="#FF9E8A" opacity=".65" />
      <ellipse cx="89" cy="77" rx="6" ry="4" fill="#FF9E8A" opacity=".65" />
      <g fill="none" stroke="#33243A" strokeWidth="3.400" strokeLinecap="round" strokeLinejoin="round">
        {mood === 'happy' ? (
          <path d="M37 68q6-8 12 0M71 68q6-8 12 0" />
        ) : mood === 'sleep' ? (
          <path d="M37 66q6 5 12 0M71 66q6 5 12 0" />
        ) : (
          <g fill="#33243A" stroke="none">
            <ellipse cx="43" cy="66" rx="4.300" ry="5.200" />
            <ellipse cx="77" cy="66" rx="4.300" ry="5.200" />
          </g>
        )}
        {mood === 'sad' && <path d="M36 57l11-4M84 57l-11-4" />}
        {mood === 'happy' ? (
          <path d="M51 80q9 13 18 0z" fill="#D63E26" />
        ) : mood === 'sad' ? (
          <path d="M53 86q7-6 14 0" />
        ) : (
          <path d="M60 78v3M50 81q5 5 10 0 5 5 10 0" />
        )}
      </g>
      <path d="M54 73q6-3 12 0-1 6-6 6t-6-6z" fill="#33243A" />
      {mood === 'calm' || mood === 'happy' ? (
        <>
          <circle cx="44.500" cy="64" r="1.500" fill={mood === 'calm' ? '#fff' : 'none'} />
          <circle cx="78.500" cy="64" r="1.500" fill={mood === 'calm' ? '#fff' : 'none'} />
        </>
      ) : (
        ''
      )}
      <path d="M36 36Q34 10 60 9t24 27q-24-8-48 0z" fill="#2F3F7A" />
      <path d="M35 34q25-9 50 0v7q-25-8-50 0z" fill="#D63E26" />
      <path d="M34 41q26-9 52 0-7 7-26 5-19 2-26-5z" fill="#1E2A57" />
      <circle cx="60" cy="21" r="6.500" fill="#FFC845" />
      <path d="M57 18.500h6v4.500h-6zM57.500 25.200l-1 1.500M62.500 25.200l1 1.500" fill="#2F3F7A" stroke="#2F3F7A" />
    </g>
    {mood === 'sleep' && (
      <g fill="var(--muted)" fontFamily="Baloo" fontWeight="700">
        <text x="96" y="34" fontSize="17">
          z
        </text>
        <text x="107" y="20" fontSize="12">
          z
        </text>
      </g>
    )}
  </svg>
);

const season = (m = new Date().getMonth()) =>
  m < 2 || m === 11 ? 'winter' : m < 5 ? 'spring' : m < 9 ? 'summer' : 'autumn';
const TREES = [
    [18, 148, 1],
    [44, 152, 0.75],
    [262, 150, 0.8],
    [292, 146, 1.1],
    [372, 149, 0.9],
  ],
  FLAKES = [
    [40, 30],
    [96, 70],
    [150, 24],
    [208, 58],
    [250, 18],
    [300, 82],
    [352, 96],
    [386, 40],
    [128, 104],
    [22, 88],
  ];
/** Countryside line below Mount Fuji. Colours follow the theme; trees follow the real season. */
export function Scene({ line, tall, children }: { line: LineId; tall?: boolean; children?: ReactNode }) {
  const w = season();
  return (
    <header className={`scene ${w} l-${line}${tall ? ' tall' : ''}`}>
      <svg viewBox="0 0 400 200" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        <g className="stars" fill="#FFF3CF">
          {FLAKES.map(([x, y], i) => (
            <circle key={i} cx={x} cy={y * 0.8} r={i % 3 ? 1 : 1.7} />
          ))}
        </g>
        <circle className="sun" cx="262" cy="46" r="21" />
        <path
          className="cloud"
          d="M42 84a11 11 0 0 1 20-7 14 14 0 0 1 25 5 9 9 0 0 1 3 17H46a8 8 0 0 1-4-15zM300 92a8 8 0 0 1 14-5 10 10 0 0 1 18 4 6 6 0 0 1 2 12h-31a6 6 0 0 1-3-11z"
        />
        <path className="fuji" d="M66 168q66-32 92-86 5-9 12-9h12q7 0 12 9 26 54 92 86z" />
        <path
          fill="#fff"
          className="cap"
          d="M145 106q8-12 13-24 5-9 12-9h12q7 0 12 9 5 12 13 24l-11-5-8 9-9-10-8 11-9-10-7 8z"
        />
        <path className="hill2" d="M0 150q60-28 128-6t132-2 140-4v62H0z" />
        {TREES.map(([x, y, k]) => (
          <g key={x} transform={`translate(${x} ${y}) scale(${k})`}>
            <path d="M0 0v13" stroke="#6E4B3A" strokeWidth="3.500" />
            <circle className="tree" cy="-8" r="12" />
            <circle className="tree" cx="-8" cy="-1" r="8" />
            <circle className="tree" cx="8" cy="-1" r="8" />
          </g>
        ))}
        <path className="hill1" d="M0 164q100-14 200-4t200-3v43H0z" />
        <g className="wire" fill="none">
          <path d="M0 128h400" strokeWidth="1" />
          <path d="M58 124v44M58 130h14M226 124v44M226 130h14M384 124v44M384 130h14" strokeWidth="2.200" />
        </g>
        <path className="rail" d="M0 169h400" strokeWidth="3" />
        <path className="rail" d="M0 173h400" strokeWidth="4" strokeDasharray="5 6" />
        <g className="train">
          <rect x="86" y="141" width="62" height="24" rx="4" className="car" />
          <path d="M152 141h44q15 2 18 14 1 10-7 10h-55z" className="car" />
          <path d="M86 156h62M152 156h62" stroke="var(--c)" strokeWidth="5" />
          <path
            className="win"
            d="M92 145h11v7H92zM107 145h11v7h-11zM122 145h11v7h-11zM137 145h7v7h-7zM158 145h11v7h-11zM173 145h11v7h-11zM190 145h6q9 1 12 7h-18z"
          />
          <g className="rail">
            <circle cx="98" cy="167" r="2.500" />
            <circle cx="136" cy="167" r="2.500" />
            <circle cx="164" cy="167" r="2.500" />
            <circle cx="200" cy="167" r="2.500" />
          </g>
        </g>
        {w === 'winter' && (
          <g className="flakes" fill="#fff">
            {FLAKES.map(([x, y], i) => (
              <circle key={i} cx={x + 9} cy={y + 14} r={i % 2 ? 1.6 : 2.4} />
            ))}
          </g>
        )}
        <path fill="var(--bg)" d="M0 186q50-9 100 0t100 0 100 0 100 0v15H0z" />
      </svg>
      <div className="scene-in">{children}</div>
    </header>
  );
}
/** Heading used by every tab: kanji, then its French name. */
export const Top = ({ jp, title, sub, line = 'N5' }: { jp: string; title: string; sub?: string; line?: LineId }) => (
  <Scene line={line}>
    <div>
      <h1>
        <span lang="ja">{jp}</span>
        {title}
      </h1>
      {sub && <p>{sub}</p>}
    </div>
  </Scene>
);
/** Kippu speaking. */
export const Bubble = ({ mood, children }: { mood?: Mood; children: ReactNode }) => (
  <div className="flex items-end gap-3.5">
    <span className="-ml-1.5 -mr-0.5">
      <Kippu mood={mood} s={92} />
    </span>
    <div className="panel relative flex min-w-0 flex-1 flex-col gap-2 border-gold px-4 py-3.5 before:absolute before:bottom-[30px] before:-left-2.5 before:size-4 before:rotate-45 before:border-b-2 before:border-l-2 before:border-gold before:bg-surface [&_h2]:text-[21px] [&_h2]:leading-tight [&_h2]:font-bold [&_p]:leading-snug [&_p]:text-pretty">
      {children}
    </div>
  </div>
);
/** Vermilion name stamp. Its colour comes from --k. */
export const Seal = ({ c, k = '', small }: { c: string; k?: string; small?: boolean }) => (
  <span
    className={`${k && 'k-' + k} grid flex-none -rotate-4 place-items-center rounded-xl bg-[var(--k,var(--seal))] font-jp leading-none font-bold text-white ${small ? 'size-10 text-[23px]' : 'size-11 text-[25px]'}`}
    lang="ja"
    aria-hidden
  >
    {c}
  </span>
);
/** Split curtain hung above each workshop, as at a shop door. */
export const Noren = () => (
  <i
    className="absolute inset-x-0 top-0 h-[15px] border-t-[5px] border-[var(--k)] bg-[repeating-linear-gradient(90deg,var(--k)_0_21px,transparent_21px_24px)]"
    aria-hidden
  />
);
