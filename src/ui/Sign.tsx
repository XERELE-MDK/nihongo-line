import type { Alike } from '../lib/alike.ts';
import { D } from '../lib/data.ts';
import type { Kana } from '../lib/types.ts';

export const kanaOf = (c: string) => D.byKey.get('a:' + c) as Kana | undefined;

/** A sign drawn from its strokes, with the detail that sets it apart in colour. */
export function Sign({ c, marks, s = 76 }: { c: string; marks: Alike['signs'][number][1]; s?: number }) {
  const paths = kanaOf(c)?.s[0] ?? [];
  return (
    <svg
      width={s}
      height={s}
      viewBox="4 4 101 101"
      className="flex-none"
      role="img"
      aria-label={c}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths.map((d, i) => (
        <path key={i} d={d} stroke="currentColor" strokeWidth="7" />
      ))}
      {marks.map(([i, from = 0, to = 1]) => (
        <path
          key={'m' + i}
          d={paths[i]}
          pathLength={1}
          stroke="var(--cta)"
          strokeWidth="9"
          strokeDasharray={`${to - from} 2`}
          strokeDashoffset={-from}
        />
      ))}
    </svg>
  );
}
