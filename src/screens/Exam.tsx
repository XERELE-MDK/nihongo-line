import { Fragment, useEffect, useRef, useState } from 'react';
import { audioBlob, hasAudio, play, stopAudio } from '../lib/audio.ts';
import { D, LV } from '../lib/data.ts';
import { exams, log, S, useStore } from '../lib/store.ts';
import type { LineId, Word } from '../lib/types.ts';
import { go, pl, sample, shuffle, toast } from '../lib/util.ts';
import { Bar, Icon, IconButton, J, Top } from '../ui/parts.tsx';

type Kind =
  | 'yomi'
  | 'kaki'
  | 'context'
  | 'synonym'
  | 'usage'
  | 'gram'
  | 'star'
  | 'cloze'
  | 'read'
  | 'task'
  | 'point'
  | 'say'
  | 'quick'
  | 'voc'
  | 'lis';
/** One exam question. o: options, a: right answer, au: voice, d: dialogue, p: pieces to order. */
interface Q {
  k: Kind;
  o: string[];
  a: string;
  f: string;
  q?: string;
  j?: string;
  x?: string;
  why?: string;
  text?: string;
  title?: string;
  tf?: string;
  n?: number | string;
  p?: string[];
  au?: string;
  d?: [string, string][];
  lines?: string[];
  w?: number;
  jp?: boolean;
}
interface Section {
  name: string;
  min: number;
  q: Q[];
}
/** A sitting. Keys of `ans` are section.question; a leading p marks a recording already played. */
interface Sitting {
  lv: LineId;
  kind: 'full' | 'quick' | 'voc';
  s: number;
  left: number;
  sec: Section[];
  ans: Record<string, number>;
  at: number;
}
type Mix = Record<string, number>;
type Outline = [string, number, Mix | null][];
interface TextBank {
  j: string;
  t: string;
  f: string;
  q: { q: string; f: string; o: string[] }[];
}
interface ListenBank {
  a: string;
  n?: string;
  d?: [string, string][];
  f: string;
  o: string[];
  c: number;
}
interface Score {
  ok: number;
  n: number;
  by: Partial<Record<Kind, [number, number]>>;
  bad: [number, number][];
  lang?: number;
  lis?: number;
  total?: number;
  need?: number;
  pass?: boolean;
}
const bank = <T,>(lv: LineId, type: string) => D.exams[lv][type] as unknown as T[];

const TYPE: Record<Kind, [string, string]> = {
  yomi: ['漢字読み', 'Lecture des kanji'],
  kaki: ['表記', 'Écriture en kanji'],
  context: ['文脈規定', 'Mot selon le contexte'],
  synonym: ['言い換え類義', 'Phrase équivalente'],
  usage: ['用法', 'Emploi du mot'],
  gram: ['文法形式', 'Forme grammaticale'],
  star: ['文の組み立て', 'Remettre dans l’ordre'],
  cloze: ['文章の文法', 'Grammaire d’un texte'],
  read: ['読解', 'Compréhension écrite'],
  task: ['課題理解', 'Comprendre la tâche'],
  point: ['ポイント理解', 'Saisir le point clé'],
  say: ['発話表現', 'Choisir quoi dire'],
  quick: ['即時応答', 'Répondre du tac au tac'],
  voc: ['語彙', 'Vocabulaire'],
  lis: ['聴解', 'Écoute'],
};
const DO: Partial<Record<Kind, string>> = {
  yomi: 'Comment se lit le mot souligné ?',
  kaki: 'Comment s’écrit le mot souligné ?',
  context: 'Quel mot complète la phrase ?',
  synonym: 'Quelle phrase a presque le même sens ?',
  usage: 'Dans quelle phrase ce mot est-il bien employé ?',
  gram: 'Quelle forme complète la phrase ?',
  star: 'Quel élément va à la place de l’étoile ?',
  cloze: 'Que mettre dans la case ?',
  task: 'Écoutez, puis répondez.',
  point: 'Écoutez, puis répondez.',
  say: 'Écoutez la situation et les trois propositions.',
  quick: 'Écoutez la phrase et les trois réponses.',
};
/** Sections, minutes and pass marks. Marks follow the official scale: total and per-section minimum. */
const FULL: Partial<Record<LineId, { sec: [string, number, Mix][]; pass: number }>> = {
  N5: {
    sec: [
      ['Vocabulaire', 15, { yomi: 7, kaki: 5, context: 6, synonym: 3 }],
      ['Grammaire et lecture', 30, { gram: 9, star: 4, cloze: 1, 'read-short': 2, 'read-mid': 1, 'read-info': 1 }],
      ['Écoute', 20, { task: 4, point: 4, say: 5, quick: 6 }],
    ],
    pass: 80,
  },
  N4: {
    sec: [
      ['Vocabulaire', 20, { yomi: 7, kaki: 5, context: 8, synonym: 4, usage: 4 }],
      ['Grammaire et lecture', 40, { gram: 13, star: 4, cloze: 1, 'read-short': 3, 'read-mid': 1, 'read-info': 1 }],
      ['Écoute', 25, { task: 4, point: 4, say: 5, quick: 6 }],
    ],
    pass: 90,
  },
};
const QUICK: Outline = [
  ['Test rapide', 10, { yomi: 3, kaki: 2, context: 3, gram: 4, star: 1, 'read-short': 1, quick: 2 }],
];

