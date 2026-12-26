import { motion } from 'motion/react';
import { Fragment, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { stopAudio } from '../lib/audio.ts';
import { ALL_STEPS, STEPS } from '../lib/series.ts';
import { cards, log, practise, review } from '../lib/store.ts';
import type { Step } from '../lib/types.ts';
import { go, pl } from '../lib/util.ts';
import type { FaceProps, FlashHandle } from './Flash.tsx';
import { Bubble, Fav, Icon, Kippu, Noren, RunBar, Seal, Stamp } from './parts.tsx';
import { Aids } from './Show.tsx';

type IsDone = (s: Step) => boolean;

/** Three rings, one per step; filled once the step is finished. */
export const Rings = ({ done, current }: { done: IsDone; current?: Step }) => (
  <span
    className="ml-auto flex flex-none gap-1.5"
    role="img"
    aria-label={`${pl(ALL_STEPS.filter(done).length, 'étape')} sur 3`}
  >
    {ALL_STEPS.map((s) => (
      <u
        key={s}
        className={`size-3.5 rounded-full border-3 border-[var(--k)] ${done(s) ? 'bg-[var(--k)]' : s === current ? '' : 'opacity-35'}`}
      />
    ))}
  </span>
);
/** The three steps of a theme or a deck, each one a way in. */
export const StepList = ({ steps, done, to }: { steps: typeof STEPS; done: IsDone; to: string }) => (
  <ul className="parts">
    {ALL_STEPS.map((s) => (
      <li key={s}>
        <button className={done(s) ? 'ok' : ''} onClick={() => go(`${to}/${s}`)}>
          {done(s) ? (
            <span className="tick">
              <Icon n="check" />
            </span>
          ) : (
            <Seal c={steps[s].seal} />
          )}
          <span>
            <b>{steps[s].name}</b>
            <small>{steps[s].how}</small>
          </span>
          <Icon n="next" s={20} />
        </button>
      </li>
    ))}
  </ul>
);

interface RunProps<X> {
  items: X[];
  ask: string;
  style: CSSProperties;
  /** False when no reading aid changes these cards. */
  aids?: boolean;
  /** Journal entry written once every card has been known. */
  mark: string;
  /** Drill cards: they are not items to remember, so they stay out of the reviews and favourites. */
  free?: boolean;
  /** Voice played when a card arrives, or when it is turned over. */
  hearFront?: (x: X) => void;
  hearBack?: (x: X) => void;
  card: (x: X, p: FaceProps) => ReactNode;
  end: (missed: X[]) => ReactNode;
}
/** Goes through a pile of cards; the ones not known come back at the end. */
export function CardRun<X extends { key: string }>({
  items,
  ask,
  style,
  mark,
  aids = true,
  free,
  hearFront,
  hearBack,
  card,
  end,
}: RunProps<X>) {
  const [queue, setQueue] = useState(items),
    [i, setI] = useState(0),
    [open, setOpen] = useState(false),
    [first] = useState(() => new Map<string, boolean>());
  const handle = useRef<FlashHandle>(null),
    x = queue.at(i),
    over = !x;
  useEffect(() => {
    scrollTo(0, 0);
    if (x) hearFront?.(x);
    return stopAudio;
  }, [i]);
  useEffect(() => {
    if (over) log({ k: 's', s: mark });
  }, [over]);
  if (!x) return end(items.filter((y) => first.get(y.key) === false));
  const flip = () => {
    if (!open) hearBack?.(x);
    setOpen(!open);
  };
  const grade = (ok: boolean) => {
    if (!first.has(x.key)) first.set(x.key, ok);
    if (!free) {
      if (cards.has(x.key)) practise(x.key, ok);
      else review(x.key, ok ? 3 : 1);
    }
    if (!ok) setQueue([...queue, x]);
    setOpen(false);
    setI(i + 1);
  };
  return (
    <div className="page lesson max-w-[560px]" style={style}>
      <RunBar v={i / queue.length} quit="Quitter la série">
        <small className="font-hd text-[15px] font-bold whitespace-nowrap text-muted">
          {i + 1} / {queue.length}
        </small>
        {!free && <Fav k={x.key} />}
      </RunBar>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h1 className="ask">{ask}</h1>
        {aids && <Aids />}
      </div>
      <Fragment key={i}>{card(x, { open, onFlip: flip, onGrade: grade, ref: handle })}</Fragment>
      <footer className="foot">
        {open ? (
          <div className="row two">
            <button className="ghostb border-bade text-bad" onClick={() => handle.current?.send(false)}>
              À revoir
            </button>
            <button className="cta sure" onClick={() => handle.current?.send(true)}>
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
interface EndProps {
  style: CSSProperties;
  name: string;
  total: number;
  missed: number;
  /** Said when nothing was missed. */
  praise: string;
  /** Said when some were. */
  later?: string;
  next?: { label: string; to: string };
  children: ReactNode;
}
export const RunEnd = ({ style, name, total, missed, praise, later, next, children }: EndProps) => (
  <div className="page lesson" style={style}>
    <div className="stage arrive">
      <Stamp jp={missed ? '到着' : '満点'}>{name}</Stamp>
      <Bubble mood="happy">
        <h2>
          {total - missed} sur {total} du premier coup
        </h2>
        <p>{missed ? (later ?? 'Les autres reviendront vite dans vos révisions.') : praise}</p>
      </Bubble>
      {missed > 0 && (
        <>
          <h2>À retravailler</h2>
          {children}
        </>
      )}
    </div>
    <footer className="foot">
      {next && (
        <button className="cta" onClick={() => location.replace(next.to)}>
          {next.label}
        </button>
      )}
      <button className={next ? 'ghostb' : 'cta'} onClick={() => go('#/')}>
        Retour à l’accueil
      </button>
    </footer>
  </div>
);

interface PileProps {
  style: CSSProperties;
  seal: string;
  title: string;
  /** The three passes, when the series has them. */
  done?: IsDone;
  step?: Step;
  cta: string;
  to: string;
  children: ReactNode;
}
/** The next series, shown as a real pile of cards with its first card on top. */
export function CardPile({ style, seal, title, done, step, cta, to, children }: PileProps) {
  const start = () => go(to),
    under = 'absolute inset-0 rounded-3xl border-2 border-rule bg-surface';
  return (
    <section className="flex flex-col gap-[22px]" style={style}>
      <motion.button
        className="relative block w-full"
        onClick={start}
        aria-label={`Commencer la série ${title}`}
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
            <Seal c={seal} />
            <b className="flex-1 text-left font-hd text-xl leading-tight font-bold">{title}</b>
            {done && <Rings done={done} current={step} />}
          </span>
          <span className="my-auto flex flex-col items-center gap-0.5">{children}</span>
          <span className="absolute right-1 -bottom-2.5">
            <Kippu s={64} />
          </span>
        </motion.span>
      </motion.button>
      <button className="cta" onClick={start}>
        {cta}
      </button>
    </section>
  );
}
/** The kinds of flashcards share one tab. */
export const Kinds = ({ at }: { at: 'expressions' | 'mots' | 'kana' | 'kanjis' | 'verbes' }) => (
  <nav className="seg fit kinds" aria-label="Type de cartes">
    {(
      [
        ['expressions', 'Expressions'],
        ['mots', 'Mots'],
        ['kana', 'Kana'],
        ['kanjis', 'Kanji'],
        ['verbes', 'Verbes'],
      ] as const
    ).map(([k, label]) => (
      <button key={k} role="radio" aria-checked={at === k} onClick={() => location.replace('#/' + k)}>
        {label}
      </button>
    ))}
  </nav>
);
