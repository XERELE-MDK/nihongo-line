import { AudioLines, Headphones, Mic, Pause, Play } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { play, stopAudio } from '../lib/audio.ts';
import { D } from '../lib/data.ts';
import { cards, done, heard, log, review, S, useStore } from '../lib/store.ts';
import type { ImmersionScene, Item, LineId, SceneLine } from '../lib/types.ts';
import { go, pl, shuffle, spell, toast } from '../lib/util.ts';
import { sceneTint, Theatre } from '../ui/Cast.tsx';
import { Badge, Bar, Bubble, Choices, Feedback, Icon, J, RunBar, Say, Seal, Stamp, Top } from '../ui/parts.tsx';
import { ItemRow } from './Lesson.tsx';
import { best, canListen, listen } from './Speak.tsx';

const seen = (s: ImmersionScene) => done.has('I-' + s.id);
const lineOf = (s: ImmersionScene) => `N${s.l}` as LineId;
/** Scenes stop at N3: harder levels start there. */
const myLevel = () => (S.level === 'K' ? 5 : Math.max(3, +S.level[1]));
/** The next scene to live: at the reader's level first, then easier ones, then harder ones. */
function nextScene() {
  const lv = myLevel(),
    far = ({ l }: ImmersionScene) => (l >= lv ? l - lv : 10 + lv - l);
  return D.scenes.filter((s) => !seen(s)).sort((a, b) => far(a) - far(b))[0] as ImmersionScene | undefined;
}

// ---------- ways in
const SceneCard = ({ s, label }: { s: ImmersionScene; label: string }) => (
  <button
    className="panel block w-full overflow-hidden transition-transform duration-75 active:translate-y-1 active:shadow-press"
    style={sceneTint(s)}
    onClick={() => go('#/immersion/' + s.id)}
  >
    <span className="-mb-4 block">
      <Theatre s={s} h={170} names={false} />
    </span>
    <span className="relative flex items-center gap-3 border-t-2 border-rule bg-surface px-4 py-3">
      <span className="min-w-0 flex-1">
        <small className="block text-[15px] text-muted">{label}</small>
        <b className="block text-[22px] leading-snug">
          <J t={s.jp} mode="all" />
        </b>
        <span className="block">{s.fr}</span>
      </span>
      <Badge line={lineOf(s)} sm />
      <Icon n="next" s={20} />
    </span>
  </button>
);
const Way = ({ about, ok }: { about: string; ok?: boolean }) => (
  <ul className="parts">
    <li>
      <button className={ok ? 'ok' : ''} onClick={() => go('#/immersion')}>
        <Seal c="浸" />
        <span>
          <b>Séances d’immersion</b>
          <small>{about}</small>
        </span>
        <Icon n="next" s={20} />
      </button>
    </li>
  </ul>
);
/** The day's scene, on the home page. */
export function NextScene() {
  const s = nextScene();
  return s ? (
    <SceneCard s={s} label="Immersion, tout en japonais" />
  ) : (
    <Way ok about="Toutes les scènes sont vues. Place au bain d’écoute." />
  );
}
/** The way into the scenes, from the expressions. */
export function SceneLink() {
  const n = D.scenes.filter(seen).length,
    all = D.scenes.length;
  return <Way about={n ? `${n} sur ${all} scènes vécues` : `Vivre ${all} scènes, tout en japonais`} />;
}