function questions(lv: LineId, type: string, n: number): Q[] {
  const fix = (q: Omit<Q, 'o' | 'a'>, o: string[]): Q => ({ ...q, o: shuffle(o), a: o[0] });
  if (type === 'gram')
    return sample(
      D.grammar.filter((g) => 'N' + g.l === lv),
      n,
    ).map((g) => {
      const e = sample(g.e, 1)[0],
        a = e.j.match(/\*(.+?)\*/)![1];
      return fix({ k: 'gram', j: e.j, f: e.f, why: g.x }, [a, ...e.d]);
    });
  if (type === 'star')
    return sample(bank<{ p: string[]; f: string }>(lv, 'star'), n).map((q): Q => {
      const m = q.p.slice(1, 5),
        o = shuffle(m);
      return { k: 'star', p: q.p, f: q.f, o, a: m[2] };
    });
  if (type === 'cloze' || type.startsWith('read'))
    return sample(bank<TextBank>(lv, type), n).flatMap((t) =>
      t.q.map((q, i) =>
        fix({ k: type === 'cloze' ? 'cloze' : 'read', text: t.j, title: t.t, tf: t.f, q: q.q, n: i + 1, f: q.f }, q.o),
      ),
    );
  if (['task', 'point', 'say', 'quick'].includes(type))
    return sample(bank<ListenBank>(lv, type), n).map((q): Q => ({
      k: type as Kind,
      au: q.a,
      n: q.n,
      d: q.d,
      f: q.f,
      o: type === 'say' || type === 'quick' ? ['1', '2', '3'] : q.o,
      a: type === 'say' || type === 'quick' ? String(q.c + 1) : q.o[q.c],
      lines: q.o,
    }));
  return sample(bank<{ q: string; f: string; x?: string; o: string[] }>(lv, type), n).map((q) =>
    fix({ k: type as Kind, q: q.q, f: q.f, x: q.x }, q.o),
  );
}
/** N3 to N1 have vocabulary only, so their test is built from the word list. */
function vocab(lv: LineId, n: number): Q[] {
  const pool = D.words.filter((w) => 'N' + w.l === lv && !w.en && !w.x),
    pick = sample(
      pool.filter((w) => w.jp !== w.kana),
      n,
    );
  const near = (w: Word, f: (x: Word) => string) =>
    [
      ...new Set(
        sample(pool, 200)
          .filter((x) => f(x) !== f(w))
          .sort((a, b) => Math.abs(f(a).length - f(w).length) - Math.abs(f(b).length - f(w).length))
          .map(f),
      ),
    ].slice(0, 3);
  return pick.map((w, i) => {
    const r = i % 2 === 1,
      f = r ? (x: Word) => x.kana : (x: Word) => x.fr;
    return { k: 'voc', q: w.jp, w: w.id, jp: r, a: f(w), o: shuffle([f(w), ...near(w, f)]), f: `${w.kana} : ${w.fr}` };
  });
}
const KEY = 'jap-exam',
  saved = (): Sitting | null => {
    try {
      return JSON.parse(localStorage.getItem(KEY) ?? 'null');
    } catch {
      return null;
    }
  };
