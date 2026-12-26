import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { play, stopAudio } from '../lib/audio.ts';
import {
  D,
  face,
  gloss,
  isExpr,
  isGrammar,
  isKana,
  isKanji,
  isRadicalCard,
  isWord,
  lineOf,
  PART,
  parts,
} from '../lib/data.ts';
import { answerKana, sameReading, toKana } from '../lib/kana.ts';
import { askAny, plan, type LessonStep, type Question } from '../lib/lesson.ts';
import { cards, done, favs, log, misses, practise, review, S, useStore } from '../lib/store.ts';
import type { Expr, Grammar, Item, KanjiInfo, LineId, Part, StationInfo, Word } from '../lib/types.ts';
import { go, pl, shuffle, toast } from '../lib/util.ts';
import { Shape } from '../ui/RadicalFlash.tsx';
import { Anatomy } from '../ui/Build.tsx';
import {
  Badge,
  Bar,
  Bubble,
  Choices,
  Fav,
  Feedback,
  Icon,
  J,
  RunBar,
  Say,
  Seal,
  Sign,
  Stamp,
  Strokes,
  Voices,
} from '../ui/parts.tsx';
import { Watch } from '../ui/Watch.tsx';
import { Example } from '../ui/WordFlash.tsx';
import { SEAL } from './Home.tsx';

const findStation = (id: string) => {
  const [line, n] = id.split('-');
  return D.lines[line as LineId]?.[+n - 1];
};
/** A list row for a word: voice, writing, reading, meaning. */
export const WordRow = ({ w, children }: { w: Word; children?: ReactNode }) => (
  <li>
    <Say a={w.a} t={w.kana} />
    <button className="wline" onClick={() => go('#/mot/' + w.id)}>
      <b lang="ja">{w.jp}</b>
      <span lang="ja">{w.jp !== w.kana ? w.kana : ''}</span>
      <small>{w.fr}</small>
    </button>
    {children}
  </li>
);
/** Fonts lack many shapes of radicals: those are drawn. */
const Written = ({ x }: { x: Item }) =>
  isRadicalCard(x) ? <Shape x={x} s={34} /> : <b lang={isGrammar(x) ? 'fr' : 'ja'}>{face(x)}</b>;
const ToRework = ({ xs }: { xs: Item[] }) => (
  <ul className="wl">
    {xs.map((x) => (
      <li key={x.key}>
        <Written x={x} /> <small>{gloss(x)}</small>
      </li>
    ))}
  </ul>
);

