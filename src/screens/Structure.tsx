import { useState } from 'react';
import { D } from '../lib/data.ts';
import { radical, radicals, shapes, soundFamily, withRadical } from '../lib/guide.ts';
import { leave, useReturn } from '../lib/scroll.ts';
import { KANJI_LINES } from '../lib/series.ts';
import { cards } from '../lib/store.ts';
import type { KanjiInfo } from '../lib/types.ts';
import { go, pl } from '../lib/util.ts';
import { Painted, Piece } from '../ui/Build.tsx';
import { Badge, Bar, Bubble, Icon, J, Seal, Voices } from '../ui/parts.tsx';

const TILE = 'flex w-full flex-col items-center gap-0.5 rounded-2xl border-2 px-1 pt-2 pb-2';
const meaning = (k: KanjiInfo) => k.fr.split(', ')[0];
/** Kanji with their parts in colour. */
function Tiles({ ks, list, only }: { ks: KanjiInfo[]; list: string; only?: 'radical' }) {
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(74px,1fr))] gap-2">
      {ks.map((k) => (
        <li key={k.c}>
          <button
            className={`${TILE} ${cards.has(k.key) ? 'border-good bg-goodbg' : 'border-rule bg-surface'}`}
            onClick={() => leave(list, '#/kanji/' + k.c)}
          >
            <Painted c={k.c} only={only} className="size-11" />
            <small className="w-full truncate text-center text-[13px] leading-tight text-muted">{meaning(k)}</small>
          </button>
        </li>
      ))}
    </ul>
  );
}
const pick = (s: string) => [...s].map((c) => D.kanji[c]);

/** The way into the guide, from the kanji cards. */
export const GuideLink = () => (
  <ul className="parts">
    <li>
      <button onClick={() => go('#/structure')}>
        <Seal c="部" />
        <span>
          <b>Structure des kanji</b>
          <small>Places, origines, lectures</small>
        </span>
        <Icon n="next" s={20} />
      </button>
    </li>
    <li>
      <button onClick={() => go('#/radicaux')}>
        <Seal c="札" />
        <span>
          <b>Cartes des radicaux</b>
          <small>
            {D.radicals.some((r) => cards.has(r.key))
              ? `${D.radicals.filter((r) => cards.has(r.key)).length} sur ${D.radicals.length} appris`
              : `Les ${D.radicals.length} plus fréquents`}
          </small>
        </span>
        <Icon n="next" s={20} />
      </button>
    </li>
  </ul>
);

const PLACES: [string, string, string, string][] = [
  ['休', 'へん', 'hen', 'à gauche'],
  ['別', 'つくり', 'tsukuri', 'à droite'],
  ['花', 'かんむり', 'kanmuri', 'en haut'],
  ['思', 'あし', 'ashi', 'en bas'],
  ['店', 'たれ', 'tare', 'en haut et à gauche'],
  ['道', 'にょう', 'nyō', 'à gauche et en bas'],
  ['国', 'かまえ', 'kamae', 'tout autour'],
];
const ORIGINS: { jp: string; fr: string; text: string; ks: string }[] = [
  {
    jp: '象形[しょうけい]',
    fr: 'Un dessin',
    text: 'L’objet lui-même, simplifié au fil des siècles : la montagne, l’arbre, la rivière, l’œil.',
    ks: '山木川目',
  },
  {
    jp: '指事[しじ]',
    fr: 'Une idée',
    text: 'Un signe pour ce qui ne se dessine pas : un, au-dessus, au-dessous. 本 marque la racine de l’arbre.',
    ks: '一上下本',
  },
  {
    jp: '会意[かいい]',
    fr: 'Deux sens réunis',
    text: 'Une personne contre un arbre se repose. Trois arbres font une forêt. La force dans la rizière, c’est l’homme.',
    ks: '休森男明',
  },
  {
    jp: '形声[けいせい]',
    fr: 'Un sens et un son',
    text: 'La famille la plus nombreuse. Le radical donne le thème, l’autre partie rappelle la lecture.',
    ks: '時語持花',
  },
];
const FAMILIES: [string, string][] = [
  ['青', 'せい'],
  ['交', 'こう'],
  ['反', 'はん'],
];
const SHOWN = 30;
let opened = false; // kept while visiting a radical

