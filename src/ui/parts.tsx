import { motion } from 'motion/react';
import { type ReactNode, type Ref } from 'react';
import { play } from '../lib/audio.ts';
import type { LineId } from '../lib/types.ts';
import { favourite, favs, useStore } from '../lib/store.ts';
import { back, toast } from '../lib/util.ts';
import { Icon } from './Icon.tsx';
import { Kippu } from './Scene.tsx';

export const IconButton = ({
  label,
  onClick,
  children,
  className = '',
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
  className?: string;
}) => (
  <button
    className={`relative -mr-2 -ml-3 grid size-12 flex-none place-items-center rounded-full ${className}`}
    aria-label={label}
    onClick={onClick}
  >
    {children}
  </button>
);

/** Plays a voice. A rate below 1 makes it the slow button. */
export function Say({
  a,
  t,
  rate,
  big,
  label = 'Écouter',
}: {
  a?: string;
  t: string;
  rate?: number;
  big?: boolean;
  label?: string;
}) {
  const look = big
    ? 'size-[66px] bg-gold text-[#33243A] shadow-[0_4px_0_#D99B12] active:translate-y-[3px] active:shadow-[0_1px_0_#D99B12]'
    : 'size-[46px] bg-soft';
  return (
    <button
      className={`grid flex-none place-items-center rounded-full ${look}`}
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation();
        play(a, t, rate);
      }}
    >
      {rate && rate < 1 ? <b className="text-base">Lent</b> : <Icon n="play" s={big ? 30 : 22} />}
    </button>
  );
}
/** The voice at normal speed, then slowly. */
export const Voices = ({ a, t }: { a?: string; t: string }) => (
  <div className="tools flex items-center justify-center gap-4">
    <Say big a={a} t={t} />
    <Say big a={a} t={t} rate={0.65} label="Écouter lentement" />
  </div>
);

export function Fav({ k }: { k: string }) {
  useStore();
  const on = favs.has(k);
  const toggle = () => {
    favourite(k, !on);
    toast(on ? 'Retiré de vos favoris.' : 'Ajouté à vos favoris.');
  };
  return (
    <button
      className={`-mr-2.5 grid size-12 flex-none place-items-center rounded-full ${on ? 'text-[#E0A000] [&_svg]:fill-gold' : ''}`}
      aria-pressed={on}
      aria-label={on ? 'Retirer des favoris' : 'Ajouter aux favoris'}
      onClick={toggle}
    >
      <Icon n="star" />
    </button>
  );
}

export const Badge = ({ line, n, sm }: { line: LineId; n?: number; sm?: boolean }) => (
  <span
    className={`l-${line} inline-flex flex-none items-center justify-center gap-[5px] bg-[var(--c)] pt-0.5 font-hd leading-none font-bold ${line === 'N3' ? 'text-[#33243A]' : 'text-white'} ${sm ? 'h-[26px] min-w-9 rounded-lg px-[7px] text-sm' : 'h-8 min-w-[42px] rounded-[10px] px-[9px] text-[15px]'}`}
  >
    <i className="not-italic">{line === 'K' ? 'か' : line}</i>
    {n != null && <b>{String(n).padStart(2, '0')}</b>}
  </span>
);

export const Bar = ({
  title,
  onBack = back,
  children,
}: {
  title: string;
  onBack?: () => void;
  children?: ReactNode;
}) => (
  <header className="bar">
    <IconButton label="Retour" onClick={onBack}>
      <Icon n="back" />
    </IconButton>
    <h1>{title}</h1>
    {children}
  </header>
);
/** Header of a lesson, a series or a review: leave, progress, then anything else. */
export const RunBar = ({ v, quit, children }: { v: number; quit: string; children?: ReactNode }) => (
  <header className="bar">
    <IconButton label={quit} onClick={() => history.back()}>
      <Icon n="close" />
    </IconButton>
    <Progress v={v} />
    {children}
  </header>
);
export const Progress = ({ v }: { v: number }) => (
  <div
    className="h-3.5 flex-1 overflow-hidden rounded-[7px] border-2 border-rule bg-soft"
    role="progressbar"
    aria-valuenow={Math.round(v * 100)}
    aria-valuemin={0}
    aria-valuemax={100}
  >
    <motion.i
      className="block h-full origin-left bg-[var(--c)]"
      initial={false}
      animate={{ scaleX: v }}
      transition={{ duration: 0.3 }}
    />
  </div>
);

