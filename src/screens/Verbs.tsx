import { useState, type CSSProperties, type ReactNode } from 'react';
import { canSay, play } from '../lib/audio.ts';
import { D } from '../lib/data.ts';
import {
  drilled,
  drillKey,
  form,
  formById,
  GROUP,
  hasForm,
  kindOf,
  lessonOf,
  nextForm,
  verbByName,
  written,
} from '../lib/guide.ts';
import { leave, useReturn } from '../lib/scroll.ts';
import { tint } from '../lib/series.ts';
import { S, useStore } from '../lib/store.ts';
import type { LineId, VerbForm } from '../lib/types.ts';
import { go, pl, shuffle } from '../lib/util.ts';
import { ROWS, TE, type FormId, type Group, type Verb } from '../lib/verbs.ts';
import { Ask, FlashCard, Romaji, type FaceProps } from '../ui/Flash.tsx';
import { Badge, Bar, Bubble, Icon, J, Say, Seal, Top, Voices } from '../ui/parts.tsx';
import { Watch } from '../ui/Watch.tsx';
import { CardPile, CardRun, Kinds, RunEnd } from '../ui/Series.tsx';
import { Aids } from '../ui/Show.tsx';

const verb = (jp: string) => verbByName(jp)!;
const lineOf = (f: VerbForm) => `N${f.l}` as LineId;
const tintOf = (f: VerbForm) => tint({ n: D.guide.forms.indexOf(f) });
const LIST = 'verbes';

/** A verb as two coupled carriages: the first never changes, the second is swapped at each form. */
function Coupled({ v, f, big }: { v: Verb; f: FormId; big?: boolean }) {
  const { stem, end } = form(v, f),
    n = (stem + end).replace(/\[.*?\]/g, '').length;
  const size = big
    ? n < 7
      ? 'text-[38px] max-[350px]:text-[32px]'
      : n < 9
        ? 'text-[30px] max-[350px]:text-[25px]'
        : 'text-[25px] max-[350px]:text-[21px]'
    : 'text-[21px]';
  const car = `inline-flex items-end border-2 font-jp font-bold whitespace-nowrap ${big ? 'rounded-xl px-2.5 pb-1.5 leading-[1.7]' : 'rounded-[9px] px-1.5 pb-0.5 leading-[1.75]'}`;
  return (
    <span className={`inline-flex ${size}`} lang="ja">
      {stem && (
        <span className={`${car} border-rule bg-surface`}>
          <J t={stem} mode="all" />
        </span>
      )}
      {stem && end && (
        <i className={`self-end bg-ink ${big ? 'mb-3.5 h-1 w-2.5' : 'mb-2 h-[3px] w-1.5'}`} aria-hidden />
      )}
      {end && (
        <span className={`${car} border-cta bg-cta text-ctat`}>
          <J t={end} mode="all" />
        </span>
      )}
    </span>
  );
}
/** Dictionary form, then the form built from it. */
const Change = ({ v, f }: { v: Verb; f: FormId }) => (
  <li className="flex flex-wrap items-center gap-x-2 gap-y-1 py-1.5">
    <Say a={form(v, f).a} t={form(v, f).kana} />
    {f !== 'dic' && (
      <>
        <span className="font-jp text-[21px] leading-[1.75] font-medium text-muted" lang="ja">
          <J t={v.j} mode="all" />
        </span>
        <span className="text-muted">
          <Icon n="next" s={18} />
        </span>
      </>
    )}
    <Coupled v={v} f={f} />
  </li>
);
const Example = ({ j, f, a }: { j: string; f: string; a: string }) => (
  <div className="sentence row text-[20px]">
    <Say a={a} t={j} />
    <div>
      <J t={j} />
      <p>{f}</p>
    </div>
  </div>
);
const Row = ({ seal, title, text, to, k }: { seal: string; title: string; text: string; to: string; k?: string }) => (
  <li>
    <button onClick={() => leave(LIST, to)}>
      <Seal c={seal} k={k} />
      <span>
        <b>{title}</b>
        <small>{text}</small>
      </span>
      <Icon n="next" s={20} />
    </button>
  </li>
);