export function Structure() {
  const [all, setAll] = useState(opened),
    rs = radicals(),
    total = Object.keys(D.kanji).length,
    share = Math.round((rs.slice(0, SHOWN).reduce((n, r) => n + withRadical(r.n).length, 0) / total) * 100);
  useReturn('structure');
  return (
    <div className="page">
      <Bar title="Comment un kanji est construit" />
      <Bubble mood="happy">
        <p>
          Un kanji s’assemble comme un train : les mêmes pièces reviennent partout. Avec {SHOWN} radicaux, vous
          reconnaissez déjà une pièce dans {share} % des kanji de l’application.
        </p>
      </Bubble>

      <section className="panel flex flex-wrap items-center gap-x-5 gap-y-3 p-4">
        <Painted c="時" className="mx-auto w-[132px] flex-none" />
        <dl className="flex min-w-[190px] flex-1 flex-col gap-2.5 leading-snug [&_dt]:font-bold">
          <div>
            <dt className="text-cta">Le radical donne le thème</dt>
            <dd>
              <span lang="ja">日</span>, le soleil : il est question de temps.
            </dd>
          </div>
          <div>
            <dt className="text-sound">L’autre partie aide à lire</dt>
            <dd>
              <span lang="ja">寺</span> se lit <span lang="ja">じ</span>, et <span lang="ja">時</span> aussi.
            </dd>
          </div>
        </dl>
      </section>
      <p className="text-base text-muted">
        L’indice de lecture n’est pas garanti : les sons ont changé avec les siècles. L’application ne le signale que
        lorsqu’il est encore exact.
      </p>
      <p className="text-base text-muted">
        Le radical est aussi la rubrique où un dictionnaire range le kanji. Il n’indique pas toujours le sens, et
        certains dictionnaires en choisissent un autre.
      </p>

      <h2>Où se place le radical</h2>
      <ul className="grid grid-cols-2 gap-2.5 min-[480px]:grid-cols-3">
        {PLACES.map(([c, kana, ro, fr]) => (
          <li key={c}>
            <button
              className="panel flex size-full flex-col items-center gap-1 px-2 pt-3 pb-3.5 text-center transition-transform duration-75 active:translate-y-[3px]"
              onClick={() => leave('structure', '#/kanji/' + c)}
            >
              <Painted c={c} only="radical" className="size-[84px]" />
              <b className="leading-tight first-letter:uppercase">{fr}</b>
              <small className="text-[15px] leading-tight text-muted">
                <span lang="ja">{kana}</span>, {ro}
              </small>
            </button>
          </li>
        ))}
      </ul>

      <h2>Quatre façons de créer un kanji</h2>
      {ORIGINS.map((o) => (
        <section key={o.jp} className="flex flex-col gap-2">
          <h3 className="flex flex-wrap items-baseline gap-x-2.5 font-hd text-xl leading-tight font-bold">
            {o.fr}
            <span className="text-base font-medium text-muted">
              <J t={o.jp} mode="all" />
            </span>
          </h3>
          <p className="leading-snug">{o.text}</p>
          <Tiles ks={pick(o.ks)} list="structure" />
        </section>
      ))}

      <h2>Des familles de lecture</h2>
      <p className="leading-snug">
        Quand une même partie garde sa lecture d’un kanji à l’autre, en apprendre un en fait lire plusieurs.
      </p>
      {FAMILIES.map(([el, sound]) => (
        <section key={el} className="flex flex-col gap-2">
          <h3 className="font-jp text-xl font-bold" lang="ja">
            {el} <span className="text-sound">{sound}</span>
          </h3>
          <Tiles ks={soundFamily(el, sound)} list="structure" />
        </section>
      ))}

      <h2>Deux sortes de lecture</h2>
      <dl className="panel flex flex-col gap-3.5 p-4 leading-snug [&_dt]:font-bold">
        <div>
          <dt>Japonaise, kun</dt>
          <dd>
            Le kanji est seul ou suivi de hiragana : <J t="食[た]べる" mode="all" />, <J t="山[やま]" mode="all" />. Ces
            hiragana portent la conjugaison.
          </dd>
        </div>
        <div>
          <dt>Chinoise, on</dt>
          <dd>
            Le kanji s’accroche à un autre : <J t="食事[しょくじ]" mode="all" />, <J t="火山[かざん]" mode="all" />.
          </dd>
        </div>
      </dl>
      <p className="text-base text-muted">C’est une tendance, avec de nombreuses exceptions.</p>

      <h2>Les radicaux les plus utiles</h2>
      <p className="-mt-2 text-base text-muted">
        Classés selon le nombre de kanji de l’application qui les contiennent comme radical.
      </p>
      <button className="cta" onClick={() => leave('structure', '#/radicaux')}>
        Les apprendre en cartes
      </button>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(98px,1fr))] gap-2">
        {(all ? rs : rs.slice(0, SHOWN)).map((r) => {
          const [s] = shapes(r.n);
          return (
            <li key={r.n}>
              <button
                className={`${TILE} h-full border-rule bg-surface`}
                onClick={() => leave('structure', '#/radical/' + r.n)}
              >
                {s ? (
                  <Piece c={s.c} strokes={D.guide.kanji[s.c][2]} className="stroke-cta" s={46} />
                ) : (
                  <b className="font-jp text-[38px] leading-[46px]" lang="ja">
                    {r.c}
                  </b>
                )}
                <b className="text-center text-[15px] leading-tight">{r.fr.split(', ')[0]}</b>
                <small className="mt-auto text-[13px] text-muted">{withRadical(r.n).length} kanji</small>
              </button>
            </li>
          );
        })}
      </ul>
      <button className="ghostb" onClick={() => setAll((opened = !all))}>
        {all ? `Garder les ${SHOWN} premiers` : `Voir les ${rs.length} radicaux`}
      </button>
    </div>
  );
}

