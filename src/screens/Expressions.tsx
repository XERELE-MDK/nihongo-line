import { play } from '../lib/audio.ts';
import { D } from '../lib/data.ts';
import { ALL_STEPS, doneKey, isDone, known, nextSeries, STEPS, themeById, tint } from '../lib/series.ts';
import { cards, S, useStore } from '../lib/store.ts';
import type { Expr, Step, Theme as ThemeInfo } from '../lib/types.ts';
import { go, pl, shuffle } from '../lib/util.ts';
import { useState } from 'react';
import { Big, Flash, Politeness, Romaji } from '../ui/Flash.tsx';
import { Bar, Fav, J, Say, Seal, Top } from '../ui/parts.tsx';
import { CardPile, CardRun, Kinds, Rings, RunEnd, StepList } from '../ui/Series.tsx';
import { Aids } from '../ui/Show.tsx';
import { SceneLink } from './Immersion.tsx';
import { Phrase, Quiz } from './Speak.tsx';

export const List = ({ xs }: { xs: Expr[] }) => (
  <ul className="wl">
    {xs.map((x) => (
      <li key={x.key}>
        <Say a={x.a} t={x.j} />
        <button className="wline one" onClick={() => go(`#/expression/${x.th.id}/${x.i + 1}`)}>
          <b>
            <J t={x.j} mode="none" />
          </b>
          <small>{x.fr}</small>
        </button>
      </li>
    ))}
  </ul>
);
const ringsOf = (t: ThemeInfo) => (s: Step) => isDone(t, s);

export function Series({ id, step: raw }: { id: string; step: string }) {
  const t = themeById(id),
    step = +raw as Step;
  return t && STEPS[step] ? <Run t={t} step={step} /> : null;
}
function Run({ t, step }: { t: ThemeInfo; step: Step }) {
  const hear = (x: Expr) => {
    play(x.a, x.j);
  };
  return (
    <CardRun
      items={step === 1 ? t.p : shuffle(t.p)}
      ask={STEPS[step].ask}
      style={tint(t)}
      mark={doneKey(t, step)}
      hearFront={step === 2 ? hear : undefined}
      hearBack={step === 2 ? undefined : hear}
      card={(x, p) => <Flash x={x} step={step} {...p} />}
      end={(missed) => <SeriesEnd t={t} step={step} missed={missed} />}
    />
  );
}
function SeriesEnd({ t, step, missed }: { t: ThemeInfo; step: Step; missed: Expr[] }) {
  const nx = nextSeries();
  return (
    <RunEnd
      style={tint(t)}
      name={t.fr}
      total={t.p.length}
      missed={missed.length}
      praise={step === 3 ? 'Vous sauriez les dire sur place.' : 'Rien à reprendre.'}
      next={
        nx && {
          to: `#/serie/${nx.t.id}/${nx.step}`,
          label:
            nx.t === t
              ? `Étape suivante : ${STEPS[nx.step].name.toLowerCase()}`
              : `Thème suivant : ${nx.t.fr.toLowerCase()}`,
        }
      }
    >
      <List xs={missed} />
    </RunEnd>
  );
}

/** The day's series. */
export function Pile() {
  const nx = nextSeries();
  if (!nx) return null;
  const { t, step } = nx,
    x = t.p.find((p) => !cards.has(p.key)) ?? t.p[0];
  return (
    <CardPile
      style={tint(t)}
      seal={t.c}
      title={t.fr}
      done={ringsOf(t)}
      step={step}
      to={`#/serie/${t.id}/${step}`}
      cta={`${STEPS[step].name} ${pl(t.p.length, 'carte')}`}
    >
      {step === 1 ? (
        <>
          <Big x={x} />
          {S.romaji && <Romaji>{x.ro}</Romaji>}
        </>
      ) : (
        <>
          <span className="font-jp text-5xl leading-[1.55] font-bold" lang="ja">
            {step === 2 ? '聞く' : '話す'}
          </span>
          <span className="px-14">
            <Romaji>{STEPS[step].how}</Romaji>
          </span>
        </>
      )}
    </CardPile>
  );
}

