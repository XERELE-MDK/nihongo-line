import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { play, stopAudio } from '../lib/audio.ts';
import { D } from '../lib/data.ts';
import { ALL_STEPS, doneKey, isDone, known, nextSeries, STEPS, stepsDone, themeById, tint } from '../lib/series.ts';
import { cards, log, practise, review, S, useStore } from '../lib/store.ts';
import type { Expr, Step, Theme as ThemeInfo } from '../lib/types.ts';
import { go, pl, shuffle } from '../lib/util.ts';
import { Big, Flash, Politeness, Romaji, type FlashHandle } from '../ui/Flash.tsx';
import { Bar, Bubble, Fav, Icon, J, Kippu, Noren, RunBar, Say, Seal, Stamp, Top } from '../ui/parts.tsx';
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
/** Three rings, one per step; filled once the step is finished. */
const Dots = ({ t, current }: { t: ThemeInfo; current?: Step }) => (
  <span className="ml-auto flex gap-1.5" role="img" aria-label={`${pl(stepsDone(t), 'étape')} sur 3`}>
    {ALL_STEPS.map((s) => (
      <u
        key={s}
        className={`size-3.5 rounded-full border-3 border-[var(--k)] ${isDone(t, s) ? 'bg-[var(--k)]' : s === current ? '' : 'opacity-35'}`}
      />
    ))}
  </span>
);

export function Series({ id, step: raw }: { id: string; step: string }) {
  const t = themeById(id),
    step = +raw as Step;
  return t && STEPS[step] ? <Run t={t} step={step} /> : null;
}
function Run({ t, step }: { t: ThemeInfo; step: Step }) {
  const [queue, setQueue] = useState(() => (step === 1 ? t.p : shuffle(t.p))),
    [i, setI] = useState(0),
    [open, setOpen] = useState(false),
    [first] = useState(() => new Map<string, boolean>());
  const card = useRef<FlashHandle>(null),
    x = queue.at(i),
    end = !x;
  useEffect(() => {
    scrollTo(0, 0);
    if (x && step === 2) play(x.a, x.j);
    return stopAudio;
  }, [i]);
  useEffect(() => {
    if (end) log({ k: 's', s: doneKey(t, step) });
  }, [end]);
  if (!x) return <SeriesEnd t={t} step={step} first={first} />;
  const flip = () => {
    if (!open && step !== 2) play(x.a, x.j);
    setOpen(!open);
  };
  const grade = (ok: boolean) => {
    if (!first.has(x.key)) first.set(x.key, ok);
    if (cards.has(x.key)) practise(x.key, ok);
    else review(x.key, ok ? 3 : 1);
    if (!ok) setQueue([...queue, x]);
    setOpen(false);
    setI(i + 1);
  };
  return (
    <div className="page lesson max-w-[560px]" style={tint(t)}>
      <RunBar v={i / queue.length} quit="Quitter la série">
        <small className="font-hd text-[15px] font-bold whitespace-nowrap text-muted">
          {i + 1} / {queue.length}
        </small>
        <Fav k={x.key} />
      </RunBar>
      <h1 className="ask">{STEPS[step].ask}</h1>
      <Flash key={i} ref={card} x={x} step={step} open={open} onFlip={flip} onGrade={grade} />
      <footer className="foot">
        {open ? (
          <div className="row two">
            <button className="ghostb border-bade text-bad" onClick={() => card.current?.send(false)}>
              À revoir
            </button>
            <button className="cta sure" onClick={() => card.current?.send(true)}>
              Je sais
            </button>
          </div>
        ) : (
          <button className="cta" onClick={flip}>
            Retourner la carte
          </button>
        )}
      </footer>
    </div>
  );
}
function SeriesEnd({ t, step, first }: { t: ThemeInfo; step: Step; first: Map<string, boolean> }) {
  const bad = t.p.filter((x) => first.get(x.key) === false),
    nx = nextSeries();
  return (
    <div className="page lesson" style={tint(t)}>
      <div className="stage arrive">
        <Stamp jp={bad.length ? '到着' : '満点'}>{t.fr}</Stamp>
        <Bubble mood="happy">
          <h2>
            {t.p.length - bad.length} sur {t.p.length} du premier coup
          </h2>
          <p>
            {bad.length
              ? 'Les autres reviendront vite dans vos révisions.'
              : step === 3
                ? 'Vous sauriez les dire sur place.'
                : 'Rien à reprendre.'}
          </p>
        </Bubble>
        {bad.length > 0 && (
          <>
            <h2>À retravailler</h2>
            <List xs={bad} />
          </>
        )}
      </div>
      <footer className="foot">
        {nx && (
          <button className="cta" onClick={() => location.replace(`#/serie/${nx.t.id}/${nx.step}`)}>
            {nx.t === t
              ? `Étape suivante : ${STEPS[nx.step].name.toLowerCase()}`
              : `Thème suivant : ${nx.t.fr.toLowerCase()}`}
          </button>
        )}
        <button className={nx ? 'ghostb' : 'cta'} onClick={() => go('#/')}>
          Retour à l’accueil
        </button>
      </footer>
    </div>
  );
}

