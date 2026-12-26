import { useEffect, useState } from 'react';
import { play } from '../lib/audio.ts';
import { D, plain } from '../lib/data.ts';
import { ivLabel } from '../lib/fsrs.ts';
import { verbByName } from '../lib/guide.ts';
import { cards, review, S, useStore } from '../lib/store.ts';
import type { Expr, LineId, Word as WordInfo } from '../lib/types.ts';
import { fold, go, toast } from '../lib/util.ts';
import { Badge, Bar, Bubble, Fav, Sign, Strokes, Top, Voices } from '../ui/parts.tsx';
import { Example } from '../ui/WordFlash.tsx';
import { List } from './Expressions.tsx';
import { English, KanjiCard, WordRow } from './Lesson.tsx';

const JAPANESE = /[぀-ヿ一-龯]/;
const letters = (s: string) => fold(s).replace(/[^a-z0-9]/g, '');
const words = (s: string) => fold(s).replace(/[^a-z0-9]+/g, ' ');
/** Long vowels are written many ways in romaji: ou, oo and ō all match. */
const short = (s: string) => s.replace(/ou/g, 'o').replace(/oo/g, 'o').replace(/uu/g, 'u');
/** Keeps what gets a rank below 9, best first. */
const ranked = <T,>(xs: T[], rank: (x: T) => number, tie: (a: T, b: T) => number = () => 0) =>
  xs
    .map((x) => ({ x, n: rank(x) }))
    .filter((o) => o.n < 9)
    .sort((a, b) => a.n - b.n || tie(a.x, b.x))
    .map((o) => o.x);

interface Entry<T> {
  it: T;
  ro: string;
  fr: string;
}
let memo = '',
  wordIndex: Entry<WordInfo>[],
  exprIndex: Entry<Expr>[];
function find(t: string) {
  wordIndex ??= D.words.map((it) => ({ it, ro: letters(it.ro), fr: ` ${words(it.fr)} ` }));
  exprIndex ??= D.themes
    .flatMap((th) => th.p)
    .map((it) => ({ it, ro: short(letters(it.ro)), fr: ' ' + words(plain(`${it.fr} ${it.sit} ${it.th.fr}`)) }));
  if (JAPANESE.test(t)) {
    const has = (x: { it: { jp: string; kana: string } }) => x.it.jp.includes(t) || x.it.kana.includes(t);
    return {
      exprs: exprIndex.filter(has),
      words: wordIndex.filter(has).sort((a, b) => a.it.jp.length - b.it.jp.length),
      kanji: [...new Set(t)].filter((c) => D.kanji[c]),
    };
  }
  const f = words(t).trim(),
    r = short(f.replace(/ /g, ''));
  if (!f) return { exprs: [], words: [], kanji: [] };
  const exprs =
    f.length < 2
      ? []
      : ranked(exprIndex, ({ it, ro, fr }) =>
          ro.startsWith(r) || fold(it.fr).startsWith(f)
            ? 0
            : fold(it.fr).includes(f) || (f.length > 3 && letters(it.fr).includes(letters(f)))
              ? 1
              : fr.includes(' ' + f)
                ? 2
                : r.length > 3 && ro.includes(r)
                  ? 3
                  : 9,
        );
  const found = ranked(
    wordIndex,
    ({ ro, fr }) =>
      ro === r || ro === f
        ? 0
        : fr.startsWith(` ${f} `)
          ? 1
          : fr.includes(` ${f} `)
            ? 2
            : ro.startsWith(r)
              ? 3
              : fr.includes(' ' + f)
                ? 4
                : 9,
    (a, b) => b.it.l - a.it.l,
  );
  return { exprs, words: found, kanji: [] };
}
export const KanjiTiles = ({ ks }: { ks: string[] }) => (
  <div className="kjs">
    {ks.map((c) => (
      <button key={c} onClick={() => go('#/kanji/' + c)}>
        <b lang="ja">{c}</b>
        <small>{D.kanji[c].fr}</small>
      </button>
    ))}
  </div>
);
const count = (n: number) => n.toLocaleString('fr');