export function Station({ id }: { id: string }) {
  const st = findStation(id);
  useEffect(() => {
    if (!st) go('#/');
  }, [st]);
  if (!st) return null;
  const { line } = st,
    L = D.lines[line],
    ps = parts(st),
    nextPart = ps.find((p) => !done.has(`${id}/${p}`));
  const about: Record<Part, () => ReactNode> = {
    a: () => <span lang="ja">{st.c!.map((i) => D.kana[i].c).join('　')}</span>,
    w: () => pl(st.w!.length, 'mot'),
    k: () => <span lang="ja">{st.k!.join('　')}</span>,
    g: () => (D.byKey.get('g:' + st.g![0]) as Grammar).t,
  };
  return (
    <div className={`page l-${line}`}>
      <Bar title={st.fr}>
        <Badge line={line} n={st.i + 1} />
      </Bar>
      <Sign
        line={line}
        jp={st.jp}
        kana={st.kana}
        ro={S.romaji && st.ro}
        prev={L[st.i - 1]?.[S.romaji ? 'ro' : 'kana']}
        next={L[st.i + 1]?.[S.romaji ? 'ro' : 'kana']}
      />
      <ul className="parts">
        {ps.map((p) => {
          const ok = done.has(`${id}/${p}`);
          return (
            <li key={p}>
              <button className={ok ? 'ok' : ''} onClick={() => go(`#/lecon/${id}/${p}`)}>
                {ok ? (
                  <span className="tick">
                    <Icon n="check" s={24} />
                  </span>
                ) : (
                  <Seal {...SEAL[p]} />
                )}
                <span>
                  <b>{PART[p]}</b>
                  <small>{about[p]()}</small>
                </span>
                <Icon n="next" s={20} />
              </button>
            </li>
          );
        })}
      </ul>
      <button className="cta" onClick={() => go(`#/lecon/${id}/${nextPart ?? ps[0]}`)}>
        {nextPart ? `Commencer : ${PART[nextPart].toLowerCase()}` : 'Refaire la station'}
      </button>
      {!!st.w?.length && (
        <>
          <h2>Les mots de la station</h2>
          <ul className="wl">
            {st.w.map((i) => (
              <WordRow key={i} w={D.words[i]} />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

type Misses = Map<string, number>;
const missed = (miss: Misses) => [...miss].filter(([, n]) => n).map(([k]) => D.byKey.get(k)!);

export function Lesson({ id, part }: { id: string; part: string }) {
  const st = findStation(id);
  return st && parts(st).includes(part as Part) ? <StationLesson st={st} part={part as Part} /> : null;
}
function StationLesson({ st, part }: { st: StationInfo; part: Part }) {
  const [steps] = useState(() => plan(st, part));
  const finish = (miss: Misses) => {
    // First answers decide the first interval of each new card. Cards already in review keep their own schedule.
    for (const [k, bad] of miss)
      if (!cards.has(k)) review(k, bad ? 1 : 3);
      else if (bad) log({ k: 'p', c: k, g: 1, p: 1 });
    log({ k: 's', s: `${st.id}/${part}` });
  };
  return (
    <Run
      first={steps}
      lineFor={() => st.line}
      onEnd={finish}
      end={(miss) => <Arrived st={st} part={part} miss={miss} />}
    />
  );
}

interface RunProps {
  first: LessonStep[];
  lineFor: (s: LessonStep) => LineId;
  onAnswer?: (key: string, ok: boolean) => void;
  onEnd?: (miss: Misses) => void;
  end: (miss: Misses) => ReactNode;
}
type Pick = number | string | null;
/** Plays a list of steps. A missed question comes back at the end. */
function Run({ first, lineFor, onAnswer, onEnd, end }: RunProps) {
  const [steps, setSteps] = useState(first),
    [i, setI] = useState(0),
    [pick, setPick] = useState<Pick>(null),
    [right, setRight] = useState(false);
  const [miss] = useState<Misses>(() => new Map()),
    told = useRef(false),
    foot = useRef<HTMLButtonElement>(null);
  const s = steps.at(i),
    over = !s;
  useEffect(() => {
    if (!s) return;
    scrollTo(0, 0);
    if (s.t === 'word' || (s.t === 'q' && s.m === 'listen')) play(s.w.a, s.w.kana);
    if (s.t === 'kana' || (s.t === 'q' && s.m === 'hear')) play(s.k.a, s.k.c);
    return stopAudio;
  }, [i]);
  useEffect(() => {
    if (over) onEnd?.(miss);
  }, [over]);
  useEffect(() => {
    if (pick != null && s?.t === 'q' && s.m === 'type') foot.current?.focus();
  }, [pick]);
  if (!s) return end(miss);
  const onPick = (j: number | string, ok: boolean) => {
    if (s.t !== 'q') return;
    setPick(j);
    setRight(ok);
    if (!miss.has(s.key)) {
      miss.set(s.key, 0);
      onAnswer?.(s.key, ok);
    }
    if (!ok) {
      miss.set(s.key, miss.get(s.key)! + 1);
      setSteps([...steps, 'o' in s ? { ...s, o: shuffle(s.o) } : { ...s }]);
    }
    if ('w' in s && s.m !== 'listen') play(s.w.a, s.w.kana);
    else if (s.m === 'cloze') play(s.e.a, s.e.j);
    else if (s.m === 'kana') play(s.k.a, s.k.c);
  };
  const next = () => {
    setPick(null);
    setI(i + 1);
  }; // together, so no step ever sees the previous answer
  // A known item skips its questions; a first good review brings it back in three days as a check.
  const known = () => {
    if (!cards.has(s.key)) {
      review(s.key, 3);
      if (!told.current) toast('Questions passées. Une vérification viendra dans 3 jours.');
      told.current = true;
    }
    setSteps(steps.filter((x, j) => j <= i || x.key !== s.key));
    next();
  };
  const line = lineFor(s);
  return (
    <div className={`page lesson l-${line}`}>
      <RunBar v={i / steps.length} quit="Quitter la leçon">
        <Fav k={s.key} />
      </RunBar>
      <div className="stage" key={i}>
        <StepView s={s} line={line} pick={pick} onPick={onPick} />
      </div>
      {s.t === 'q' ? (
        pick != null && (
          <Feedback ok={right} btn={foot} onNext={next} note={!right && 'Cette question reviendra à la fin.'} />
        )
      ) : (
        <footer className="foot">
          <div className="row two">
            {s.t !== 'trace' && (
              <button className="ghostb" onClick={known}>
                Je connais déjà
              </button>
            )}
            <button className="cta" onClick={next}>
              {s.t === 'grammar' ? 'S’entraîner' : 'Continuer'}
            </button>
          </div>
        </footer>
      )}
    </div>
  );
}

interface Answering {
  line: LineId;
  pick: Pick;
  onPick: (j: number | string, ok: boolean) => void;
}
function StepView({ s, ...a }: Answering & { s: LessonStep }) {
  if (s.t === 'word') return <WordCard w={s.w} line={a.line} />;
  if (s.t === 'kana')
    return (
      <>
        <Sign line={a.line} jp={s.k.c} ro={s.k.ro}>
          <div className="tools">
            <Say big a={s.k.a} t={s.k.c} />
          </div>
        </Sign>
        {s.k.s.length === 1 && <Strokes paths={s.k.s[0]} trace />}
      </>
    );
  if (s.t === 'kanji') return <KanjiCard k={s.k} />;
  if (s.t === 'trace')
    return (
      <>
        <h2 className="ask">
          Tracez <span lang="ja">{s.k.c}</span>, {s.k.fr}
        </h2>
        <Strokes paths={s.k.s} trace />
      </>
    );
  if (s.t === 'grammar') return <GrammarCard g={s.g} />;
  return s.m === 'type' ? <Typed w={s.w} {...a} /> : <Choose s={s} {...a} />;
}
const WordCard = ({ w, line }: { w: Word; line: LineId }) => (
  <>
    <Sign line={line} jp={w.jp} kana={w.jp !== w.kana && w.kana} ro={S.romaji && w.ro} fr={w.fr}>
      <Voices a={w.a} t={w.kana} />
      {w.jp !== w.kana && (
        <div className="inside">
          {[...new Set(w.jp)]
            .filter((c) => D.kanji[c])
            .map((c) => (
              <span key={c}>
                <b lang="ja">{c}</b>
                {D.kanji[c].fr}
              </span>
            ))}
        </div>
      )}
    </Sign>
    <Example w={w} className="panel px-4 py-3" />
    {!!w.en && <English />}
  </>
);
export const English = () => (
  <p className="muted center">Traduction anglaise : ce mot manque au dictionnaire français.</p>
);

const ASK = {
  fr: 'Que veut dire ce mot ?',
  listen: 'Qu’avez-vous entendu ?',
  read: 'Comment se lit ce mot ?',
  kana: 'Quel est ce son ?',
  hear: 'Quel kana entendez-vous ?',
  kfr: 'Que veut dire ce kanji ?',
  rfr: 'Que veut dire ce radical ?',
  cloze: 'Complétez la phrase',
};
/** The kana appear on the sign while romaji is typed, so the field itself stays untouched by the app. */
function Typed({ w, pick, onPick, line }: Answering & { w: Word }) {
  const [v, setV] = useState(''),
    [hint, setHint] = useState(false),
    box = useRef<HTMLInputElement>(null);
  useEffect(() => {
    box.current?.focus();
  }, []);
  const check = (e: FormEvent) => {
    e.preventDefault();
    if (!v.trim()) return;
    const ok = sameReading(v, w.kana, w.ro);
    if (!ok && D.words.some((x) => x.jp === w.jp && x.key !== w.key && sameReading(v, x.kana, x.ro))) {
      setHint(true);
      setV('');
      box.current?.focus();
      return;
    }
    onPick(v, ok);
  };
  const answered = pick != null,
    typed = String(pick ?? '');
  return (
    <>
      <h2 className="ask">Écrivez la lecture de ce mot</h2>
      <Sign
        line={line}
        jp={w.jp}
        kana={answered ? w.kana : toKana(v) || '　'}
        ro={answered && S.romaji && w.ro}
        fr={(answered || hint) && w.fr}
      />
      {!answered ? (
        <form className="flex flex-col gap-2.5" onSubmit={check}>
          <input
            ref={box}
            className="search"
            value={v}
            placeholder="Par exemple : taberu"
            aria-label="Lecture en romaji ou en kana"
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="done"
            onChange={(e) => setV(e.target.value)}
          />
          {hint && <p role="status">Cette lecture existe aussi. Ici, écrivez l’autre.</p>}
          <button className="cta" disabled={!v.trim()}>
            Vérifier
          </button>
          <button type="button" className="ghostb" onClick={() => onPick('', false)}>
            Je ne sais pas
          </button>
        </form>
      ) : (
        typed &&
        !sameReading(typed, w.kana, w.ro) && (
          <p className="center text-lg">
            Vous avez écrit <b lang="ja">{answerKana(typed)}</b>.
          </p>
        )
      )}
    </>
  );
}
function Choose({ s, pick, onPick, line }: Answering & { s: Exclude<Question, { m: 'type' }> }) {
  const answered = pick != null,
    jp = s.m === 'read' || s.m === 'hear' || s.m === 'cloze',
    expr = s.key[0] === 'e';
  return (
    <>
      <h2 className="ask">{s.m === 'fr' && expr ? 'Que veut dire cette expression ?' : ASK[s.m]}</h2>
      {(s.m === 'fr' || s.m === 'read') && (
        <Sign
          line={line}
          jp={s.w.jp}
          size={expr ? s.w.jp.length + 3 : undefined}
          kana={answered && s.w.jp !== s.w.kana && s.w.kana}
          ro={answered && S.romaji && s.w.ro}
          fr={s.m === 'read' && answered && s.w.fr}
        />
      )}
      {s.m === 'listen' && (
        <div className="hear">
          <Voices a={s.w.a} t={s.w.kana} />
          {answered && <b lang="ja">{s.w.jp}</b>}
        </div>
      )}
      {s.m === 'hear' && (
        <div className="hear">
          <Say big a={s.k.a} t={s.k.c} />
        </div>
      )}
      {(s.m === 'kana' || s.m === 'kfr') && <Sign line={line} jp={s.k.c} />}
      {s.m === 'rfr' && (
        <div className="panel mx-auto grid size-[168px] place-items-center">
          <Shape x={s.r} s={124} className="stroke-ink" />
        </div>
      )}
      {s.m === 'cloze' && (
        <div className="sentence">
          <J t={s.e.j} blank={answered ? s.a : true} />
          <p>{s.e.f}</p>
        </div>
      )}
      <Choices
        opts={s.o}
        answer={s.a}
        picked={pick as number | null}
        onPick={onPick}
        jp={jp}
        render={(o) => (jp ? <J t={o} /> : o)}
      />
    </>
  );
}
export const KanjiCard = ({ k }: { k: KanjiInfo }) => (
  <div className="kcard">
    <h2 className="ask">
      <span lang="ja">{k.c}</span> {k.fr}
    </h2>
    <Strokes paths={k.s} />
    <dl className="reads">
      {k.on.length > 0 && (
        <>
          <dt>Lecture chinoise</dt>
          <dd lang="ja">{k.on.join('、')}</dd>
        </>
      )}
      {k.kun.length > 0 && (
        <>
          <dt>Lecture japonaise</dt>
          <dd lang="ja">{k.kun.join('、')}</dd>
        </>
      )}
    </dl>
    <Anatomy k={k} />
    {k.w.length > 0 && (
      <ul className="wl">
        {k.w.slice(0, 5).map((i) => (
          <WordRow key={i} w={D.words[i]} />
        ))}
      </ul>
    )}
  </div>
);
const GrammarCard = ({ g }: { g: Grammar }) => (
  <div className="gcard">
    <h2 className="ask">{g.t}</h2>
    <p className="pattern" lang="ja">
      {g.p}
    </p>
    <p>{g.x}</p>
    {g.e.map((e) => (
      <div className="sentence row" key={e.j}>
        <Say a={e.a} t={e.j} />
        <div>
          <J t={e.j} />
          <p>{e.f}</p>
        </div>
      </div>
    ))}
    <Watch on={g.id} />
  </div>
);

function Arrived({ st, part, miss }: { st: StationInfo; part: Part; miss: Misses }) {
  const bad = missed(miss),
    nextPart = parts(st).find((p) => !done.has(`${st.id}/${p}`)),
    after = D.lines[st.line][st.i + 1];
  return (
    <div className={`page lesson l-${st.line}`}>
      <div className="stage arrive">
        <Stamp jp="到着">{S.romaji ? st.ro : st.kana}</Stamp>
        <Bubble mood="happy">
          <h2>{bad.length ? 'Vous êtes arrivé !' : 'Trajet parfait !'}</h2>
          <p>
            {PART[part]} : partie terminée.{' '}
            {bad.length ? `${pl(bad.length, 'élément')} à retravailler.` : 'Première révision dans quelques jours.'}
          </p>
        </Bubble>
        {bad.length > 0 && (
          <>
            <h2>À retravailler</h2>
            <p className="muted">Ces éléments reviendront en premier dans vos révisions.</p>
            <ToRework xs={bad} />
          </>
        )}
      </div>
      <footer className="foot">
        {nextPart ? (
          <button className="cta" onClick={() => location.replace(`#/lecon/${st.id}/${nextPart}`)}>
            Continuer : {PART[nextPart].toLowerCase()}
          </button>
        ) : (
          after && (
            <button className="cta" onClick={() => location.replace('#/station/' + after.id)}>
              Station suivante : {after.fr}
            </button>
          )
        )}
        <button className="ghostb" onClick={() => go('#/')}>
          Retour à l’accueil
        </button>
      </footer>
    </div>
  );
}

// ---------- sessions apart from the schedule: mistakes and favourites
const DECK = {
  erreurs: {
    title: 'Mes erreurs',
    keys: () => [...misses.keys()],
    none: 'Aucune erreur à corriger. Les réponses manquées en leçon ou en révision arrivent ici.',
    how: 'Une bonne réponse retire l’élément de la liste.',
  },
  favoris: {
    title: 'Mes favoris',
    keys: () => [...favs].reverse(),
    none: 'Aucun favori. Touchez l’étoile d’une expression, d’un mot ou d’un kanji pour le garder ici.',
    how: 'Touchez l’étoile pour retirer un élément.',
  },
};
const deckOf = (kind: string) => DECK[kind as keyof typeof DECK] ?? DECK.erreurs;
const itemsOf = (kind: string) =>
  deckOf(kind)
    .keys()
    .map((k) => D.byKey.get(k))
    .filter((x): x is Item => !!x);
const SIZE = 20;
const pageOf = (x: Item) =>
  isExpr(x)
    ? `#/expression/${x.th.id}/${x.i + 1}`
    : isWord(x)
      ? '#/mot/' + x.id
      : isKanji(x)
        ? '#/kanji/' + x.c
        : isRadicalCard(x)
          ? '#/radical/' + x.n
          : null;
const spoken = (x: Item): x is Word | Expr => isWord(x) || isExpr(x);

/** A list row for anything to remember: voice, writing, reading, meaning. */
export function ItemRow({ x, children }: { x: Item; children?: ReactNode }) {
  const to = pageOf(x);
  return (
    <li>
      {spoken(x) ? <Say a={x.a} t={x.kana} /> : isKana(x) && <Say a={x.a} t={x.c} />}
      <button className="wline" disabled={!to} onClick={() => to && go(to)}>
        <Written x={x} />
        <span lang="ja">{spoken(x) && x.kana !== x.jp ? x.kana : ''}</span>
        <small>{gloss(x)}</small>
      </button>
      {children}
    </li>
  );
}
export function Deck({ kind }: { kind: string }) {
  useStore();
  const d = deckOf(kind),
    xs = itemsOf(kind);
  return (
    <div className="page">
      <Bar title={d.title} />
      {!xs.length ? (
        <>
          <Bubble mood="happy">
            <p>{d.none}</p>
          </Bubble>
          <button className="cta" onClick={() => go('#/')}>
            Retour à l’accueil
          </button>
        </>
      ) : (
        <>
          <button className="cta" onClick={() => go('#/seance/' + kind)}>
            {xs.length > SIZE ? `S’entraîner sur ${SIZE} éléments` : 'S’entraîner'}
          </button>
          <p className="muted">{d.how}</p>
          <ul className="wl">
            {xs.slice(0, 200).map((x) => (
              <ItemRow key={x.key} x={x}>
                <Fav k={x.key} />
              </ItemRow>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
export function Practice({ kind }: { kind: string }) {
  const [round, setRound] = useState(0);
  return <Session key={round} kind={kind} again={() => setRound(round + 1)} />;
}
function Session({ kind, again }: { kind: string; again: () => void }) {
  const [steps] = useState(() => {
    const xs = itemsOf(kind);
    return shuffle((kind === 'favoris' ? shuffle(xs) : xs).slice(0, SIZE)).map(askAny);
  });
  const end = (miss: Misses) => {
    const bad = missed(miss),
      left = itemsOf(kind).length;
    return (
      <div className="page lesson">
        <div className="stage arrive">
          <Bubble mood={bad.length ? 'calm' : 'happy'}>
            <h2>Séance terminée</h2>
            <p>{miss.size ? `${miss.size - bad.length} sur ${miss.size} du premier coup.` : 'Cette liste est vide.'}</p>
          </Bubble>
          {bad.length > 0 && (
            <>
              <h2>À retravailler</h2>
              <ToRework xs={bad} />
            </>
          )}
        </div>
        <footer className="foot">
          {left > 0 && (
            <button className="cta" onClick={again}>
              {kind === 'favoris' ? 'Refaire une séance' : `Reprendre les erreurs restantes (${left})`}
            </button>
          )}
          <button className={left ? 'ghostb' : 'cta'} onClick={() => location.replace('#/reviser')}>
            Retour aux révisions
          </button>
        </footer>
      </div>
    );
  };
  return <Run first={steps} lineFor={(s) => lineOf(D.byKey.get(s.key)!)} onAnswer={practise} end={end} />;
}