export function RadicalPage({ n }: { n: number }) {
  const r = radical(n),
    ks = withRadical(n);
  useReturn('radical-' + n);
  if (!r) return null;
  const forms = shapes(n);
  return (
    <div className="page">
      <Bar title={r.fr.split(', ')[0].replace(/^./, (x) => x.toUpperCase())}>
        <span className="muted">Radical {n}</span>
      </Bar>
      <section className="panel flex flex-col items-center gap-3 p-4 text-center">
        <div className="flex flex-wrap justify-center gap-5">
          {forms.map((s) => (
            <figure key={s.c} className="flex flex-col items-center gap-1">
              <Piece c={s.c} strokes={D.guide.kanji[s.c][2]} className="stroke-cta" s={forms.length > 2 ? 68 : 96} />
              {forms.length > 1 && (
                <figcaption className="text-[15px] leading-snug text-muted">
                  <span className="block" lang="ja">
                    {s.name}
                  </span>
                  {s.n} kanji
                </figcaption>
              )}
            </figure>
          ))}
          {!forms.length && (
            <b className="font-jp text-[80px] leading-tight" lang="ja">
              {r.c}
            </b>
          )}
        </div>
        <p className="text-xl leading-tight font-bold">{r.fr}</p>
        {forms.length < 2 && (
          <p className="text-muted">
            En japonais : <span lang="ja">{r.s[0]?.[1] ?? r.jp}</span>
          </p>
        )}
        {forms.length === 1 && <Voices a={r.s[0][2]} t={r.s[0][1]} />}
        {forms.length > 1 && (
          <p className="text-base leading-snug">
            C’est le même radical : sa forme change selon sa place dans le kanji.
          </p>
        )}
      </section>
      <h2>{pl(ks.length, 'kanji', 'kanji')} avec ce radical</h2>
      {KANJI_LINES.map((l) => {
        const mine = ks.filter((k) => `N${k.l}` === l);
        return (
          mine.length > 0 && (
            <section key={l} className="flex flex-col items-start gap-2 [&>ul]:w-full">
              <Badge line={l} />
              <Tiles ks={mine} list={'radical-' + n} only="radical" />
            </section>
          )
        );
      })}
    </div>
  );
}