/** Answer panel at the foot of a question. */
export const Feedback = ({
  ok,
  title = ok ? 'Exact !' : 'Pas encore',
  note,
  next = 'Continuer',
  onNext,
  btn,
}: {
  ok: boolean;
  title?: string;
  next?: string;
  note?: string | false;
  onNext: () => void;
  btn?: Ref<HTMLButtonElement>;
}) => (
  <motion.footer
    initial={{ y: 40 }}
    animate={{ y: 0 }}
    transition={{ duration: 0.18, ease: 'easeOut' }}
    className={`sticky bottom-0 -mx-[18px] -mb-[18px] flex flex-col gap-2.5 border-t-[3px] px-[18px] pt-3.5 pb-[calc(var(--bot)+14px)] ${ok ? 'border-goode bg-goodbg' : 'border-bade bg-badbg'}`}
  >
    <div className="-mt-1 flex items-center gap-3" role="status">
      <Kippu mood={ok ? 'happy' : 'sad'} s={62} />
      <div>
        <b className={`block font-hd text-[23px] leading-tight font-bold ${ok ? 'text-good' : 'text-bad'}`}>{title}</b>
        <p className="text-base leading-tight">
          {note || (ok ? 'Bien joué, on continue.' : 'La bonne réponse est affichée au-dessus.')}
        </p>
      </div>
    </div>
    <button className={`cta ${ok ? 'sure' : ''}`} ref={btn} onClick={onNext}>
      {next}
    </button>
  </motion.footer>
);

interface SignProps {
  line: LineId;
  jp: string;
  kana?: string | false;
  ro?: string | false;
  fr?: string | false;
  prev?: string;
  next?: string;
  hide?: boolean;
  size?: number;
  children?: ReactNode;
}
/** The station nameboard: kana, kanji, romaji, and the line band when it has neighbours. */
export const Sign = ({ line, jp, kana, ro, fr, prev, next, hide, size = jp.length, children }: SignProps) => (
  <div className={`sign l-${line}`}>
    {kana && (
      <div className="sign-kana" lang="ja">
        {hide ? '　' : kana}
      </div>
    )}
    <div className={`sign-jp ${size > 5 ? 'long' : ''} ${size > 9 ? 'xlong' : ''}`} lang="ja">
      {jp}
    </div>
    {!hide && ro && <div className="sign-ro">{ro}</div>}
    {(prev || next) && (
      <div className="band">
        <span>{prev}</span>
        <i></i>
        <span>{next}</span>
      </div>
    )}
    {!hide && fr && <div className="sign-fr">{fr}</div>}
    {children}
  </div>
);

interface ChoicesProps<T> {
  opts: T[];
  answer: T;
  picked: number | null;
  onPick: (i: number, ok: boolean) => void;
  render: (o: T) => ReactNode;
  jp?: boolean;
}
export const Choices = <T,>({ opts, answer, picked, onPick, render, jp }: ChoicesProps<T>) => (
  <div className="grid gap-3.5">
    {opts.map((o, i) => {
      const good = o === answer,
        look =
          picked == null
            ? 'border-rule bg-surface shadow-edge enabled:active:translate-y-1 enabled:active:shadow-press'
            : good
              ? 'border-good bg-goodbg shadow-[0_4px_0_var(--goode)]'
              : i === picked
                ? 'border-bad bg-badbg shadow-[0_4px_0_var(--bade)]'
                : 'border-rule bg-surface shadow-edge opacity-55';
      return (
        <button
          key={i}
          disabled={picked != null}
          className={`flex min-h-[60px] w-full items-center gap-3.5 rounded-2xl border-2 px-3.5 py-2.5 leading-snug font-bold transition-transform duration-75 ${jp ? 'text-xl' : 'text-lg'} ${look}`}
          onClick={() => onPick(i, good)}
        >
          <span className="grid size-[30px] flex-none place-items-center rounded-[9px] bg-soft font-hd text-[15px] text-ink">
            {i + 1}
          </span>
          <span className={`flex-1 ${jp ? 'font-jp' : ''}`}>{render(o)}</span>
          {picked != null && good && (
            <span className="text-good">
              <Icon n="check" s={20} />
            </span>
          )}
        </button>
      );
    })}
  </div>
);
export const Stamp = ({ jp, children }: { jp: string; children: ReactNode }) => (
  <motion.div
    initial={{ rotate: 4, scale: 1.9, opacity: 0 }}
    animate={{ rotate: -9, scale: 1, opacity: 1 }}
    transition={{ duration: 0.35, ease: 'easeIn' }}
    className="mx-auto my-1 grid size-[132px] place-content-center rounded-full border-6 border-double border-cta text-center font-jp text-[35px] leading-tight font-bold text-cta"
    lang="ja"
  >
    {jp}
    <small className="block font-hd text-sm font-bold" lang="fr">
      {children}
    </small>
  </motion.div>
);
export { Icon } from './Icon.tsx';
export { J } from './Japanese.tsx';
export { Bubble, Kippu, Noren, Scene, Seal, Top } from './Scene.tsx';
export { Pad, Strokes } from './Strokes.tsx';
