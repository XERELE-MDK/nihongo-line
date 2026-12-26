import { useState, type ReactNode } from 'react';
import { ALIKE, DOUBLES, type Alike } from '../lib/alike.ts';
import { canSay, play } from '../lib/audio.ts';
import { D } from '../lib/data.ts';
import { beats, differs } from '../lib/kana.ts';
import { leave, useReturn } from '../lib/scroll.ts';
import { wordWith, type Script } from '../lib/series.ts';
import { done, log, S, useStore } from '../lib/store.ts';
import type { KanaRule, RuleWord } from '../lib/types.ts';
import { back, go, sample, shuffle } from '../lib/util.ts';
import { Bar, Bubble, Choices, Feedback, Icon, RunBar, Say, Seal } from '../ui/parts.tsx';
import { kanaOf, Sign } from '../ui/Sign.tsx';
import { Watch } from '../ui/Watch.tsx';

const ruleKey = (id: string) => 'A-regle-' + id;
const sightKey = (s: Script) => 'A-regle-' + s;
const ja = 'font-jp font-bold';

/** A word cut into beats, one box for each. The beats in `mark` make the difference. */
const Beats = ({ t, mark = [] }: { t: string; mark?: number[] }) => (
  <span className="flex flex-wrap gap-1" lang="ja" aria-label={t}>
    {beats(t).map((b, i) => (
      <b
        key={i}
        className={`grid h-10 min-w-9 place-items-center rounded-lg px-1 text-[23px] leading-none max-[350px]:min-w-8 max-[350px]:text-[20px] ${ja} ${mark.includes(i) ? 'bg-cta text-ctat' : 'bg-soft'}`}
      >
        {b}
      </b>
    ))}
  </span>
);
const Heard = ({ w: [t, ro, fr, a], mark }: { w: RuleWord; mark?: number[] }) => (
  <div className="flex items-center gap-3">
    <Say a={a} t={t} />
    <div className="flex min-w-0 flex-col gap-1">
      <Beats t={t} mark={mark} />
      <span className="text-base leading-tight">
        {S.romaji && <span className="text-muted">{ro}, </span>}
        {fr}
      </span>
    </div>
  </div>
);

/** Entries of the kana page: one line for each rule, then the look-alikes. */
export function RuleList({ list, s }: { list: string; s: Script }) {
  useStore();
  const row = (to: string, key: string, seal: string, title: string, text: string) => (
    <li key={to}>
      <button className={done.has(key) ? 'ok' : ''} onClick={() => leave(list, to)}>
        {done.has(key) ? (
          <span className="tick">
            <Icon n="check" />
          </span>
        ) : (
          <Seal c={seal} />
        )}
        <span>
          <b>{title}</b>
          <small>{text}</small>
        </span>
        <Icon n="next" s={20} />
      </button>
    </li>
  );
  return (
    <ul className="parts">
      {D.rules.map((r) => row('#/regle/' + r.id, ruleKey(r.id), r.c, r.t, r.s))}
      {row(
        '#/confondre/' + s,
        sightKey(s),
        '似',
        'À ne pas confondre',
        `${ALIKE[s].length} groupes de ${s} qui se ressemblent`,
      )}
    </ul>
  );
}