const store = (x: Sitting | null) => (x ? localStorage.setItem(KEY, JSON.stringify(x)) : localStorage.removeItem(KEY));

export function ExamHome() {
  useStore();
  const lv = S.level === 'K' ? 'N5' : S.level,
    full = FULL[lv],
    cur = saved();
  const start = (kind: Sitting['kind']) => {
    const sec: Outline =
      kind === 'full' && full ? full.sec : kind === 'quick' ? QUICK : [['Vocabulaire et kanji', 10, null]];
    store({
      lv,
      kind,
      s: 0,
      left: sec[0][1] * 60,
      sec: sec.map(([name, min, mix]) => ({
        name,
        min,
        q: mix ? Object.entries(mix).flatMap(([t, n]) => questions(lv, t, n)) : vocab(lv, 20),
      })),
      ans: {},
      at: Date.now(),
    });
    go('#/epreuve');
  };
  const hist = exams
    .filter((e) => e.l === lv)
    .slice(-6)
    .reverse();
  return (
    <div className={'page l-' + lv}>
      <Top jp="試験" title="Examen" sub={'Niveau ' + lv} line={lv} />
      {cur && (
        <div className="resume">
          <p>
            <b>Épreuve {cur.lv} en pause.</b> Le chrono s’est arrêté avec elle.
          </p>
          <button className="cta" onClick={() => go('#/epreuve')}>
            Reprendre l’épreuve
          </button>
          <button
            className="ghostb"
            onClick={() => {
              store(null);
              go('#/examen?' + Date.now());
            }}
          >
            L’abandonner
          </button>
        </div>
      )}
      {full ? (
        <>
          <section className="paper">
            <h2>Examen blanc</h2>
            <p>Les trois sections du JLPT dans l’ordre, chronométrées. L’écoute ne passe qu’une fois.</p>
            <table>
              <tbody>
                {full.sec.map(([n, m, x]) => (
                  <tr key={n}>
                    <th>{n}</th>
                    <td>{m} min</td>
                    <td>{Object.keys(x).length} exercices</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <button className="cta" onClick={() => start('full')}>
              Commencer l’examen blanc
            </button>
          </section>
          <section className="paper">
            <h2>Test rapide</h2>
            <p>Une quinzaine de questions mélangées, en dix minutes.</p>
            <button className="ghostb" onClick={() => start('quick')}>
              Commencer le test rapide
            </button>
          </section>
        </>
      ) : (
        <section className="paper">
          <h2>Test de vocabulaire</h2>
          <p>Vingt mots du {lv}, lecture et sens, en dix minutes. L’examen blanc complet existe pour le N5 et le N4.</p>
          <button className="cta" onClick={() => start('voc')}>
            Commencer le test
          </button>
        </section>
      )}
      {hist.length > 0 && (
        <>
          <h2>Vos résultats</h2>
          <ul className="hist">
            {hist.map((e) => (
              <li key={e.id}>
                <span>{new Date(e.t).toLocaleDateString('fr', { day: 'numeric', month: 'long' })}</span>
                <b>{e.m === 'full' ? `${e.p} / 180` : `${e.ok} / ${e.n}`}</b>
                <small className={e.pass ? 'pass' : ''}>
                  {e.m === 'full' ? (e.pass ? 'Reçu' : 'Pas encore') : 'Test rapide'}
                </small>
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="muted">Questions originales écrites au format du JLPT. Ce ne sont pas des sujets officiels.</p>
    </div>
  );
}

export function Exam() {
  const [x, setX] = useState(saved),
    [i, setI] = useState(0),
    [grid, setGrid] = useState(false),
    [res, setRes] = useState<(Score & { x: Sitting }) | null>(null),
    ref = useRef(x);
  ref.current = x;
  const upd = (p: Partial<Sitting>) => {
    const v = { ...ref.current!, ...p };
    ref.current = v;
    store(v);
    setX(v);
  };
  const endSection = () => {
    const v = ref.current!;
    stopAudio();
    setGrid(false);
    if (v.s + 1 < v.sec.length) {
      upd({ s: v.s + 1, left: v.sec[v.s + 1].min * 60 });
      setI(0);
      return;
    }
    const r = score(v);
    store(null);
    log({
      k: 'x',
      l: v.lv,
      m: v.kind,
      ok: r.ok,
      n: r.n,
      p: r.total,
      pass: r.pass ? 1 : 0,
      by: r.by as Record<string, [number, number]>,
    });
    setRes({ ...r, x: v });
  };
  useEffect(() => {
    if (!x || res) return;
    const h = setInterval(() => {
      if (document.hidden) return;
      const l = ref.current!.left - 1;
      if (l <= 0) {
        toast('Temps écoulé pour cette section.');
        endSection();
      } else upd({ left: l });
    }, 1000);
    return () => clearInterval(h);
  }, [!!res]);
  useEffect(() => {
    if (!x) go('#/examen');
    return stopAudio;
  }, []);
  if (res) return <Result r={res} />;
  if (!x) return null;
  const sec = x.sec[x.s],
    q = sec.q[i],
    id = `${x.s}.${i}`,
    un = sec.q.filter((_, j) => x.ans[`${x.s}.${j}`] == null).length;
  return (
    <div className={'page exam l-' + x.lv}>
      <header className="bar">
        <IconButton label="Mettre en pause" onClick={() => go('#/examen')}>
          <Icon n="close" />
        </IconButton>
        <h1>{sec.name}</h1>
        <time className={x.left < 120 ? 'late' : ''}>
          {Math.floor(x.left / 60)}:{String(x.left % 60).padStart(2, '0')}
        </time>
      </header>
      <div className="stage" key={id}>
        <p className="qtype">
          <b lang="ja">{TYPE[q.k][0]}</b> {TYPE[q.k][1]}
        </p>
        <Ask
          q={q}
          lv={x.lv}
          played={x.ans['p' + id]}
          onPlayed={() => upd({ ans: { ...ref.current!.ans, ['p' + id]: 1 } })}
        />
        <div className="marks" role="radiogroup" aria-label="Réponses">
          {q.o.map((o, j) => (
            <button
              key={j}
              role="radio"
              aria-checked={x.ans[id] === j}
              onClick={() => upd({ ans: { ...ref.current!.ans, [id]: j } })}
            >
              <span className="oval">{j + 1}</span>
              {q.k !== 'say' && q.k !== 'quick' && <Opt q={q} o={o} lv={x.lv} />}
            </button>
          ))}
        </div>
      </div>
      {grid && (
        <div className="sheet-bg" onClick={() => setGrid(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <h2>Feuille de réponses</h2>
            <div className="omr">
              {sec.q.map((_, j) => (
                <button
                  key={j}
                  className={(x.ans[`${x.s}.${j}`] != null ? 'fill' : '') + (j === i ? ' cur' : '')}
                  onClick={() => {
                    stopAudio();
                    setI(j);
                    setGrid(false);
                  }}
                >
                  {j + 1}
                </button>
              ))}
            </div>
            <p className="muted">
              {un ? `${pl(un, 'question')} sans réponse.` : 'Toutes les questions ont une réponse.'}
            </p>
            <button className="cta" onClick={endSection}>
              {x.s + 1 < x.sec.length ? 'Rendre la section et passer à la suivante' : 'Rendre la copie'}
            </button>
          </div>
        </div>
      )}
      <footer className="foot nav">
        <button
          className="ghostb"
          disabled={!i}
          onClick={() => {
            stopAudio();
            setI(i - 1);
          }}
        >
          Précédent
        </button>
        <button className="omrb" onClick={() => setGrid(true)}>
          {i + 1} / {sec.q.length}
        </button>
        {i + 1 < sec.q.length ? (
          <button
            className="cta"
            onClick={() => {
              stopAudio();
              setI(i + 1);
            }}
          >
            Suivant
          </button>
        ) : (
          <button className="cta" onClick={() => setGrid(true)}>
            Terminer
          </button>
        )}
      </footer>
    </div>
  );
}
const Opt = ({ q, o, lv }: { q: Q; o: string; lv: LineId }) =>
  q.k === 'voc' && !q.jp ? (
    <span>{o}</span>
  ) : (
    <J t={o} mode={q.k === 'yomi' || q.k === 'kaki' ? 'none' : 'exam'} level={LV[lv]} />
  );
const NO_VOICE = 'Voix absente de cet appareil. Téléchargez les voix dans Profil.';
function Ask({
  q,
  lv,
  played,
  onPlayed,
  review,
}: {
  q: Q;
  lv: LineId;
  played?: number;
  onPlayed?: () => void;
  review?: boolean;
}) {
  const L = LV[lv],
    lis = q.au,
    [on, setOn] = useState(false);
  const hear = async () => {
    if (on) return;
    if (!hasAudio(q.au)) return toast(NO_VOICE);
    try {
      await audioBlob(q.au);
    } catch {
      return toast(NO_VOICE);
    }
    setOn(true);
    await play(q.au, '', 1);
    setOn(false);
    onPlayed?.();
  };
  const star = q.p && (
    <div className="sentence">
      <J t={q.p[0]} mode="exam" level={L} />{' '}
      {[0, 1, 2, 3].map((j) => (
        <Fragment key={j}>
          <span className="gap">{j === 2 ? '★' : ''}</span>{' '}
        </Fragment>
      ))}
      <J t={q.p[5]} mode="exam" level={L} />
    </div>
  );
  return (
    <>
      {q.text ? (
        <>
          <div className="reading">
            <h3>
              <J t={q.title ?? ''} mode="exam" level={L} />
            </h3>
            <J t={q.text} mode="exam" level={L} />
          </div>
          {q.k === 'cloze' ? (
            <h2 className="ask">
              Que mettre dans la case <span className="gapn">{q.n}</span> ?
            </h2>
          ) : (
            <h2 className="ask">
              <J t={q.q ?? ''} mode="exam" level={L} />
            </h2>
          )}
        </>
      ) : q.k === 'voc' ? (
        <>
          <h2 className="ask">{q.jp ? 'Comment se lit ce mot ?' : 'Que veut dire ce mot ?'}</h2>
          <div className="sentence center xl">
            <span lang="ja">{q.q}</span>
          </div>
        </>
      ) : (
        <>
          <h2 className="ask">{DO[q.k]}</h2>
          {lis ? (
            <div className="hear">
              <button
                className="say big"
                disabled={!review && (!!played || on)}
                aria-label="Lancer l’écoute"
                onClick={hear}
              >
                <Icon n="play" s={30} />
              </button>
              <p>
                {on
                  ? 'Écoute en cours'
                  : played && !review
                    ? 'Écoute terminée'
                    : review
                      ? 'Réécouter'
                      : 'Une seule écoute, comme à l’examen'}
              </p>
            </div>
          ) : (
            star || (
              <div className="sentence">
                <J t={q.q || q.j || ''} blank={q.j ? true : null} mode="exam" level={L} />
              </div>
            )
          )}
        </>
      )}
    </>
  );
}
function score(v: Sitting): Score {
  let ok = 0,
    n = 0;
  const by: Score['by'] = {},
    bad: Score['bad'] = [],
    sec = v.sec.map(() => [0, 0]);
  v.sec.forEach((s, a) =>
    s.q.forEach((q, b) => {
      const good = +(q.o[v.ans[`${a}.${b}`]] === q.a);
      n++;
      ok += good;
      sec[a][0] += good;
      sec[a][1]++;
      const y = (by[q.k] ??= [0, 0]);
      y[0] += good;
      y[1]++;
      if (!good) bad.push([a, b]);
    }),
  );
  if (v.kind !== 'full') return { ok, n, by, bad };
  const lang = Math.round(((sec[0][0] + sec[1][0]) / (sec[0][1] + sec[1][1])) * 120),
    lis = Math.round((sec[2][0] / sec[2][1]) * 60),
    total = lang + lis,
    need = FULL[v.lv]!.pass;
  return { ok, n, by, bad, lang, lis, total, need, pass: total >= need && lang >= 38 && lis >= 19 };
}
function Result({ r }: { r: Score & { x: Sitting } }) {
  const x = r.x,
    types = Object.entries(r.by) as [Kind, [number, number]][],
    weak = types
      .filter(([, [a, b]]) => a / b < 0.6)
      .sort((a, b) => a[1][0] / a[1][1] - b[1][0] / b[1][1])
      .slice(0, 3);
  return (
    <div className={'page l-' + x.lv}>
      <Bar title="Résultat" onBack={() => go('#/examen')} />
      {x.kind === 'full' ? (
        <section className="paper score">
          <h2>{r.pass ? 'Reçu à cet examen blanc' : 'Pas encore reçu'}</h2>
          <p className="total">
            <b>{r.total}</b> / 180
          </p>
          <Meter n="Langue et lecture" v={r.lang ?? 0} max={120} min={38} />
          <Meter n="Écoute" v={r.lis ?? 0} max={60} min={19} />
          <p className="muted">
            Il faut {r.need} points au total, 38 en langue et 19 en écoute. Le vrai JLPT pondère les questions : prenez
            ce score comme une estimation.
          </p>
        </section>
      ) : (
        <section className="paper score">
          <p className="total">
            <b>{r.ok}</b> / {r.n}
          </p>
        </section>
      )}
      <h2>Par type d’exercice</h2>
      <ul className="by">
        {types.map(([k, [a, b]]) => (
          <li key={k}>
            <span>
              <b>{TYPE[k][1]}</b> <small lang="ja">{TYPE[k][0]}</small>
            </span>
            <i>
              <u style={{ width: (a / b) * 100 + '%' }} />
            </i>
            <span>
              {a} / {b}
            </span>
          </li>
        ))}
      </ul>
      {weak.length > 0 && <p>À travailler en priorité : {weak.map(([k]) => TYPE[k][1].toLowerCase()).join(', ')}.</p>}
      {r.bad.length > 0 && (
        <>
          <h2>{pl(r.bad.length, 'réponse')} à revoir</h2>
          {r.bad.map(([a, b]) => {
            const q = x.sec[a].q[b],
              m = x.ans[`${a}.${b}`];
            return (
              <details className="fix" key={a + '.' + b}>
                <summary>
                  <span>{TYPE[q.k][1]}</span>
                  <J
                    t={
                      q.q ||
                      q.j?.replace(/\*/g, '') ||
                      q.p?.join(' ') ||
                      q.title ||
                      (typeof q.n === 'string' && q.n) ||
                      q.d?.[0]?.[1] ||
                      ''
                    }
                    mode="none"
                  />
                </summary>
                <Ask q={q} lv={x.lv} review />
                {q.d?.length || (q.n && q.au) ? (
                  <div className="script">
                    {typeof q.n === 'string' && q.n && (
                      <p>
                        <J t={q.n} mode="all" />
                      </p>
                    )}
                    {q.d?.map(([v, t]) => (
                      <p key={t}>
                        <b>{v === 'M' ? 'Homme' : 'Femme'}</b> <J t={t} mode="all" />
                      </p>
                    ))}
                  </div>
                ) : (
                  ''
                )}
                <ol className="fixo">
                  {(q.lines || q.o).map((o, j) => (
                    <li
                      key={j}
                      className={
                        (q.lines && q.k !== 'task' && q.k !== 'point' ? String(j + 1) : o) === q.a
                          ? 'good'
                          : j === m
                            ? 'bad'
                            : ''
                      }
                    >
                      <J t={o} mode={q.k === 'yomi' || q.k === 'kaki' ? 'none' : 'all'} />
                    </li>
                  ))}
                </ol>
                {q.p && (
                  <p>
                    <J t={q.p.join(' ')} mode="all" />
                  </p>
                )}
                <p>{q.f}</p>
                {q.why && <p className="muted">{q.why}</p>}
              </details>
            );
          })}
        </>
      )}
      <button className="cta" onClick={() => go('#/')}>
        Retour à l’accueil
      </button>
    </div>
  );
}
const Meter = ({ n, v, max, min }: { n: string; v: number; max: number; min: number }) => (
  <div className="meter">
    <span>{n}</span>
    <b>
      {v} / {max}
    </b>
    <i>
      <u style={{ width: (v / max) * 100 + '%' }} />
      <em style={{ left: (min / max) * 100 + '%' }} />
    </i>
  </div>
);
