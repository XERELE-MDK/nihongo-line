import { animate, motion, useMotionValue, useTransform } from 'motion/react';
import { useEffect, useImperativeHandle, useRef, type CSSProperties, type ReactNode, type Ref } from 'react';
import { POLITENESS, tint } from '../lib/series.ts';
import { S } from '../lib/store.ts';
import type { Expr, Step } from '../lib/types.ts';
import { J, Kippu, Noren, Say, Seal, Voices } from './parts.tsx';

const SIZES: [number, string][] = [
  [5, 'text-[62px] max-[350px]:text-[50px]'],
  [8, 'text-[48px] max-[350px]:text-[38px]'],
  [12, 'text-[37px] max-[350px]:text-[31px]'],
  [18, 'text-[30px] max-[350px]:text-[26px]'],
  [99, 'text-[25px] max-[350px]:text-[22px]'],
];
/** The expression itself, as large as its length allows. */
export const Big = ({ x, all }: { x: Expr; all?: boolean }) => (
  <div
    className={`max-w-full font-jp leading-[1.55] font-bold text-balance [word-break:auto-phrase] ${SIZES.find(([n]) => x.jp.length < n)?.[1]}`}
  >
    <J t={x.j.replace(/。$/, '')} mode={all ? 'all' : undefined} />
  </div>
);
export const Romaji = ({ children }: { children: ReactNode }) => (
  <p className="font-hd text-xl leading-tight font-medium text-balance text-muted">{children}</p>
);
export const Politeness = ({ p }: { p: Expr['pol'] }) => (
  <span
    className={`inline-block rounded-[9px] px-[11px] py-[3px] text-[15px] font-bold ${p === 'T' ? 'bg-[#33244F] text-[#FFF3DC]' : p === 'F' ? 'bg-goldbg text-ink' : 'bg-soft text-ink'}`}
  >
    {POLITENESS[p]}
  </span>
);
/** When to say it, what to watch for, and what the other person answers. */
export const Use = ({ x, sit = true }: { x: Expr; sit?: boolean }) =>
  (sit || x.n || x.rep) && (
    <dl className="mt-1 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3.5 gap-y-2 self-stretch border-t-2 border-dashed border-rule pt-3.5 text-left text-base leading-snug [&_dt]:font-bold [&_dt]:text-muted">
      {sit && (
        <>
          <dt>Quand</dt>
          <dd>
            <J t={x.sit} mode="all" mix />
          </dd>
        </>
      )}
      {x.n && (
        <>
          <dt>À savoir</dt>
          <dd>
            <J t={x.n} mode="all" mix />
          </dd>
        </>
      )}
      {x.rep && (
        <>
          <dt>On répond</dt>
          <dd>
            <b className="block text-lg">
              <J t={x.rep[0]} mode="all" />
            </b>
            {x.rep[1]}
          </dd>
        </>
      )}
    </dl>
  );

const FACE =
  'absolute inset-0 flex flex-col overflow-x-hidden overflow-y-auto rounded-3xl border-2 border-rule bg-surface px-[18px] pt-[30px] pb-3.5 text-center shadow-[0_5px_0_var(--edge)] [backface-visibility:hidden] [-webkit-backface-visibility:hidden] max-[350px]:px-3.5';
const Face = ({
  seal,
  turned,
  off,
  corner,
  foot,
  children,
}: {
  seal: string;
  turned?: boolean;
  off: boolean;
  corner: ReactNode;
  foot?: string;
  children: ReactNode;
}) => (
  <section className={`${FACE} ${turned ? '[transform:rotateY(180deg)]' : ''}`} inert={off}>
    <Noren />
    <header className="flex items-center justify-between gap-2.5 text-base font-bold text-muted">
      <Seal c={seal} />
      {corner}
    </header>
    <div className="flex flex-1 flex-col items-center justify-center gap-3 py-2.5">{children}</div>
    {foot && <footer className="text-[15px] text-muted">{foot}</footer>}
  </section>
);
export const Ask = ({ children }: { children: ReactNode }) => (
  <p className="font-hd text-[19px] font-bold text-[var(--k)] dark:text-gold">{children}</p>
);
const MARK =
  'pointer-events-none absolute top-[26px] z-2 rounded-[14px] border-4 bg-surface px-4 pt-2.5 pb-[7px] font-hd text-[25px] leading-none font-extrabold';

/** Lets the buttons under the card send it away with the same movement as a finger. */
export interface FlashHandle {
  send: (known: boolean) => void;
}
/** What a series or a review hands to any kind of card. */
export interface FaceProps {
  open: boolean;
  onFlip: () => void;
  onGrade: (known: boolean) => void;
  ref?: Ref<FlashHandle>;
}
interface CardProps extends FaceProps {
  style: CSSProperties;
  seal: string;
  corner: ReactNode;
  backCorner: ReactNode;
  foot?: string;
  front: ReactNode;
  back: ReactNode;
}