export function RulePage({ id }: { id: string }) {
  const r = D.rules.find((x) => x.id === id);
  useReturn('regle/' + id);
  if (!r) return null;
  return (
    <div className="page">
      <Bar title={r.t} />
      <Bubble>
        {r.x.map((x) => (
          <p key={x}>{x}</p>
        ))}
      </Bubble>
      <button className="cta" onClick={() => go('#/regle/' + id + '/essai')}>
        S’entraîner
      </button>
      <h2>À l’oreille, tout change</h2>
      <p className="-mt-2 text-base text-muted">Une case par temps. En couleur, la différence.</p>
      <ul className="grid gap-3 min-[760px]:grid-cols-2">
        {r.p.map(([a, b]) => {
          const [x, y] = differs(a[0], b[0]);
          return (
            <li key={a[0]} className="panel flex flex-col gap-3 px-3.5 py-3">
              <Heard w={a} mark={x} />
              <Heard w={b} mark={y} />
            </li>
          );
        })}
      </ul>
      <h2>Comment ça s’écrit</h2>
      {r.r.map((c) => (
        <section key={c.k} className="panel flex flex-col gap-3 px-3.5 py-3.5">
          <div className="flex items-start gap-3.5">
            <b className={`flex-none text-[28px] leading-tight text-cta ${ja}`} lang="ja">
              {c.k}
            </b>
            <p className="min-w-0 pt-1 leading-snug">{c.x}</p>
          </div>
          {c.w.map((w) => (
            <Heard key={w[0]} w={w} />
          ))}
        </section>
      ))}
      <Watch on={id} />
      <h2>Les pièges</h2>
      <ul className="panel divide-y-2 divide-dashed divide-rule">
        {r.n.map((n) => (
          <li key={n} className="px-4 py-3 leading-snug">
            {n}
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---------- exercises
interface Question {
  key: string;
  ask: string;
  /** What the voice says when the question arrives, or once it is answered. */
  hear?: [text: string, voice?: string];
  after?: [text: string, voice?: string];
  opts: { t: string; fr?: string }[];
  good: number;
  note: string;
  big?: boolean;
}
function Test({ items, mark, name }: { items: Question[]; mark: string; name: string }) {
  const [i, setI] = useState(0),
    [picked, setPick] = useState<number | null>(null),
    [right, setRight] = useState(0),
    q = items[i];
  const arrive = (x?: Question) => x?.hear && play(x.hear[1], x.hear[0]);
  if (!q)
    return (
      <div className="page lesson">
        <div className="stage arrive">
          <Bubble mood={right === items.length ? 'happy' : 'calm'}>
            <h2>
              {right} sur {items.length}
            </h2>
            <p>
              {right === items.length
                ? 'Votre oreille et votre œil ne se trompent plus.'
                : 'Relisez la règle, puis recommencez : les questions changent d’ordre.'}
            </p>
          </Bubble>
        </div>
        <footer className="foot">
          <button className="cta" onClick={back}>
            Revenir à la leçon
          </button>
        </footer>
      </div>
    );
  return (
    <div className="page lesson">
      <RunBar v={i / items.length} quit={'Quitter : ' + name} />
      <div className="stage" key={q.key}>
        <h2 className="ask">{q.ask}</h2>
        {q.hear && (
          <div className="flex justify-center gap-4">
            <Say a={q.hear[1]} t={q.hear[0]} big />
          </div>
        )}
        <Choices
          opts={q.opts}
          answer={q.opts[q.good]}
          picked={picked}
          onPick={(j, ok) => {
            setPick(j);
            setRight(right + +ok);
            if (q.after) play(q.after[1], q.after[0]);
          }}
          render={(o) => (
            <>
              <span className={`${ja} ${q.big ? 'text-[34px] leading-tight' : 'text-[23px]'}`} lang="ja">
                {o.t}
              </span>
              {/* The meaning would give the answer away only after the ear has chosen. */}
              {o.fr && picked != null && <span className="block text-base font-normal">{o.fr}</span>}
            </>
          )}
        />
      </div>
      {picked != null && (
        <Feedback
          ok={picked === q.good}
          note={q.note}
          onNext={() => {
            setPick(null);
            setI(i + 1);
            if (i + 1 === items.length) log({ k: 's', s: mark });
            else arrive(items[i + 1]);
          }}
        />
      )}
    </div>
  );
}
const mix = <T,>(xs: T[], good: T) => {
  const opts = shuffle(xs);
  return { opts, good: opts.indexOf(good) };
};
/** Half by ear, between two close words; half by spelling. */
function ruleTest(r: KanaRule): Question[] {
  const ear = r.p
    .filter((p) => p.every((w) => canSay(w[3])))
    .map((p): Question => {
      const w = sample(p, 1)[0],
        other = p.find((x) => x !== w)!,
        opts = p.map(([t, , fr]) => ({ t, fr }));
      return {
        key: 'e' + p[0][0],
        ask: 'Quel mot entendez-vous ?',
        hear: [w[0], w[3]],
        opts,
        good: p.indexOf(w),
        note: `${w[0]}, ${w[2]}. L’autre mot, ${other[0]}, veut dire « ${other[2]} ».`,
      };
    });
  const spell = r.q.map(([ask, a, ...ws]): Question => {
    const os = ws.map((t) => ({ t }));
    return {
      key: 's' + ws[0],
      ask: `Comment s’écrit ${ask} ?`,
      after: [ws[0], a],
      ...mix(os, os[0]),
      note: `On écrit ${ws[0]}.`,
    };
  });
  // Spelling first: a browser only lets a page speak once it has been touched.
  const [a, b] = [shuffle(spell), shuffle(ear).slice(0, 6)];
  return Array.from({ length: Math.max(a.length, b.length) }, (_, i) => [a[i], b[i]])
    .flat()
    .filter(Boolean);
}
export function RuleTest({ id }: { id: string }) {
  const r = D.rules.find((x) => x.id === id),
    [items] = useState(() => (r ? ruleTest(r) : []));
  return r ? <Test items={items} mark={ruleKey(id)} name={r.t} /> : null;
}

const isScript = (s: string): s is Script => s in ALIKE;
const Group = ({ g }: { g: Alike }) => (
  <section className="panel flex flex-col gap-1 overflow-hidden pt-3.5">
    <h3 className="px-4 font-hd text-lg leading-tight font-bold">{g.tip}</h3>
    <ul className="divide-y-2 divide-dashed divide-rule">
      {g.signs.map(([c, marks, why]) => {
        const k = kanaOf(c)!,
          w = wordWith(k);
        return (
          <li key={c} className="flex items-center gap-3.5 px-3.5 py-3">
            <button
              className="flex flex-none flex-col items-center rounded-2xl bg-soft px-1.5 pt-1.5 pb-1"
              aria-label={`Écouter ${c}`}
              onClick={() => play(k.a, k.c)}
            >
              <Sign c={c} marks={marks} />
              <b className="text-base leading-tight">{k.ro}</b>
            </button>
            <div className="flex min-w-0 flex-1 flex-col gap-1.5 leading-snug">
              <p>{why}</p>
              {w && (
                <button
                  className="flex items-center gap-2 text-left text-base leading-tight text-muted"
                  onClick={() => play(w.a, w.jp)}
                >
                  <Icon n="play" s={20} />
                  <span>
                    <span className={`text-lg text-ink ${ja}`} lang="ja">
                      {[...w.jp].map((x, i) => (x === c ? <u key={i}>{x}</u> : x))}
                    </span>{' '}
                    {w.fr}
                  </span>
                </button>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  </section>
);
export function AlikePage({ s }: { s: string }) {
  useReturn('confondre/' + s);
  if (!isScript(s)) return null;
  return (
    <div className="page">
      <Bar title="À ne pas confondre" />
      <Bubble>
        <p>En couleur, le détail qui tranche. Touchez un signe pour l’entendre.</p>
      </Bubble>
      <button className="cta" onClick={() => go(`#/confondre/${s}/essai`)}>
        S’entraîner à les distinguer
      </button>
      <div className="grid items-start gap-3.5 min-[760px]:grid-cols-2">
        {ALIKE[s].map((g) => (
          <Group key={g.signs[0][0]} g={g} />
        ))}
      </div>
      <Watch on="alike" />
      {s === 'katakana' && (
        <>
          <h2>Katakana ou kanji ?</h2>
          <p className="-mt-2 leading-snug">
            Ces signes ont un double parmi les kanji. Les voisins décident : entouré de katakana, c’est un katakana.
          </p>
          <ul className="grid grid-cols-2 gap-2.5 min-[760px]:grid-cols-4">
            {DOUBLES.map(([k, c, fr]) => (
              <Double key={k} k={k}>
                <span className={`text-[30px] leading-tight ${ja}`} lang="ja">
                  {c}
                </span>
                <span className="text-base leading-tight">{fr}</span>
              </Double>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
const Double = ({ k, children }: { k: string; children: ReactNode }) => (
  <li className="panel flex items-center justify-around px-2 py-2.5 text-center">
    <span className="flex flex-col">
      <span className={`text-[30px] leading-tight ${ja}`} lang="ja">
        {k}
      </span>
      <span className="text-base leading-tight">{kanaOf(k)?.ro}</span>
    </span>
    <span className="flex flex-col">{children}</span>
  </li>
);
/** One question for each sign, among the ones it is mixed up with. */
const sightTest = (s: Script): Question[] =>
  shuffle(ALIKE[s])
    .slice(0, 8)
    .flatMap((g) => sample(g.signs, 2).map((x) => ({ g, x })))
    .map(({ g, x: [c, , why] }) => {
      const k = kanaOf(c)!,
        os = g.signs.map(([t]) => ({ t, fr: kanaOf(t)?.ro }));
      return {
        key: c,
        ask: `Lequel se lit « ${k.ro} » ?`,
        after: [k.c, k.a] as [string, string],
        ...mix(os, os[g.signs.findIndex(([t]) => t === c)]),
        note: `${c} : ${why[0].toLowerCase()}${why.slice(1)}`,
        big: true,
      };
    });
export function AlikeTest({ s }: { s: string }) {
  const [items] = useState(() => (isScript(s) ? shuffle(sightTest(s)) : []));
  return isScript(s) ? <Test items={items} mark={sightKey(s)} name="À ne pas confondre" /> : null;
}