export function Search() {
  const [q, setQ] = useState(memo),
    t = q.trim(),
    res = find(t);
  memo = q;
  return (
    <div className="page">
      <Top jp="辞書" title="Chercher" sub="Le dictionnaire de poche" line={S.level} />
      <input
        className="search"
        type="search"
        placeholder="merci, eki, えき ou 駅"
        aria-label="Chercher un mot"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      {!t && (
        <Bubble>
          <p>
            {exprIndex.length} expressions, {count(D.words.length)} mots et {count(Object.keys(D.kanji).length)} kanji,
            du N5 au N1, disponibles hors ligne.
          </p>
        </Bubble>
      )}
      {res.kanji.length > 0 && <KanjiTiles ks={res.kanji} />}
      {t && !res.words.length && !res.kanji.length && !res.exprs.length && (
        <Bubble mood="sad">
          <p>Rien pour « {t} ». Essayez un mot plus court, ou sa lecture en romaji.</p>
        </Bubble>
      )}
      {t && res.exprs.length > 0 && (
        <>
          <h2>Expressions</h2>
          <List xs={res.exprs.slice(0, 5).map((x) => x.it)} />
          {res.words.length > 0 && <h2>Mots</h2>}
        </>
      )}
      {t && (
        <ul className="wl">
          {res.words.slice(0, 60).map(({ it: w }) => (
            <WordRow key={w.id} w={w}>
              <Badge line={`N${w.l}` as LineId} sm />
            </WordRow>
          ))}
        </ul>
      )}
    </div>
  );
}
function Add({ k }: { k: string }) {
  useStore();
  const c = cards.get(k);
  if (c)
    return (
      <p className="muted center">
        Dans vos révisions, prochain passage : {c.iv ? 'intervalle de ' + ivLabel(c.iv) : 'aujourd’hui'}.
      </p>
    );
  return (
    <button
      className="cta"
      onClick={() => {
        review(k, 3);
        toast('Ajouté à vos révisions.');
      }}
    >
      Ajouter à mes révisions
    </button>
  );
}
export function Word({ id }: { id: number }) {
  const w = D.words[id];
  useEffect(() => {
    if (w) play(w.a, w.kana);
  }, [id]);
  if (!w) return null;
  const line = `N${w.l}` as LineId,
    ks = [...new Set(w.jp)].filter((c) => D.kanji[c]);
  return (
    <div className={`page l-${line}`}>
      <Bar title={w.fr.split(/[,;]/)[0]}>
        <Badge line={line} />
        <Fav k={w.key} />
      </Bar>
      <Sign line={line} jp={w.jp} kana={w.jp !== w.kana && w.kana} ro={S.romaji && w.ro} fr={w.fr}>
        <Voices a={w.a} t={w.kana} />
      </Sign>
      {!!w.en && <English />}
      {w.ex && (
        <div className="panel px-4 py-3">
          <Example w={w} />
        </div>
      )}
      <Add k={w.key} />
      {verbByName(w.jp) && (
        <button className="ghostb" onClick={() => go('#/verbe/' + w.jp)}>
          Voir sa conjugaison
        </button>
      )}
      {ks.length > 0 && (
        <>
          <h2>Ses kanji</h2>
          <KanjiTiles ks={ks} />
        </>
      )}
    </div>
  );
}
export function Kanji({ c }: { c: string }) {
  const k = D.kanji[c],
    [trace, setTrace] = useState(false);
  if (!k) return null;
  return (
    <div className="page">
      <Bar title="Kanji">
        <Badge line={`N${k.l}` as LineId} />
        <Fav k={k.key} />
      </Bar>
      {trace ? (
        <>
          <h2 className="ask">
            Tracez <span lang="ja">{c}</span>
          </h2>
          <Strokes paths={k.s} trace />
        </>
      ) : (
        <KanjiCard k={k} />
      )}
      <button className="ghostb" onClick={() => setTrace(!trace)}>
        {trace ? 'Voir la fiche' : 'M’exercer à le tracer'}
      </button>
      <Add k={k.key} />
    </div>
  );
}
