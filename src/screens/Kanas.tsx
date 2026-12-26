import type { ReactNode } from 'react';
import { canSay, play } from '../lib/audio.ts';
import { D } from '../lib/data.ts';
import { leave, useReturn } from '../lib/scroll.ts';
import {
  ALL_STEPS,
  firstMeaning,
  KANA_STEPS,
  kanaDeck,
  kanaDecks,
  kanaDone,
  kanaIn,
  kanaKey,
  nextKana,
  scriptOf,
  tint,
  type Script,
} from '../lib/series.ts';
import { cards, useStore } from '../lib/store.ts';
import type { Kana, StationInfo, Step } from '../lib/types.ts';
import { go, pl, shuffle } from '../lib/util.ts';
import { KanaFlash, kanaTint } from '../ui/KanaFlash.tsx';
import { Bar, Bubble, Say, Top } from '../ui/parts.tsx';
import { CardPile, CardRun, Kinds, Rings, RunEnd, StepList } from '../ui/Series.tsx';

const NAME: Record<Script, string> = { hiragana: 'Hiragana', katakana: 'Katakana' };
const colour = (d: StationInfo) => tint(kanaTint(d));
const known = (ks: Kana[]) => ks.filter((k) => cards.has(k.key)).length;

/** Kana with their sound: a tap says them. */
const Tiles = ({ ks }: { ks: Kana[] }) => (
  <ul className="grid grid-cols-[repeat(auto-fill,minmax(74px,1fr))] gap-2">
    {ks.map((k) => (
      <li key={k.key}>
        <button
          className={`flex w-full flex-col items-center gap-0.5 rounded-2xl border-2 px-1 pt-1.5 pb-2 ${cards.has(k.key) ? 'border-good bg-goodbg' : 'border-rule bg-surface'}`}
          onClick={() => play(k.a, k.c)}
        >
          <b className="font-jp text-[34px] leading-[1.2] font-bold whitespace-nowrap" lang="ja">
            {k.c}
          </b>
          <small className="text-[15px] leading-tight text-muted">{k.ro}</small>
        </button>
      </li>
    ))}
  </ul>
);

export function KanaSeries({ id, step: raw }: { id: string; step: string }) {
  const d = kanaDeck(id),
    step = +raw as Step;
  if (!d || !KANA_STEPS[step]) return null;
  const say = (k: Kana) => {
    if (canSay(k.a)) play(k.a, k.c);
  };
  return (
    <CardRun
      items={step === 1 ? kanaIn(d) : shuffle(kanaIn(d))}
      ask={KANA_STEPS[step].ask}
      style={colour(d)}
      mark={kanaKey(d, step)}
      aids={false}
      hearFront={step === 1 ? undefined : say}
      hearBack={step === 1 ? say : undefined}
      card={(k, p) => <KanaFlash k={k} d={d} step={step} {...p} />}
      end={(missed) => <End d={d} missed={missed} />}
    />
  );
}
function End({ d, missed }: { d: StationInfo; missed: Kana[] }) {
  const nx = nextKana(scriptOf(d));
  return (
    <RunEnd
      style={colour(d)}
      name={NAME[scriptOf(d)]}
      total={kanaIn(d).length}
      missed={missed.length}
      praise="Rien à reprendre."
      next={
        nx && {
          to: `#/serie-kana/${nx.d.id}/${nx.step}`,
          label:
            nx.d === d ? `Étape suivante : ${KANA_STEPS[nx.step].name.toLowerCase()}` : `Suite : ${lower(nx.d.fr)}`,
        }
      }
    >
      <Tiles ks={missed} />
    </RunEnd>
  );
}
const lower = (s: string) => s[0].toLowerCase() + s.slice(1);

