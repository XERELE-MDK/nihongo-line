import { useState, type ReactNode } from 'react';
import { D, LV, RUBY } from '../lib/data.ts';
import { S } from '../lib/store.ts';

export type RubyMode = 'exam' | 'all' | 'smart' | 'tap' | 'none';
interface Props {
  t: string;
  /** 'exam' shows furigana only above `level`; otherwise the reader's own setting applies. Hidden furigana stay hidden. */
  mode?: RubyMode;
  level?: number;
  /** Hides the *target*, or fills the gap with the given answer. */
  blank?: true | string | null;
  /** The text is mostly French: keep the interface font. */
  mix?: boolean;
  className?: string;
}

/** Japanese text with furigana: 漢字[かんじ], *target*, <u>underlined</u>, 【1】 numbered gap. */
export function J({ t, mode, level = 9, blank, mix, className = '' }: Props) {
  const exam = mode === 'exam',
    pref = exam ? 'smart' : S.furi === 'none' ? 'none' : (mode ?? S.furi);
  const limit = exam ? level : LV[S.level] === 9 ? 6 : LV[S.level];
  const ruby = (str: string, key: string) => {
    const out: ReactNode[] = [];
    let i = 0;
    for (const m of str.matchAll(RUBY)) {
      const [all, kanji, reading] = m,
        id = `${key}-${m.index}`;
      if (m.index > i) out.push(str.slice(i, m.index));
      const hard = [...kanji].some((c) => (D.kanji[c]?.l ?? 0) < limit);
      if (pref === 'all' || (pref === 'smart' && (hard || (!exam && limit === 5))))
        out.push(
          <ruby key={id}>
            {kanji}
            <rt>{reading}</rt>
          </ruby>,
        );
      else out.push(pref === 'tap' ? <Tap key={id} kanji={kanji} reading={reading} /> : kanji);
      i = m.index + all.length;
    }
    out.push(str.slice(i));
    return out;
  };
  const piece = (p: string, i: number): ReactNode => {
    const key = String(i);
    if (p === '\n') return <br key={key} />;
    if (p[0] === '*' && blank)
      return (
        <span key={key} className="gap" aria-label="mot manquant">
          {blank === true ? '' : <J t={blank} />}
        </span>
      );
    if (p[0] === '*')
      return (
        <b key={key} className="hl">
          {ruby(p.slice(1, -1), key)}
        </b>
      );
    if (p.startsWith('<u>')) return <u key={key}>{ruby(p.slice(3, -4), key)}</u>;
    if (p[0] === '【')
      return (
        <span key={key} className="gapn">
          {p[1]}
        </span>
      );
    return ruby(p, key);
  };
  return (
    <span lang="ja" className={`jp ${mix ? 'mix' : ''} ${className}`}>
      {t
        .split(/(\*[^*]+\*|<u>.*?<\/u>|\n|【\d】)/)
        .filter(Boolean)
        .map(piece)}
    </span>
  );
}

function Tap({ kanji, reading }: { kanji: string; reading: string }) {
  const [open, setOpen] = useState(false);
  return (
    <ruby
      className="cursor-pointer"
      onClick={(e) => {
        e.stopPropagation();
        setOpen(!open);
      }}
    >
      {kanji}
      <rt>{open ? reading : '・'}</rt>
    </ruby>
  );
}