const TOPICS: Record<string, { seal: string; title: string; text: string; page: () => ReactNode }> = {
  groupes: {
    seal: '組',
    title: 'Comment marche un verbe',
    text: 'Deux parties, trois groupes',
    page: () => <Groups />,
  },
  paires: { seal: '対', title: 'Ouvrir ou s’ouvrir', text: 'Les verbes qui vont par deux', page: () => <Pairs /> },
  respect: {
    seal: '敬',
    title: 'Les verbes de respect',
    text: 'Parler à un client, à un supérieur',
    page: () => <Respect />,
  },
  oral: { seal: '話', title: 'Les raccourcis de l’oral', text: 'てる, ちゃう, なきゃ', page: () => <Spoken /> },
};
export function Topic({ id }: { id: string }) {
  const t = TOPICS[id];
  useReturn('verbes/' + id);
  if (!t) return null;
  return (
    <div className="page">
      <Bar title={t.title} />
      {t.page()}
      <Watch on={id} />
    </div>
  );
}

const FIRST = 20;
export function Verbs() {
  useStore();
  useReturn(LIST);
  const { forms, verbs } = D.guide,
    done = forms.filter((f) => drilled(f.id)).length,
    nx = nextForm(),
    mix = done > 1;
  const formTile = (f: VerbForm) => (
    <li key={f.id}>
      <button
        className={`panel flex size-full min-h-[92px] flex-col items-start gap-1 px-3.5 py-3 text-left transition-transform duration-75 active:translate-y-[3px] ${drilled(f.id) ? 'border-good bg-goodbg' : ''}`}
        onClick={() => leave(LIST, '#/forme/' + f.id)}
      >
        <b
          className={`font-jp leading-tight font-bold whitespace-nowrap ${form(verb('食べる'), f.id).kana.length > 7 ? 'text-[17px]' : 'text-[22px]'}`}
          lang="ja"
        >
          <Plain v={verb('食べる')} f={f.id} />
        </b>
        <span className="mt-auto leading-tight">{f.fr}</span>
      </button>
    </li>
  );
  const verbTile = (v: Verb) => (
    <li key={v.j}>
      <button
        className="panel flex size-full flex-col items-start gap-0.5 px-3.5 py-2.5 text-left transition-transform duration-75 active:translate-y-[3px]"
        onClick={() => leave(LIST, '#/verbe/' + written(v))}
      >
        <b className="font-jp text-[23px] leading-[1.7] font-bold">
          <J t={v.j} />
        </b>
        <span className="text-[15px] leading-tight">{v.fr}</span>
      </button>
    </li>
  );
  return (
    <div className="page">
      <Top
        jp="動詞"
        title="Verbes"
        sub={done ? `${done} formes travaillées sur ${forms.length}` : `${verbs.length} verbes, ${forms.length} formes`}
        line={S.level}
      />
      <Kinds at="verbes" />
      {nx ? (
        <CardPile
          style={tintOf(nx)}
          seal="動"
          title={nx.fr}
          to={'#/exercice/' + nx.id}
          cta={`Conjuguer ${pl(deckFor(nx.id).length, 'verbe')}`}
        >
          <span className="py-3">
            <Coupled v={verb('食べる')} f={nx.id} big />
          </span>
        </CardPile>
      ) : (
        <Bubble mood="happy">
          <h2>Toutes les formes sont vues</h2>
          <p>Le mélange ci-dessous les garde en mémoire.</p>
        </Bubble>
      )}
      {mix && (
        <button className="ghostb" onClick={() => go('#/exercice/melange')}>
          Mélanger les {done} formes déjà vues
        </button>
      )}
      <h2>Comprendre</h2>
      <ul className="parts">
        {Object.entries(TOPICS).map(([id, t]) => (
          <Row key={id} seal={t.seal} title={t.title} text={t.text} to={'#/verbes/' + id} />
        ))}
        <Row seal="見" title="Cours en vidéo" text="Grammaire et verbes, par Julien Fontanier" to="#/videos" />
      </ul>
      <h2>Les formes à savoir d’abord</h2>
      <ul className="grid grid-cols-2 gap-2.5 min-[960px]:grid-cols-3">
        {forms.filter((f) => f.l === 5).map(formTile)}
      </ul>
      <h2>Pour aller plus loin, N4 et N3</h2>
      <ul className="grid grid-cols-2 gap-2.5 min-[960px]:grid-cols-3">{forms.filter((f) => f.l < 5).map(formTile)}</ul>
      <h2>Les {FIRST} verbes à connaître d’abord</h2>
      <ul className="grid grid-cols-2 gap-2.5 min-[960px]:grid-cols-3">{verbs.slice(0, FIRST).map(verbTile)}</ul>
      <h2>Les {verbs.length - FIRST} suivants</h2>
      <ul className="grid grid-cols-2 gap-2.5 min-[960px]:grid-cols-3">{verbs.slice(FIRST).map(verbTile)}</ul>
    </div>
  );
}
/** A form on one line, its ending in colour. */
const Plain = ({ v, f }: { v: Verb; f: FormId }) => {
  const { stem, end } = form(v, f);
  return (
    <>
      <J t={stem} />
      <span className="text-cta">
        <J t={end} />
      </span>
    </>
  );
};

