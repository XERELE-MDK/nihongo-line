import { Fragment, useEffect, useRef, useState } from 'react';
import { canSay, play, stopAudio } from '../lib/audio.ts';
import { D, isExpr, isGrammar, isKana, isKanji, isRadicalCard, isWord, lineOf } from '../lib/data.ts';
import { dayOf, ivLabel, next } from '../lib/fsrs.ts';
import { KANJI_STEPS, RADICAL_STEPS, STEPS } from '../lib/series.ts';
import { cards, due, favs, misses, review, S, useStore } from '../lib/store.ts';
import type { Step } from '../lib/types.ts';
import { go, pl } from '../lib/util.ts';
import { Flash, type FlashHandle } from '../ui/Flash.tsx';
import { KanjiFlash, wordFor } from '../ui/KanjiFlash.tsx';
import { RadicalFlash } from '../ui/RadicalFlash.tsx';
import { Bubble, Fav, Icon, J, Kippu, RunBar, Say, Seal, Sign, Top } from '../ui/parts.tsx';
import { Aids } from '../ui/Show.tsx';

const dueNow = () => due().filter((k) => D.byKey.has(k));

export function ReviewHome() {
  useStore();
  const now = Date.now(),
    n = dueNow().length,
    today = dayOf(now),
    bad = [...misses.keys()].filter((k) => D.byKey.has(k)).length,
    all = [...cards.values()];
  const week = Array.from(
      { length: 7 },
      (_, i) =>
        all.filter((c) => {
          const d = dayOf(c.t) + c.iv - today;
          return i ? d === i : d <= 0;
        }).length,
    ),
    max = Math.max(1, ...week);
  const strong = all.filter((c) => c.s >= 21).length;
  const decks = [
    {
      id: 'erreurs',
      name: 'Mes erreurs',
      c: '誤',
      k: '',
      text: bad ? `${bad} à corriger` : 'Aucune erreur à corriger',
    },
    {
      id: 'favoris',
      name: 'Mes favoris',
      c: '愛',
      k: 'oral',
      text: favs.size ? `${favs.size} dans la liste` : 'Touchez l’étoile d’une expression pour la garder ici',
    },
  ];
  return (
    <div className="page">
      <Top jp="復習" title="Réviser" sub="Juste avant l’oubli" line={S.level} />
      {cards.size === 0 ? (
        <Bubble mood="sleep">
          <h2>Rien à revoir</h2>
          <p>Vos expressions et vos mots arriveront ici, puis reviendront juste avant que vous ne les oubliiez.</p>
          <button className="cta" onClick={() => go('#/expressions')}>
            Voir les expressions
          </button>
        </Bubble>
      ) : (
        <>
          {n ? (
            <section className="grid grid-cols-[1fr_auto] items-end gap-x-3 gap-y-1 rounded-[22px] bg-night px-[18px] pt-4 pb-[18px] text-[#FFF3DC] shadow-[0_5px_0_var(--nighte)]">
              <div>
                <b className="block font-hd text-[66px] leading-[.95] font-extrabold">{n}</b>
                <p className="text-lg leading-tight font-bold">{n > 1 ? 'cartes à revoir' : 'carte à revoir'}</p>
              </div>
              <Kippu s={104} />
              <button className="cta col-span-full mt-3.5" onClick={() => go('#/cartes')}>
                {n > 30 ? 'Réviser les 30 plus urgentes' : 'Commencer la révision'}
              </button>
            </section>
          ) : (
            <Bubble mood="sleep">
              <h2>Tout est à jour</h2>
              <p>Revenez demain, ou avancez dans le parcours.</p>
            </Bubble>
          )}
          <h2>Les sept prochains jours</h2>
          <div className="panel grid min-h-[150px] grid-cols-7 items-end gap-2 px-3 pt-3.5 pb-2.5">
            {week.map((v, i) => (
              <div key={i} className="flex flex-col items-center justify-end gap-1">
                <b className="text-[15px]">{v}</b>
                <i
                  className={`w-full rounded-[7px] ${i ? 'bg-gold' : 'bg-cta'}`}
                  style={{ height: Math.max(3, (v / max) * 84) }}
                />
                <small className="text-[13px] text-muted">
                  {i ? new Date(now + i * 864e5).toLocaleDateString('fr', { weekday: 'short' }) : 'auj.'}
                </small>
              </div>
            ))}
          </div>
          <h2>Votre mémoire</h2>
          <p>
            {pl(cards.size, 'carte')} en cours, dont {strong} bien {strong > 1 ? 'ancrées' : 'ancrée'} (plus de trois
            semaines).
          </p>
        </>
      )}
      {(cards.size > 0 || favs.size > 0) && (
        <>
          <h2>Séances à part</h2>
          <ul className="parts">
            {decks.map((d) => (
              <li key={d.id}>
                <button onClick={() => go('#/liste/' + d.id)}>
                  <Seal c={d.c} k={d.k} />
                  <span>
                    <b>{d.name}</b>
                    <small>{d.text}</small>
                  </span>
                  <Icon n="next" s={20} />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

const GRADES: [number, string, string][] = [
  [1, 'Oublié', 'border-bad'],
  [2, 'Difficile', 'border-rule'],
  [3, 'Su', 'border-good'],
  [4, 'Facile', 'border-rule'],
];
const BATCH = 30;
export function Cards() {
  const [q, setQ] = useState(() => dueNow().slice(0, BATCH)),
    [i, setI] = useState(0),
    [open, setOpen] = useState(false),
    [seen, setSeen] = useState({ n: 0, again: 0 }),
    card = useRef<FlashHandle>(null);
  const k = q[i],
    x = D.byKey.get(k),
    c = cards.get(k),
    visits = c?.n ?? 0;
  // An expression or a kanji turns up in a new form at each visit. A kanji has no voice of its own to listen to.
  const expr = x && isExpr(x) ? x : null,
    kanji = x && isKanji(x) ? x : null,
    rad = x && isRadicalCard(x) ? x : null,
    flash = expr ?? kanji ?? rad,
    turn = (1 + (visits % 3)) as Step,
    step: Step = kanji || rad ? turn : S.cards === 'listen' ? 2 : S.cards === 'read' ? 1 : turn;
  const listen = expr
    ? step === 2
    : !!x && isWord(x) && (S.cards === 'listen' || (S.cards === 'mix' && visits % 3 === 2));
  const example = x && isGrammar(x) ? x.e[visits % x.e.length] : null;
  const word = kanji && step === 2 ? wordFor(kanji) : null; // only the reading step says it aloud
  const voice =
    !x || isKanji(x)
      ? word && { a: word.a, t: word.kana }
      : isGrammar(x)
        ? { a: example!.a, t: example!.j }
        : { a: x.a, t: isKana(x) ? x.c : isRadicalCard(x) ? x.name : x.kana };
  const hear = () => {
    if (voice && canSay(voice.a)) play(voice.a, voice.t);
  };
  useEffect(() => {
    setOpen(false);
    scrollTo(0, 0);
    if (listen) hear();
    return stopAudio;
  }, [i]);
  if (!x)
    return (
      <div className="page lesson">
        <div className="stage arrive">
          <Bubble mood="happy">
            <h2>Révision terminée</h2>
            <p>
              {pl(seen.n, 'carte vue', 'cartes vues')}, {seen.again} à reprendre.
            </p>
          </Bubble>
        </div>
        <footer className="foot">
          <button className="cta" onClick={() => go('#/')}>
            Retour à l’accueil
          </button>
          {dueNow().length > 0 && (
            <button
              className="ghostb"
              onClick={() => {
                setQ(dueNow().slice(0, BATCH));
                setI(0);
                setSeen({ n: 0, again: 0 });
              }}
            >
              Continuer à réviser
            </button>
          )}
        </footer>
      </div>
    );
  const flip = () => {
    if (open) return setOpen(!flash);
    setOpen(true);
    if (!listen) hear();
  };
  const grade = (g: number) => {
    review(k, g);
    setSeen({ n: seen.n + 1, again: seen.again + +(g === 1) });
    if (g === 1) setQ([...q, k]);
    setI(i + 1);
  };
  const face = { open, onFlip: flip, onGrade: (ok: boolean) => grade(ok ? 3 : 1), ref: card };
  return (
    <div className="page lesson max-w-[560px]">
      <RunBar v={i / q.length} quit="Quitter la révision">
        <Fav k={k} />
      </RunBar>
      {flash ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <h1 className="ask">{(kanji ? KANJI_STEPS : rad ? RADICAL_STEPS : STEPS)[step].ask}</h1>
            {(expr || (kanji && step !== 3)) && <Aids />}
          </div>
          <Fragment key={i}>
            {expr ? (
              <Flash x={expr} step={step} {...face} />
            ) : kanji ? (
              <KanjiFlash x={kanji} step={step} {...face} />
            ) : (
              <RadicalFlash x={rad!} step={step} {...face} />
            )}
          </Fragment>
        </>
      ) : (
        <div
          className="stage"
          key={i}
          onClick={() => {
            if (!open) flip();
          }}
        >
          {isGrammar(x) && example ? (
            <>
              <h2 className="ask">{x.t}</h2>
              <div className="sentence">
                <J t={example.j} blank={open ? null : true} />
                <p>{example.f}</p>
              </div>
              {open && <p className="muted">{x.x}</p>}
            </>
          ) : listen && !open && voice ? (
            <>
              <h2 className="ask">Écoutez et retrouvez le sens</h2>
              <div className="hear">
                <Say big {...voice} />
              </div>
            </>
          ) : isKana(x) ? (
            <Sign line="K" jp={x.c} hide={!open} ro={x.ro}>
              {open && voice && (
                <div className="tools">
                  <Say big {...voice} />
                </div>
              )}
            </Sign>
          ) : (
            isWord(x) && (
              <Sign
                line={lineOf(x)}
                jp={x.jp}
                hide={!open}
                kana={x.kana !== x.jp && x.kana}
                ro={S.romaji && x.ro}
                fr={x.fr}
              >
                {open && voice && (
                  <div className="tools">
                    <Say big {...voice} />
                  </div>
                )}
              </Sign>
            )
          )}
        </div>
      )}
      <footer className="foot">
        {open ? (
          <div className="grid grid-cols-4 gap-2">
            {GRADES.map(([g, label, border]) => (
              <button
                key={g}
                className={`mb-1 min-h-16 rounded-[14px] border-2 bg-surface px-0.5 py-1.5 text-center shadow-edge ${border}`}
                onClick={() => grade(g)}
              >
                <b className="block text-[15px]">{label}</b>
                <small className="text-[13px] text-muted">{ivLabel(next(c, g, Date.now()).iv)}</small>
              </button>
            ))}
          </div>
        ) : (
          <button className="cta" onClick={flip}>
            Voir la réponse
          </button>
        )}
      </footer>
    </div>
  );
}