/** One flashcard. Tap to turn it over; once turned, slide right when known, left to see it again. */
export function FlashCard({
  style,
  seal,
  corner,
  backCorner,
  foot = 'Touchez la carte pour la retourner',
  front,
  back,
  open,
  onFlip,
  onGrade,
  ref,
}: CardProps) {
  const dx = useMotionValue(0),
    rotate = useTransform(dx, (v) => v / 26),
    fade = useTransform(dx, [-420, -240, 240, 420], [0, 1, 1, 0]);
  const yes = useTransform(dx, [0, 90], [0, 1]),
    no = useTransform(dx, [-90, 0], [1, 0]);
  // Where the finger went down: a click further away ends a slide, it is not a tap. Drag callbacks run a frame late.
  const gone = useRef(false),
    from = useRef({ x: 0, y: 0 });
  const send = (known: boolean) => {
    if (gone.current) return;
    gone.current = true;
    animate(dx, known ? 430 : -430, { duration: 0.22, ease: 'easeIn' });
    setTimeout(() => onGrade(known), 210);
  };
  useImperativeHandle(ref, () => ({ send }));
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.target as Element).closest?.('button,a,input')) return;
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        onFlip();
      } else if (open && e.key === 'ArrowRight') send(true);
      else if (open && e.key === 'ArrowLeft') send(false);
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  });
  return (
    <motion.div
      className="relative min-h-[330px] flex-1 select-none"
      style={style}
      initial={{ y: 18, scale: 0.97, opacity: 0 }}
      animate={{ y: 0, scale: 1, opacity: 1 }}
      transition={{ duration: 0.24, ease: 'easeOut' }}
    >
      <i
        className="absolute inset-x-2.5 top-2.5 -bottom-2 rounded-3xl border-2 border-rule bg-surface shadow-[0_3px_0_var(--edge)]"
        aria-hidden
      />
      <motion.div
        className="flash absolute inset-0 cursor-pointer perspective-[1400px]"
        style={{ x: dx, rotate, opacity: fade }}
        drag={open ? 'x' : false}
        dragDirectionLock
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={1}
        dragMomentum={false}
        onPointerDown={(e) => {
          from.current = { x: e.clientX, y: e.clientY };
        }}
        onDragEnd={(_, info) => {
          if (Math.abs(info.offset.x) > 80 || Math.abs(info.velocity.x) > 600) send(info.offset.x > 0);
        }}
        onClick={(e) => {
          if (!gone.current && Math.hypot(e.clientX - from.current.x, e.clientY - from.current.y) < 10) onFlip();
        }}
      >
        <motion.div
          className="absolute inset-0 transform-3d"
          initial={false}
          animate={{ rotateY: open ? 180 : 0 }}
          transition={{ type: 'spring', stiffness: 190, damping: 23 }}
        >
          <Face seal={seal} off={open} corner={corner} foot={foot}>
            {front}
          </Face>
          <Face seal={seal} off={!open} turned corner={backCorner}>
            {back}
          </Face>
        </motion.div>
        <motion.i className={`${MARK} left-[18px] -rotate-9 text-good not-italic`} style={{ opacity: yes }} aria-hidden>
          Je sais
        </motion.i>
        <motion.i className={`${MARK} right-[18px] rotate-9 text-bad not-italic`} style={{ opacity: no }} aria-hidden>
          À revoir
        </motion.i>
      </motion.div>
    </motion.div>
  );
}

/** An expression: read, heard, or to be said in a situation. */
export function Flash({ x, step, ...card }: { x: Expr; step: Step } & FaceProps) {
  const front = {
    1: (
      <>
        <Big x={x} />
        {S.romaji && <Romaji>{x.ro}</Romaji>}
      </>
    ),
    2: (
      <>
        <Say big a={x.a} t={x.j} />
        <Ask>Qu’avez-vous entendu ?</Ask>
      </>
    ),
    3: (
      <>
        <Kippu s={92} />
        <p className="text-[22px] leading-snug font-bold text-balance">
          <J t={x.sit} mode="all" mix />
        </p>
        <p className="text-[19px] leading-tight font-bold text-balance text-muted">« {x.fr.replace(/[.]$/, '')} »</p>
        <Ask>Que dites-vous ?</Ask>
      </>
    ),
  }[step];
  return (
    <FlashCard
      {...card}
      style={tint(x.th)}
      seal={x.th.c}
      corner={x.th.fr}
      backCorner={<Politeness p={x.pol} />}
      front={front}
      back={
        <>
          <Big x={x} all />
          {S.romaji && <Romaji>{x.ro}</Romaji>}
          <p className="text-[25px] leading-tight font-bold text-balance">{x.fr}</p>
          <Voices a={x.a} t={x.j} />
          <Use x={x} sit={step !== 3} />
        </>
      }
    />
  );
}