// ---------- one form
/** Godan verbs worth showing: every ending when the rule depends on it, three of them otherwise. */
const modelsOf = (f: FormId): Record<Group, string[]> => ({
  5: ['te', 'ta', 'tara', 'teiru'].includes(f)
    ? ['買う', '待つ', '帰る', '飲む', '遊ぶ', '死ぬ', '書く', '泳ぐ', '話す', '行く']
    : f === 'cpas'
      ? ['書く', '買う', '話す']
      : ['書く', '飲む', '買う'],
  1: ['食べる', '見る'],
  0: ['する', '来る'],
});
export function FormPage({ id }: { id: string }) {
  const f = formById(id);
  useStore();
  if (!f) return null;
  const lesson = f.g && lessonOf(f.g),
    models = modelsOf(f.id);
  return (
    <div className="page" style={tintOf(f)}>
      <Bar title={f.fr}>
        <Badge line={lineOf(f)} />
      </Bar>
      <section className="panel flex flex-col items-center gap-3 px-3.5 pt-4 pb-5 text-center">
        <p className="text-muted">
          <J t={f.jp} mode="all" />
        </p>
        <Coupled v={verb('食べる')} f={f.id} big />
        {S.romaji && <Romaji>{form(verb('食べる'), f.id).ro}</Romaji>}
        <p className="self-stretch text-left leading-snug">
          <J t={f.u} mode="all" mix />
        </p>
      </section>
      <button className="cta" onClick={() => go('#/exercice/' + f.id)}>
        S’entraîner sur {pl(deckFor(f.id).length, 'verbe')}
      </button>
      <h2>La construire</h2>
      {([5, 1, 0] as Group[]).map((g) => (
        <section key={g} className="flex flex-col gap-1">
          <h3 className="font-hd text-lg leading-tight font-bold">{GROUP[g].name}</h3>
          <p className="leading-snug">
            <J t={f.r[g]} mode="all" mix />
          </p>
          <ul>
            {models[g].map((jp) => (
              <Change key={jp} v={verb(jp)} f={f.id} />
            ))}
          </ul>
        </section>
      ))}
      {f.n && (
        <Bubble>
          <p>
            <J t={f.n} mode="all" mix />
          </p>
        </Bubble>
      )}
      <h2>Dans une phrase</h2>
      {f.e.map((e) => (
        <Example key={e.j} {...e} />
      ))}
      <Watch on={f.id} />
      {lesson && (
        <button className="ghostb" onClick={() => go(lesson)}>
          Leçon de grammaire sur ce point
        </button>
      )}
    </div>
  );
}

// ---------- one verb
export function VerbPage({ jp }: { jp: string }) {
  const v = verbByName(jp);
  useStore();
  useReturn('verbe/' + jp);
  if (!v) return null;
  const { forms } = D.guide,
    dic = form(v, 'dic'),
    none = forms.filter((f) => !hasForm(v, f.id));
  const table = (fs: VerbForm[]) => (
    <ul className="panel divide-y-2 divide-dashed divide-rule">
      {fs
        .filter((f) => hasForm(v, f.id))
        .map((f) => {
          const x = form(v, f.id);
          return (
            <li key={f.id} className="flex items-center gap-3 px-3 py-2">
              <Say a={x.a} t={x.kana} />
              <button className="min-w-0 flex-1 text-left" onClick={() => leave('verbe/' + jp, '#/forme/' + f.id)}>
                <b className="block font-jp text-[23px] leading-[1.6] font-bold">
                  <Plain v={v} f={f.id} />
                </b>
                <span className="block text-[15px] leading-tight text-muted">
                  {f.fr}
                  {S.romaji && <>, {x.ro}</>}
                </span>
              </button>
              <Icon n="next" s={20} />
            </li>
          );
        })}
    </ul>
  );
  return (
    <div className="page">
      <Bar title={v.fr.replace(/^./, (x) => x.toUpperCase())} />
      <section className="panel flex flex-col items-center gap-2.5 px-3.5 pt-4 pb-5 text-center">
        <Coupled v={v} f="dic" big />
        {S.romaji && <Romaji>{dic.ro}</Romaji>}
        <p className="text-base text-muted">{GROUP[v.g].name}</p>
        <Voices a={dic.a} t={dic.kana} />
      </section>
      <Aids className="justify-center" />
      <Example j={v.c} f={v.cf} a={v.ca} />
      {v.n && (
        <p className="leading-snug">
          <J t={v.n} mode="all" mix />
        </p>
      )}
      <h2>Les formes à savoir d’abord</h2>
      {table(forms.filter((f) => f.l === 5))}
      {forms.some((f) => f.l < 5 && hasForm(v, f.id)) && (
        <>
          <h2>N4 et N3</h2>
          {table(forms.filter((f) => f.l < 5))}
        </>
      )}
      {none.length > 0 && (
        <p className="text-base leading-snug text-muted">
          Inusité avec ce verbe : {none.map((f) => f.fr.toLowerCase()).join(', ')}.
        </p>
      )}
    </div>
  );
}