const LEVELS = ['N5', 'N4', 'N3'] as const;
function Choice<T extends string | number>({ v, set, o }: { v: T; set: (v: T) => void; o: [T, string][] }) {
  return (
    <div className="seg" role="radiogroup">
      {o.map(([x, name]) => (
        <button key={x} role="radio" aria-checked={v === x} onClick={() => set(x)}>
          {name}
        </button>
      ))}
    </div>
  );
}
export function Immersions() {
  useStore();
  const [l, setL] = useState<string>('N' + myLevel()),
    [min, setMin] = useState(10),
    s = nextScene();
  return (
    <div className="page">
      <Top
        jp="浸る"
        title="Immersion"
        sub={heard() ? `${spell(heard())} en japonais` : 'Une scène, une langue'}
        line={S.level}
      />
      <Bar title="Séances" />
      {s && <SceneCard s={s} label={D.scenes.some(seen) ? 'La suite' : 'Pour commencer'} />}
      <Bubble>
        <p>
          Écoutez, répondez, lisez, répétez, puis jouez votre rôle. Le français reste caché : appuyez sur l’œil pour un
          coup d’œil.
        </p>
      </Bubble>
      <h2>Bain d’écoute</h2>
      <p className="-mt-3 text-base text-muted">Des scènes à la suite, sans rien toucher.</p>
      <section className="paper">
        <Choice v={l} set={setL} o={LEVELS.map((x) => [x, x])} />
        <Choice
          v={min}
          set={setMin}
          o={[
            [10, '10 min'],
            [20, '20 min'],
            [30, '30 min'],
          ]}
        />
        <button className="cta" onClick={() => go(`#/immersion/bain/${l}-${min}`)}>
          <Headphones size={22} aria-hidden />
          Plonger {min} minutes
        </button>
      </section>
      {LEVELS.map((x) => (
        <section key={x} className="flex flex-col gap-4">
          <h2 className="mt-3 text-[22px] leading-tight font-bold">Scènes {x}</h2>
          <ul className="grid grid-cols-2 gap-2.5 min-[960px]:grid-cols-3">
            {D.scenes
              .filter((s) => lineOf(s) === x)
              .map((s) => (
                <li key={s.id} style={sceneTint(s)}>
                  <button
                    className={`panel flex size-full min-h-[128px] flex-col p-3 transition-transform duration-75 active:translate-y-[3px] ${seen(s) ? 'border-good bg-goodbg' : ''}`}
                    onClick={() => go('#/immersion/' + s.id)}
                  >
                    <span className="flex w-full items-center justify-between">
                      <Seal c={s.c} />
                      {seen(s) && (
                        <span className="text-good" role="img" aria-label="vue">
                          <Icon n="check" />
                        </span>
                      )}
                    </span>
                    <b className="mt-auto pt-2 text-[17px] leading-snug">
                      <J t={s.jp} mode="all" />
                    </b>
                    <small className="text-[15px] leading-tight text-muted">{s.fr}</small>
                  </button>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

// ---------- shared by a session and a bath
/** Seconds spent, without those during which it was stopped. */
class Stopwatch {
  private past = 0;
  private from: number | null = Date.now();
  start() {
    this.from ??= Date.now();
  }
  stop() {
    this.past = this.ms;
    this.from = null;
  }
  private get ms() {
    return this.past + (this.from === null ? 0 : Date.now() - this.from);
  }
  get seconds() {
    return Math.floor(this.ms / 1000);
  }
}
/** The screen stays lit, where the browser allows it. */
function useAwake() {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined,
      gone = false;
    const ask = async () => {
      if (document.hidden) return;
      const l = await navigator.wakeLock?.request('screen').catch(() => undefined);
      if (gone) l?.release();
      else lock = l;
    };
    ask();
    document.addEventListener('visibilitychange', ask);
    return () => {
      gone = true;
      lock?.release();
      document.removeEventListener('visibilitychange', ask);
    };
  }, []);
}
/** Numbers each reading aloud: a new one, or leaving the page, puts an end to the one before. */
function useRun() {
  const at = useRef(0);
  useEffect(
    () => () => {
      at.current++;
      stopAudio();
    },
    [],
  );
  return {
    begin: () => {
      const me = ++at.current;
      return () => me === at.current;
    },
    end: () => {
      at.current++;
      stopAudio();
    },
  };
}
const sleep = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

/** Shows the French only while it is pressed, and says when it was looked at. */
function Peek({ fr, onPeek }: { fr: string; onPeek: () => void }) {
  const [on, setOn] = useState(false),
    off = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(off.current), []);
  const show = () => {
      clearTimeout(off.current);
      if (!on) onPeek();
      setOn(true);
    },
    hide = () => {
      clearTimeout(off.current);
      off.current = setTimeout(() => setOn(false), 1400); // a short press still leaves the time to read
    };
  return (
    <button
      className={`flex min-h-[50px] w-full touch-manipulation items-center justify-center gap-2 rounded-full border-2 px-3.5 py-1.5 text-center text-base leading-tight font-bold select-none ${on ? 'border-gold bg-goldbg' : 'border-rule text-muted'}`}
      aria-label={on ? undefined : 'Coup d’œil en français'}
      onPointerDown={show}
      onPointerUp={hide}
      onPointerLeave={() => on && hide()}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        show();
        hide();
      }}
    >
      <Icon n={on ? 'show' : 'hide'} s={20} />
      <span aria-live="polite">{on ? fr : <J t="ちょっと見[み]る" mode="all" />}</span>
    </button>
  );
}
/** One line of the dialogue, on the side of the person who says it. */
function Said({
  s,
  x,
  on,
  hidden,
  big,
  onClick,
}: {
  s: ImmersionScene;
  x: SceneLine;
  on?: boolean;
  hidden?: boolean;
  big?: boolean;
  onClick?: () => void;
}) {
  const me = x.w === s.me,
    look = `block max-w-[88%] rounded-[18px] border-2 px-3.5 py-2 text-left ${me ? 'ml-auto' : 'mr-auto'} ${on ? 'border-gold bg-goldbg' : me ? 'border-rule bg-soft' : 'border-rule bg-surface'}`,
    text = (
      <>
        <small className={`block text-[13px] leading-snug font-bold ${me ? 'text-cta' : 'text-muted'}`}>
          <J t={s.who[x.w]} mode="none" />
        </small>
        <span className={`leading-relaxed ${big ? 'text-[25px]' : 'text-xl'}`}>
          {hidden ? '・・・' : <J t={x.j} />}
        </span>
      </>
    );
  const self = useRef<HTMLButtonElement>(null);
  // The page follows the voice down the dialogue.
  useEffect(() => {
    if (on) self.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [on]);
  return onClick ? (
    <button ref={self} className={`${look} shadow-[0_3px_0_var(--edge)]`} onClick={onClick}>
      {text}
    </button>
  ) : (
    <div className={look}>{text}</div>
  );
}
const Dots = ({ n, at }: { n: number; at: number }) => (
  <span className="flex justify-center gap-3" aria-hidden>
    {Array.from({ length: n }, (_, i) => (
      <i
        key={i}
        className={`h-[9px] rounded-full transition-[width] duration-150 ${i === at ? 'w-5' : 'w-[9px]'} ${i <= at ? 'bg-cta' : 'bg-rule'}`}
      />
    ))}
  </span>
);
const Two = ({ children }: { children: ReactNode }) => <div className="row two">{children}</div>;

// ---------- the session
const PHASES = [
  ['聴', '聞[き]く', '目[め]を閉[と]じて、聞[き]いてください。', 'La scène entière, sans texte'],
  ['答', '答[こた]える', '質問[しつもん]に答[こた]えてください。', 'Trois questions en japonais'],
  ['読', '読[よ]む', '読[よ]みながら、もう一度[いちど]聞[き]いてください。', 'Le dialogue, ligne par ligne'],
  ['真', 'まねする', '声[こえ]のあとに、同[おな]じように言[い]ってください。', 'La voix, puis vous'],
  ['話', '話[はな]す', '今度[こんど]は、あなたの番[ばん]です。', 'Le dialogue avec vous dedans'],
];
const END = PHASES.length;

export function Immersion({ id }: { id: string }) {
  const s = D.scenes.find((x) => x.id === id);
  return s ? <Session s={s} /> : <Immersions />;
}
function Session({ s }: { s: ImmersionScene }) {
  /** -1 before the start, then a phase, then END. */
  const [phase, setPhase] = useState(-1),
    /** Line being said, -1 for the sentence that sets the place. */
    [at, setAt] = useState(-1),
    [speaker, setSpeaker] = useState<string | null>(null),
    [playing, setPlaying] = useState(false),
    [turn, setTurn] = useState(false),
    [hide, setHide] = useState(false),
    [wait, setWait] = useState(0),
    [q, setQ] = useState(0),
    [pick, setPick] = useState<number | null>(null),
    [mic, setMic] = useState(false),
    [mine, setMine] = useState<{ text: string; pct: number } | null>(null),
    [opts] = useState(() => s.q.map((x) => shuffle(x.o))),
    [watch] = useState(() => new Stopwatch());
  const run = useRun(),
    /** How long each line lasts, once heard, then the glances and the right answers. */
    kept = useRef({ length: new Map<number, number>(), glances: 0, right: 0 }),
    n = s.t.length;
  useAwake();
  useEffect(() => {
    const move = () => (document.hidden ? watch.stop() : watch.start());
    document.addEventListener('visibilitychange', move);
    return () => document.removeEventListener('visibilitychange', move);
  }, []);
  useEffect(() => {
    scrollTo(0, 0);
  }, [phase, q]);

  const pause = () => {
    run.end();
    setPlaying(false);
    setSpeaker(null);
    setWait(0);
  };
  /** Says a line. False when something else took over, or when the voice could not be heard. */
  const say = async (i: number, on: () => boolean) => {
    if (!on()) return false;
    const x = s.t[i] as SceneLine | undefined,
      t = Date.now();
    setAt(i);
    setSpeaker(x?.w ?? '_');
    const whole = await play(x?.a ?? s.at.a, x?.j ?? s.at.j);
    if (!on()) return false;
    if (!whole) {
      pause();
      return false;
    }
    kept.current.length.set(i, Date.now() - t);
    setSpeaker(null);
    return true;
  };
  const rest = async (ms: number, on: () => boolean) => {
    await sleep(ms);
    return on();
  };
  const listenAll = async (from: number, then?: () => void) => {
    const on = run.begin();
    setPlaying(true);
    for (let i = from; i < n; i++) if (!(await say(i, on)) || !(await rest(i < 0 ? 900 : 450, on))) return;
    if (then) return then();
    setPlaying(false);
    setAt(n);
  };
  /** The voice, then silence to say it back, a little longer than the line itself. */
  const shadow = async (from: number) => {
    const on = run.begin();
    setPlaying(true);
    for (let i = from; i < n; i++) {
      if (!(await rest(250, on)) || !(await say(i, on))) return;
      const ms = Math.max(1600, kept.current.length.get(i)! * 1.35 + 500);
      setWait(ms);
      if (!(await rest(ms, on))) return;
      setWait(0);
    }
    to(4);
  };
  /** The other person speaks, then waits for the learner. */
  const act = async (from: number) => {
    const on = run.begin();
    setPlaying(true);
    setTurn(false);
    for (let i = from; i < n; i++) {
      if (s.t[i].w === s.me) {
        setAt(i);
        setTurn(true);
        setPlaying(false);
        setSpeaker(null);
        setMine(null);
        return;
      }
      if (!(await rest(300, on)) || !(await say(i, on))) return;
    }
    to(END);
  };
  /** After the learner's line: how it is said, then what follows. */
  const spoken = async () => {
    const on = run.begin();
    setTurn(false);
    setPlaying(true);
    if ((await say(at, on)) && (await rest(350, on))) act(at + 1);
  };
  const check = async () => {
    stopAudio();
    setMine(null);
    setMic(true);
    try {
      setMine(best(await listen(), s.t[at].j));
    } catch (e) {
      toast((e as Error).message);
    }
    setMic(false);
  };
  const ask = (i: number) => {
    play(s.q[i].a, s.q[i].j);
  };
  const to = (next: number) => {
    pause();
    setTurn(false);
    setAt(-1);
    setPhase(next);
    if (next === 0) listenAll(-1, () => to(1));
    if (next === 1) ask(0);
    if (next === 3) shadow(0);
    if (next === 4) act(0);
    if (next === END) {
      watch.stop();
      log({ k: 's', s: 'I-' + s.id, n: watch.seconds });
    }
  };

  if (phase < 0)
    return (
      <div className={`page l-${lineOf(s)}`} style={sceneTint(s)}>
        <Bar title={s.fr}>
          <Badge line={lineOf(s)} />
        </Bar>
        <Theatre s={s} />
        <h2 className="center text-[30px]!">
          <J t={s.jp} mode="all" />
        </h2>
        <p className="center">
          Votre rôle : <J t={s.who[s.me]} mode="all" className="text-lg font-bold" />
        </p>
        <ul className="panel divide-y-2 divide-dashed divide-rule">
          {PHASES.map(([seal, name, , about]) => (
            <li key={seal} className="flex items-center gap-3 px-3.5 py-2">
              <Seal c={seal} small />
              <span>
                <b className="block text-[17px] leading-snug">
                  <J t={name} mode="all" />
                </b>
                <small className="block text-[15px] leading-tight text-muted">{about}</small>
              </span>
            </li>
          ))}
        </ul>
        <p className="muted">Comptez cinq à huit minutes, au calme. À partir d’ici, tout est en japonais.</p>
        <button className="cta" onClick={() => to(0)}>
          Commencer
        </button>
      </div>
    );
  if (phase === END) return <End s={s} seconds={watch.seconds} {...kept.current} />;

  const now = s.t[at] as SceneLine | undefined,
    [seal, name, how] = PHASES[phase],
    part = phase === 1 ? q / s.q.length : Math.max(0, at) / n;
  const toggle = (resume: () => void, idle = 'つづける') => (
    <button className="ghostb" lang="ja" onClick={playing ? pause : resume}>
      {playing ? 'とめる' : idle}
    </button>
  );
  const onward = (label: string, next: number, look = 'cta') => (
    <button className={look} lang="ja" onClick={() => to(next)}>
      {label}
    </button>
  );
  return (
    <div className={`page lesson l-${lineOf(s)}`} style={sceneTint(s)}>
      <RunBar v={(phase + part) / END} quit="Quitter la séance" />
      <h1 className="flex items-center gap-2.5 text-xl font-bold">
        <Seal c={seal} small />
        <J t={name} mode="all" />
      </h1>
      <div className="stage" key={phase === 1 ? 'q' + q : phase}>
        <p className="text-lg leading-relaxed">
          <J t={how} mode="all" />
        </p>
        {phase === 0 && (
          <>
            <Theatre s={s} speaker={speaker} h={280} />
            <Dots n={n} at={at} />
          </>
        )}
        {phase === 1 && (
          <>
            <div className="panel flex items-center gap-3 p-3.5">
              <Say a={s.q[q].a} t={s.q[q].j} />
              <b className="text-[21px] leading-loose">
                <J t={s.q[q].j} />
              </b>
            </div>
            <Choices
              opts={opts[q]}
              answer={s.q[q].o[0]}
              picked={pick}
              onPick={(i, ok) => {
                setPick(i);
                if (ok) kept.current.right++;
              }}
              jp
              render={(o) => <J t={o} />}
            />
          </>
        )}
        {phase === 2 && (
          <div className="flex flex-col gap-2.5">
            {s.t.map((x, i) => (
              <Said
                key={i}
                s={s}
                x={x}
                on={i === at && !!speaker}
                onClick={() => {
                  setPlaying(false);
                  say(i, run.begin());
                }}
              />
            ))}
          </div>
        )}
        {phase === 3 && (
          <>
            <Theatre s={s} speaker={speaker} h={200} />
            {now && <Said s={s} x={now} on={!!speaker} big />}
            <div className="flex min-h-16 flex-col items-center gap-2.5 text-cta" aria-hidden>
              {wait > 0 && (
                <>
                  <AudioLines size={34} />
                  <i className="block h-[9px] w-full overflow-hidden rounded-full bg-soft">
                    <u className="drain block h-full bg-cta" style={{ animationDuration: wait + 'ms' }} />
                  </i>
                </>
              )}
            </div>
          </>
        )}
        {phase === 4 && (
          <>
            <Theatre s={s} speaker={turn ? s.me : speaker} h={200} />
            {now && <Said s={s} x={now} on big hidden={turn && hide} />}
            {turn && (
              <button className="link self-center" lang="ja" onClick={() => setHide(!hide)}>
                <Icon n={hide ? 'show' : 'hide'} s={20} />
                {hide ? '文を見る' : '文をかくす'}
              </button>
            )}
            {mine && (
              <div className="panel p-3.5" role="status" lang="ja">
                <b className="block text-xl">{mine.text}</b>
                {mine.pct >= 90
                  ? 'とてもよく分かりました。'
                  : mine.pct >= 60
                    ? 'だいたい分かりました。'
                    : 'もう一度言ってみてください。'}
              </div>
            )}
          </>
        )}
      </div>
      {phase !== 1 && (
        <footer className="foot">
          <Peek key={`${phase} ${at}`} fr={now?.f ?? s.at.f} onPeek={() => kept.current.glances++} />
          <Two>
            {phase === 0 && toggle(() => listenAll(at, () => to(1)))}
            {phase === 2 && toggle(() => listenAll(at >= n ? -1 : at), 'ぜんぶ聞く')}
            {phase === 3 && toggle(() => shadow(Math.max(0, at)))}
            {phase === 4 && !turn && toggle(() => act(Math.max(0, at)))}
            {phase < 4 && onward('つぎへ', phase + 1)}
            {phase === 4 && !turn && onward('終わる', END, 'ghostb')}
            {turn && (
              <>
                {canListen() && (
                  <button className="ghostb" lang="ja" disabled={mic} onClick={check}>
                    <Mic size={20} aria-hidden />
                    {mic ? '聞いています…' : '確認'}
                  </button>
                )}
                <button className="cta" lang="ja" disabled={mic} onClick={spoken}>
                  <Icon n="check" s={20} />
                  言いました
                </button>
              </>
            )}
          </Two>
        </footer>
      )}
      {phase === 1 && pick != null && (
        <Feedback
          ok={opts[q][pick] === s.q[q].o[0]}
          title={opts[q][pick] === s.q[q].o[0] ? 'せいかい！' : 'ざんねん！'}
          next="つぎへ"
          onNext={() => {
            setPick(null);
            if (q + 1 === s.q.length) return to(2);
            setQ(q + 1);
            ask(q + 1);
          }}
        />
      )}
    </div>
  );
}
/** Back in French: how long, how many glances, what to keep. */
function End({ s, seconds, glances, right }: { s: ImmersionScene; seconds: number; glances: number; right: number }) {
  useStore();
  const keep = s.k.map((k) => D.byKey.get(k)).filter(Boolean) as Item[],
    fresh = keep.filter((x) => !cards.has(x.key)),
    nx = nextScene();
  return (
    <div className="page lesson" style={sceneTint(s)}>
      <div className="stage arrive">
        <Stamp jp="おわり">Immersion</Stamp>
        <Bubble mood="happy">
          <h2>{spell(seconds)} en japonais</h2>
          <p>
            {right} {right > 1 ? 'bonnes réponses' : 'bonne réponse'} sur {s.q.length}.{' '}
            {glances
              ? `${pl(glances, 'coup')} d’œil au français : essayez avec moins la prochaine fois.`
              : 'Et sans un seul coup d’œil au français !'}
          </p>
        </Bubble>
        {!!keep.length && (
          <section className="flex flex-col gap-2">
            <h2 className="text-[22px] font-bold">À garder de cette scène</h2>
            {!fresh.length && <p className="muted">Tout est déjà dans vos révisions.</p>}
            <ul className="wl">
              {keep.map((x) => (
                <ItemRow key={x.key} x={x} />
              ))}
            </ul>
          </section>
        )}
        {!!fresh.length && (
          <button
            className="ghostb"
            onClick={() => {
              for (const x of fresh) review(x.key, 3);
              toast('Ajouté à vos révisions.');
            }}
          >
            Ajouter à mes révisions ({fresh.length})
          </button>
        )}
      </div>
      <footer className="foot">
        <button className="cta" onClick={() => location.replace('#/immersion' + (nx ? '/' + nx.id : ''))}>
          {nx ? `Scène suivante : ${nx.fr.toLowerCase()}` : 'Le bain d’écoute'}
        </button>
        <button className="ghostb" onClick={() => history.back()}>
          Terminer
        </button>
      </footer>
    </div>
  );
}

// ---------- listening bath
/** Scenes one after the other until time runs out, for listening while doing something else. `of`: N5-10. */
export function Bath({ of }: { of: string }) {
  const [l, min] = of.split('-') as [LineId, string],
    total = 60 * (+min || 10),
    list = D.scenes.filter((s) => lineOf(s) === l);
  const [queue] = useState(() => shuffle(list)),
    /** Scene and line. A ref leads: the reading goes on from one to the next without waiting for the screen. */
    [, redraw] = useState(0),
    here = useRef({ i: 0, at: -1 }),
    [speaker, setSpeaker] = useState<string | null>(null),
    [playing, setPlaying] = useState(true),
    [text, setText] = useState(false),
    [over, setOver] = useState(false),
    [watch] = useState(() => new Stopwatch()),
    logged = useRef(false),
    run = useRun();
  useAwake();
  const save = () => {
    if (logged.current) return;
    logged.current = true;
    log({ k: 's', s: 'I-bain', n: watch.seconds });
  };
  const sceneAt = (i: number) => {
    while (i >= queue.length) queue.push(...shuffle(list));
    return queue[i];
  };
  const pause = () => {
    run.end();
    watch.stop();
    setPlaying(false);
    setSpeaker(null);
  };
  const start = async () => {
    const on = run.begin(),
      p = here.current;
    watch.start();
    setPlaying(true);
    while (watch.seconds < total) {
      const s = sceneAt(p.i);
      for (; p.at < s.t.length; p.at++) {
        const x = s.t[p.at] as SceneLine | undefined;
        setSpeaker(x?.w ?? '_');
        const whole = await play(x?.a ?? s.at.a, x?.j ?? s.at.j);
        if (!on()) return;
        if (!whole) return pause();
        setSpeaker(null);
        await sleep(x ? 500 : 900);
        if (!on()) return;
      }
      await sleep(1600);
      if (!on()) return;
      p.i++;
      p.at = -1;
    }
    watch.stop();
    save();
    setOver(true);
  };
  const skip = () => {
    run.end();
    here.current.i++;
    here.current.at = -1;
    start();
  };
  useEffect(() => {
    if (!list.length) return go('#/immersion');
    start();
    const t = setInterval(() => redraw((n) => n + 1), 1000);
    return () => {
      clearInterval(t);
      if (watch.seconds >= 60) save(); // left early: what was heard still counts
    };
  }, []);
  if (!list.length) return null;
  if (over)
    return (
      <div className="page lesson">
        <div className="stage arrive">
          <Stamp jp="おわり">Bain d’écoute</Stamp>
          <Bubble mood="happy">
            <h2>{spell(watch.seconds)} en japonais</h2>
            <p>Les scènes déjà entendues deviennent plus claires à chaque passage.</p>
          </Bubble>
        </div>
        <footer className="foot">
          <button className="cta" onClick={() => history.back()}>
            Terminer
          </button>
        </footer>
      </div>
    );
  const { i, at } = here.current,
    s = sceneAt(i),
    left = Math.max(0, total - watch.seconds),
    x = s.t[at] as SceneLine | undefined;
  return (
    <div className={`page lesson l-${l}`} style={sceneTint(s)}>
      <RunBar v={1 - left / total} quit="Quitter le bain">
        <b className="font-hd text-xl font-bold tabular-nums">
          {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
        </b>
      </RunBar>
      <div className="stage" key={i}>
        <Theatre s={s} speaker={speaker} h={300} />
        <h1 className="center text-2xl font-bold">
          <J t={s.jp} mode="all" />
        </h1>
        <Dots n={s.t.length} at={at} />
        {text && x && <Said s={s} x={x} on big />}
      </div>
      <footer className="foot">
        <button className="link self-center" lang="ja" onClick={() => setText(!text)}>
          <Icon n={text ? 'hide' : 'show'} s={20} />
          {text ? '文をかくす' : '文を見る'}
        </button>
        <Two>
          <button className="ghostb" lang="ja" onClick={skip}>
            つぎの話
          </button>
          <button className="cta" lang="ja" onClick={playing ? pause : start}>
            {playing ? <Pause size={20} aria-hidden /> : <Play size={20} aria-hidden />}
            {playing ? 'とめる' : 'つづける'}
          </button>
        </Two>
      </footer>
    </div>
  );
}