const LEVELS: [number, string][] = [
  [5, 'Pour commencer, N5'],
  [4, 'Au quotidien, N4'],
  [3, 'Plus à l’aise, N3'],
];
export function Expressions() {
  useStore();
  const all = D.themes.reduce((n, t) => n + t.p.length, 0),
    k = D.themes.reduce((n, t) => n + known(t), 0);
  return (
    <div className="page">
      <Top
        jp="会話"
        title="Expressions"
        sub={k ? `${k} sur ${all} apprises` : `${all} phrases prêtes à dire`}
        line={S.level}
      />
      <Kinds at="expressions" />
      <Pile />
      <SceneLink />
      {LEVELS.map(([l, name]) => (
        <section key={l} className="flex flex-col gap-4">
          <h2 className="mt-3 text-[22px] leading-tight font-bold">{name}</h2>
          <ul className="grid grid-cols-2 gap-2.5 min-[960px]:grid-cols-3">
            {D.themes
              .filter((t) => t.l === l)
              .map((t) => (
                <li key={t.id} style={tint(t)}>
                  <button
                    className="panel flex size-full min-h-[118px] flex-col gap-0.5 p-3.5 transition-transform duration-75 active:translate-y-[3px]"
                    onClick={() => go('#/expressions/' + t.id)}
                  >
                    <span className="flex w-full items-center gap-3">
                      <Seal c={t.c} />
                      <Rings done={ringsOf(t)} />
                    </span>
                    <b className="mt-auto pt-3 font-hd text-lg leading-tight font-bold">{t.fr}</b>
                    <J t={t.jp} mode="none" className="text-base leading-snug font-medium text-muted" />
                  </button>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
export function Theme({ id }: { id: string }) {
  useStore();
  const t = themeById(id),
    [quiz, setQuiz] = useState(false);
  if (!t) return null;
  if (quiz) return <Quiz t={t} close={() => setQuiz(false)} />;
  const nx = ALL_STEPS.find((s) => !isDone(t, s));
  return (
    <div className="page" style={tint(t)}>
      <Bar title={t.fr}>
        <span className="muted">
          {known(t)} / {t.p.length}
        </span>
      </Bar>
      <StepList steps={STEPS} done={ringsOf(t)} to={'#/serie/' + id} />
      <button className="cta" onClick={() => go(`#/serie/${id}/${nx ?? 3}`)}>
        {nx ? `${STEPS[nx].name} ${pl(t.p.length, 'carte')}` : 'Redire toute la série'}
      </button>
      <button className="ghostb" onClick={() => setQuiz(true)}>
        Quiz à choix
      </button>
      <h2>Les {t.p.length} expressions</h2>
      <List xs={t.p} />
    </div>
  );
}
export function Expression({ id, n }: { id: string; n: number }) {
  const t = themeById(id),
    i = n - 1,
    x = t?.p[i];
  if (!t || !x) return null;
  const to = (j: number) => location.replace(`#/expression/${id}/${j + 1}`);
  return (
    <div className="page l-K" style={tint(t)}>
      <Bar title={t.fr}>
        <span className="muted">
          {i + 1} / {t.p.length}
        </span>
        <Fav k={x.key} />
      </Bar>
      <Aids />
      <Phrase key={x.key} p={x}>
        <span className="mb-4 inline-block">
          <Politeness p={x.pol} />
        </span>
      </Phrase>
      <nav className="flex gap-2.5">
        <button className="ghostb" disabled={!i} onClick={() => to(i - 1)}>
          Précédente
        </button>
        <button className="ghostb" disabled={i === t.p.length - 1} onClick={() => to(i + 1)}>
          Suivante
        </button>
      </nav>
    </div>
  );
}