// ---------- practice
interface Asked {
  key: string;
  v: Verb;
  f: VerbForm;
}
/** One verb of each kind, so that a dozen cards go through every ending. */
function deckFor(id: FormId): Verb[] {
  const kinds = new Map<string, Verb[]>();
  for (const v of D.guide.verbs) if (hasForm(v, id)) kinds.set(kindOf(v), [...(kinds.get(kindOf(v)) ?? []), v]);
  return [...kinds.values()].map((vs) => shuffle(vs)[0]);
}
const MIX = 12;
function ask(id: string): Asked[] {
  const f = formById(id);
  if (f) return shuffle(deckFor(f.id)).map((v) => ({ key: v.j, v, f }));
  const seen = D.guide.forms.filter((x) => drilled(x.id)),
    fs = seen.length ? seen : D.guide.forms.slice(0, 4);
  const pairs = fs.flatMap((x) =>
    D.guide.verbs.filter((v) => hasForm(v, x.id)).map((v) => ({ key: v.j + x.id, v, f: x })),
  );
  return shuffle(pairs).slice(0, MIX);
}
export function Drill({ id }: { id: string }) {
  const f = formById(id),
    [items] = useState(() => (f || id === 'melange' ? ask(id) : [])); // drawn once, or the end would count other verbs
  if (!items.length) return null;
  const nx = nextForm();
  return (
    <CardRun
      free
      items={items}
      ask="Conjuguez ce verbe"
      style={f ? tintOf(f) : ({ '--k': '#C25A00' } as CSSProperties)}
      mark={drillKey(id)}
      hearBack={({ v, f }) => {
        const x = form(v, f.id);
        if (canSay(x.a)) play(x.a, x.kana);
      }}
      card={(x, p) => <VerbFlash x={x} {...p} />}
      end={(missed) => (
        <RunEnd
          style={f ? tintOf(f) : ({ '--k': '#C25A00' } as CSSProperties)}
          name={f ? 'Verbes' : 'Mélange'}
          total={items.length}
          missed={missed.length}
          praise="Rien à reprendre."
          later="Relisez leur règle, puis refaites la série : les verbes changeront."
          next={
            f && missed.length
              ? { to: '#/forme/' + f.id, label: 'Revoir la règle' }
              : nx && { to: '#/exercice/' + nx.id, label: `Suite : ${nx.fr.toLowerCase()}` }
          }
        >
          <ul className="flex flex-col">
            {missed.map((x) => (
              <Change key={x.key} v={x.v} f={x.f.id} />
            ))}
          </ul>
        </RunEnd>
      )}
    />
  );
}
/** The dictionary form is asked from the ます form; every other one from the dictionary form. */
function VerbFlash({ x: { v, f }, ...card }: { x: Asked } & FaceProps) {
  const from = form(v, f.id === 'dic' ? 'masu' : 'dic'),
    x = form(v, f.id),
    len = from.kana.length;
  return (
    <FlashCard
      {...card}
      style={tintOf(f)}
      seal="動"
      corner={GROUP_HINT}
      backCorner={GROUP[v.g].name}
      front={
        <>
          <p
            className={`font-jp leading-[1.55] font-bold ${len < 5 ? 'text-[56px] max-[350px]:text-[46px]' : 'text-[40px] max-[350px]:text-[33px]'}`}
          >
            <J t={from.stem + from.end} />
          </p>
          {S.romaji && <Romaji>{from.ro}</Romaji>}
          <p className="text-xl leading-tight font-bold text-balance">{v.fr}</p>
          <Ask>{f.fr} ?</Ask>
        </>
      }
      back={
        <>
          <Coupled v={v} f={f.id} big />
          {S.romaji && <Romaji>{x.ro}</Romaji>}
          <p className="text-xl leading-tight font-bold">{f.fr}</p>
          <Voices a={x.a} t={x.kana} />
          <p className="self-stretch border-t-2 border-dashed border-rule pt-3 text-left text-base leading-snug">
            <J t={f.r[v.g]} mode="all" mix />
          </p>
        </>
      }
    />
  );
}
const GROUP_HINT = 'Quel groupe ?';