/** The day's series, shown as a real pile of cards with its first card on top. */
export function Pile() {
  const nx = nextSeries();
  if (!nx) return null;
  const { t, step } = nx,
    x = t.p.find((p) => !cards.has(p.key)) ?? t.p[0],
    start = () => go(`#/serie/${t.id}/${step}`);
  const under = 'absolute inset-0 rounded-3xl border-2 border-rule bg-surface';
  return (
    <section className="flex flex-col gap-[22px]" style={tint(t)}>
      <motion.button
        className="relative block w-full"
        onClick={start}
        aria-label={`Commencer la série ${t.fr}`}
        initial="rest"
        animate="rest"
        whileHover="fan"
        whileTap="press"
      >
        <motion.i className={under} variants={{ rest: { rotate: 2.2 }, fan: { rotate: 4 }, press: { rotate: 1 } }} />
        <motion.i
          className={under}
          variants={{ rest: { rotate: -1.6 }, fan: { rotate: -3 }, press: { rotate: -0.6 } }}
        />
        <motion.span
          className="relative flex min-h-[216px] flex-col items-center gap-0.5 overflow-hidden rounded-3xl border-2 border-rule bg-surface px-4 pt-7 pb-[22px] text-center shadow-[0_5px_0_var(--edge)]"
          variants={{ rest: { y: 0 }, fan: { y: -2 }, press: { y: 4 } }}
        >
          <Noren />
          <span className="flex w-full items-center gap-3">
            <Seal c={t.c} />
            <b className="flex-1 text-left font-hd text-xl leading-tight font-bold">{t.fr}</b>
            <Dots t={t} current={step} />
          </span>
          <span className="my-auto flex flex-col items-center gap-0.5">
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
          </span>
          <span className="absolute right-1 -bottom-2.5">
            <Kippu s={64} />
          </span>
        </motion.span>
      </motion.button>
      <button className="cta" onClick={start}>
        {STEPS[step].name} {pl(t.p.length, 'carte')}
      </button>
    </section>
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
      <Pile />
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
                      <Dots t={t} />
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
      <ul className="parts">
        {ALL_STEPS.map((s) => (
          <li key={s}>
            <button className={isDone(t, s) ? 'ok' : ''} onClick={() => go(`#/serie/${id}/${s}`)}>
              {isDone(t, s) ? (
                <span className="tick">
                  <Icon n="check" />
                </span>
              ) : (
                <Seal c={STEPS[s].seal} />
              )}
              <span>
                <b>{STEPS[s].name}</b>
                <small>{STEPS[s].how}</small>
              </span>
              <Icon n="next" s={20} />
            </button>
          </li>
        ))}
      </ul>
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