/** Pairs that readers mix up, and the detail that settles it. */
const ALIKE: Record<Script, [string, string][]> = {
  katakana: [
    [
      'シツ',
      'シ : petits traits empilés, le grand part du bas. ツ : petits traits côte à côte, le grand part du haut.',
    ],
    ['ンソ', 'ン : le grand trait monte. ソ : il descend.'],
    ['クタケ', 'タ est un ク barré à l’intérieur. Dans ケ, la barre dépasse à droite.'],
    ['スヌ', 'Dans ヌ, le petit trait traverse l’autre.'],
    ['ウワ', 'ウ porte un petit trait au sommet.'],
    ['アマ', 'ア finit par un trait qui descend à gauche, マ par un petit trait vers la droite.'],
    ['コユ', 'Dans ユ, la barre du bas dépasse des deux côtés.'],
  ],
  hiragana: [
    ['ねれわ', 'ね finit par une boucle, れ s’ouvre vers l’extérieur, わ se referme.'],
    ['ぬめ', 'ぬ finit par une boucle.'],
    ['るろ', 'る finit par une boucle.'],
    ['はほ', 'ほ a une barre de plus.'],
    ['さき', 'き a une barre de plus.'],
    ['さち', 'さ s’arrondit à gauche, ち à droite.'],
  ],
};
/** Spelling rules a chart does not show, each with a word to hear. */
const RULES: Record<Script, [string, string, string][]> = {
  katakana: [
    ['ー', 'La barre allonge la voyelle.', 'コーヒー'],
    ['ッ', 'Le petit tsu double la consonne qui suit.', 'ベッド'],
    ['フォ', 'Une petite voyelle change le son : fu devient fo.', 'フォーク'],
  ],
  hiragana: [
    ['っ', 'Le petit tsu double la consonne qui suit.', 'きっぷ'],
    ['う', 'Après un son en o, u allonge la voyelle.', 'きのう'],
    ['ゃ', 'Un petit ya, yu ou yo se fond dans le signe d’avant.', 'おちゃ'],
  ],
};
const Row = ({ c, children }: { c: string; children: ReactNode }) => (
  <li className="flex items-center gap-4 px-4 py-3">
    <b className="w-[78px] flex-none text-center font-jp text-[26px] leading-tight font-bold" lang="ja">
      {c}
    </b>
    <div className="min-w-0 flex-1 text-base leading-snug">{children}</div>
  </li>
);
const Notes = ({ s }: { s: Script }) => (
  <>
    <h2>À ne pas confondre</h2>
    <ul className="panel divide-y divide-rule overflow-hidden">
      {ALIKE[s].map(([c, why]) => (
        <Row key={c} c={c}>
          {why}
        </Row>
      ))}
    </ul>
    <h2>Règles de lecture</h2>
    <ul className="panel divide-y divide-rule overflow-hidden">
      {RULES[s].map(([c, why, kana]) => {
        const w = D.words.find((x) => x.kana === kana);
        return (
          <Row key={c} c={c}>
            {why}
            {w && (
              <span className="mt-1.5 flex items-center gap-3">
                <Say a={w.a} t={w.kana} />
                <span>
                  <b className="block font-jp text-xl leading-snug" lang="ja">
                    {w.kana}
                  </b>
                  {w.ro}, {firstMeaning(w.fr)}
                </span>
              </span>
            )}
          </Row>
        );
      })}
    </ul>
  </>
);

/** Home page entry for a kana beginner. */
export function NextKana() {
  const nx = nextKana('hiragana') ?? nextKana('katakana');
  if (!nx) return null;
  const { d, step } = nx,
    ks = kanaIn(d);
  return (
    <button
      className="panel flex w-full items-center gap-3.5 px-4 py-3 transition-transform duration-75 active:translate-y-[3px]"
      style={colour(d)}
      onClick={() => go(`#/serie-kana/${d.id}/${step}`)}
    >
      <b className="font-jp text-[52px] leading-none font-bold text-[var(--k)] dark:text-gold" lang="ja">
        {(ks.find((k) => !cards.has(k.key)) ?? ks[0]).c[0]}
      </b>
      <span className="min-w-0 flex-1">
        <b className="block font-hd text-lg leading-tight font-bold">
          {NAME[scriptOf(d)]} : {lower(d.fr)}
        </b>
        <small className="block text-[15px] leading-snug text-muted">
          {KANA_STEPS[step].name} {pl(ks.length, 'carte')}
        </small>
      </span>
      <Rings done={(s) => kanaDone(d, s)} current={step} />
    </button>
  );
}