// ---------- topics
const VOWELS: [string, FormId, string][] = [
  ['a', 'nai', 'négatif'],
  ['i', 'masu', 'poli'],
  ['u', 'dic', 'dictionnaire'],
  ['e', 'pot', 'potentiel'],
  ['o', 'vol', 'proposition'],
];
function Groups() {
  const w = verb('書く');
  return (
    <>
      <Bubble mood="happy">
        <p>
          Un verbe est un train de deux voitures. La première porte le sens et ne bouge pas. On change la seconde pour
          dire quand, si, ou avec quelle politesse.
        </p>
      </Bubble>
      <ul className="flex flex-col items-center gap-2.5">
        {(['dic', 'masu', 'nai', 'tai'] as FormId[]).map((f) => (
          <li key={f} className="flex flex-col items-center gap-1">
            <Coupled v={verb('食べる')} f={f} big />
            <span className="text-base text-muted">
              {
                { dic: 'manger', masu: 'manger, poliment', nai: 'ne pas manger', tai: 'avoir envie de manger' }[
                  f as 'dic'
                ]
              }
            </span>
          </li>
        ))}
      </ul>
      <p className="leading-snug">
        Le verbe vient à la fin de la phrase et ne change ni avec la personne, ni avec le nombre : je, tu, nous, c’est
        la même forme.
      </p>

      <h2>Groupe 2 : る tombe</h2>
      <p className="leading-snug">
        Le plus simple. Le verbe finit par « iru » ou « eru » : on retire <span lang="ja">る</span> et on accroche la
        suite.
      </p>
      <ul>
        {['食べる', '見る', '起きる'].map((jp) => (
          <Change key={jp} v={verb(jp)} f="masu" />
        ))}
      </ul>

      <h2>Groupe 1 : la dernière syllabe glisse</h2>
      <p className="leading-snug">
        Le plus nombreux. La dernière syllabe parcourt sa ligne du tableau des kana, et chaque voyelle ouvre des formes.
      </p>
      <ul className="panel divide-y-2 divide-dashed divide-rule">
        {VOWELS.map(([vowel, f, name], i) => (
          <li key={f} className="flex items-center gap-3 px-3.5 py-2">
            <span className="grid w-12 flex-none justify-items-center leading-none">
              <b className="font-jp text-[27px] text-cta" lang="ja">
                {ROWS['く'][i]}
              </b>
              <small className="text-[15px] text-muted">{vowel}</small>
            </span>
            <span className="min-w-0 flex-1 leading-tight">
              <Coupled v={w} f={f} />
              <small className="block pt-0.5 text-[15px] text-muted">{name}</small>
            </span>
            <Say a={form(w, f).a} t={form(w, f).kana} />
          </li>
        ))}
      </ul>

      <h2>Le cas de て</h2>
      <p className="leading-snug">
        Au groupe 1, la forme en て dépend de la dernière syllabe. Elle s’apprend par cœur.
      </p>
      <ul className="grid grid-cols-2 gap-2.5">
        {Object.entries(
          Object.entries(TE).reduce<Record<string, string[]>>((o, [k, t]) => ({ ...o, [t]: [...(o[t] ?? []), k] }), {}),
        ).map(([t, ks]) => (
          <li
            key={t}
            className="panel flex items-center justify-between gap-2 px-3.5 py-2.5 font-jp text-lg font-bold whitespace-nowrap"
            lang="ja"
          >
            <span>{ks.join(' ')}</span>
            <span className="text-cta">{t}</span>
          </li>
        ))}
      </ul>
      <button className="ghostb" onClick={() => leave('verbes/groupes', '#/forme/te')}>
        Voir la forme en て
      </button>

      <h2>Les irréguliers : deux seulement</h2>
      <ul>
        {(['masu', 'nai', 'te', 'pot'] as FormId[]).flatMap((f) =>
          ['する', '来る'].map((jp) => <Change key={f + jp} v={verb(jp)} f={f} />),
        )}
      </ul>

      <h2>Reconnaître le groupe</h2>
      <dl className="panel flex flex-col gap-3 p-4 leading-snug [&_dt]:font-bold">
        <div>
          <dt>Il ne finit pas par る</dt>
          <dd>Groupe 1, toujours.</dd>
        </div>
        <div>
          <dt>Il finit par « aru », « uru » ou « oru »</dt>
          <dd>
            Groupe 1 aussi, sauf <J t="する et 来[く]る" mode="all" mix />.
          </dd>
        </div>
        <div>
          <dt>Il finit par « iru » ou « eru »</dt>
          <dd>Groupe 2, le plus souvent.</dd>
        </div>
      </dl>
      <p className="leading-snug">Les faux amis : ces verbes en « iru » ou « eru » sont du groupe 1.</p>
      <ul>
        {['帰る', '入る', '走る', '知る', '切る'].map((jp) => (
          <Change key={jp} v={verb(jp)} f="masu" />
        ))}
      </ul>
    </>
  );
}
function Pairs() {
  return (
    <>
      <Bubble>
        <p>
          Le français dit « j’ouvre la porte » et « la porte s’ouvre ». Le japonais emploie deux verbes : l’un avec を,
          quand quelqu’un agit, l’autre avec が, quand la chose se fait.
        </p>
      </Bubble>
      <ul className="flex flex-col gap-3">
        {D.guide.pairs.map(([a, fa, b, fb, va, vb]) => (
          <li key={a} className="panel divide-y-2 divide-dashed divide-rule">
            {[
              [a, fa, va],
              [b, fb, vb],
            ].map(([j, f, v]) => (
              <div key={j} className="flex items-center gap-3 px-3 py-2">
                <Say a={v} t={j} />
                <div className="min-w-0 leading-snug">
                  <p className="font-jp text-xl leading-[1.7] font-medium">
                    <J t={j} mode="all" />
                  </p>
                  <p className="text-[15px] text-muted">{f}</p>
                </div>
              </div>
            ))}
          </li>
        ))}
      </ul>
    </>
  );
}
function Respect() {
  return (
    <>
      <Bubble>
        <p>
          Au travail ou dans un magasin, quelques verbes changent entièrement. Le mot respectueux élève l’autre, le mot
          humble parle de soi.
        </p>
      </Bubble>
      <ul className="flex flex-col gap-3">
        {D.guide.polite.map(([j, fr, up, low]) => (
          <li key={j} className="panel px-4 py-3">
            <p className="flex flex-wrap items-baseline gap-x-2.5 text-lg leading-[1.7] font-bold">
              <J t={j} mode="all" />
              <span className="text-base font-normal text-muted">{fr}</span>
            </p>
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-3.5 [&_dd]:text-xl [&_dd]:leading-[1.8] [&_dd]:font-bold [&_dt]:text-[15px] [&_dt]:text-muted">
              {up && (
                <>
                  <dt>L’autre</dt>
                  <dd>
                    <J t={up} mode="all" />
                  </dd>
                </>
              )}
              {low && (
                <>
                  <dt>Moi</dt>
                  <dd>
                    <J t={low} mode="all" />
                  </dd>
                </>
              )}
            </dl>
          </li>
        ))}
      </ul>
    </>
  );
}
function Spoken() {
  return (
    <>
      <Bubble mood="happy">
        <p>
          Dans les films et entre amis, plusieurs formes se contractent. Reconnaissez-les, mais écrivez la forme
          complète.
        </p>
      </Bubble>
      <ul className="flex flex-col gap-3">
        {D.guide.oral.map(([full, short, j, f, a]) => (
          <li key={full} className="panel flex flex-col gap-1 px-4 py-3">
            <p className="flex flex-wrap items-center gap-2 font-jp text-xl font-bold" lang="ja">
              <span className="font-medium text-muted">{full}</span>
              <span className="text-muted">
                <Icon n="next" s={18} />
              </span>
              <span className="text-cta">{short}</span>
            </p>
            <div className="flex items-center gap-3">
              <Say a={a} t={j} />
              <div className="leading-snug">
                <p className="text-lg leading-[1.8]">
                  <J t={j} mode="all" />
                </p>
                <p className="text-[15px] text-muted">{f}</p>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