export function Kanas({ id }: { id?: string }) {
  useStore();
  const d = id && kanaDeck(id);
  if (d) return <Deck d={d} />;
  const s = id === 'hiragana' || id === 'katakana' ? id : nextKana('hiragana') ? 'hiragana' : 'katakana';
  return <All key={s} s={s} />;
}
function All({ s }: { s: Script }) {
  const list = 'kana-' + s;
  useReturn(list);
  const decks = kanaDecks(s),
    all = decks.flatMap(kanaIn),
    k = known(all),
    nx = nextKana(s);
  return (
    <div className="page">
      <Top jp="仮名" title="Kana" sub={k ? `${k} sur ${all.length} appris` : `${all.length} ${s}`} line="K" />
      <Kinds at="kana" />
      <nav className="seg" aria-label="Alphabet">
        {(['hiragana', 'katakana'] as const).map((x) => (
          <button key={x} role="radio" aria-checked={x === s} onClick={() => location.replace('#/kana/' + x)}>
            {NAME[x]}
          </button>
        ))}
      </nav>
      {nx ? (
        <CardPile
          style={colour(nx.d)}
          seal={s === 'katakana' ? 'カ' : 'か'}
          title={nx.d.fr}
          done={(x) => kanaDone(nx.d, x)}
          step={nx.step}
          to={`#/serie-kana/${nx.d.id}/${nx.step}`}
          cta={`${KANA_STEPS[nx.step].name} ${pl(kanaIn(nx.d).length, 'carte')}`}
        >
          <span className="font-jp text-[88px] leading-[1.2] font-bold" lang="ja">
            {(kanaIn(nx.d).find((x) => !cards.has(x.key)) ?? kanaIn(nx.d)[0]).c}
          </span>
          <span className="px-14 font-hd text-lg leading-tight text-muted">{KANA_STEPS[nx.step].how}</span>
        </CardPile>
      ) : (
        <Bubble mood="happy">
          <h2>Tous les {s} sont vus</h2>
          <p>Ils reviennent maintenant dans vos révisions.</p>
        </Bubble>
      )}
      <h2>Les séries</h2>
      <ul className="grid grid-cols-2 gap-2.5 min-[960px]:grid-cols-3">
        {decks.map((x) => (
          <li key={x.id} style={colour(x)}>
            <button
              className="panel flex size-full min-h-[112px] flex-col gap-1 p-3.5 transition-transform duration-75 active:translate-y-[3px]"
              onClick={() => leave(list, '#/kana/' + x.id)}
            >
              <span className="flex h-[34px] w-full items-center gap-1">
                <b
                  className={`font-jp text-[34px] leading-none font-bold whitespace-nowrap text-[var(--k)] dark:text-gold ${kanaIn(x)[0].c.length > 1 ? 'max-[380px]:text-[27px] max-[350px]:text-[22px]' : ''}`}
                  lang="ja"
                >
                  {kanaIn(x)[0].c}
                </b>
                <Rings done={(n) => kanaDone(x, n)} />
              </span>
              <b className="mt-auto pt-2 font-hd text-lg leading-tight font-bold">{x.fr}</b>
              <span className="w-full truncate font-jp text-base leading-snug text-muted" lang="ja">
                {kanaIn(x)
                  .slice(1, 7)
                  .map((y) => y.c)
                  .join(' ')}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <Notes s={s} />
    </div>
  );
}
function Deck({ d }: { d: StationInfo }) {
  const ks = kanaIn(d),
    nx = ALL_STEPS.find((s) => !kanaDone(d, s));
  return (
    <div className="page" style={colour(d)}>
      <Bar title={d.fr}>
        <span className="muted">
          {known(ks)} / {ks.length}
        </span>
      </Bar>
      <StepList steps={KANA_STEPS} done={(s) => kanaDone(d, s)} to={'#/serie-kana/' + d.id} />
      <button className="cta" onClick={() => go(`#/serie-kana/${d.id}/${nx ?? 3}`)}>
        {nx ? `${KANA_STEPS[nx].name} ${pl(ks.length, 'carte')}` : 'Réécrire toute la série'}
      </button>
      <button className="ghostb" onClick={() => go(`#/lecon/${d.id}/a`)}>
        Leçon guidée
      </button>
      <h2>
        Les {ks.length} {scriptOf(d)}
      </h2>
      <p className="-mt-2 text-base text-muted">Touchez un signe pour l’entendre.</p>
      <Tiles ks={ks} />
    </div>
  );
}
