import { canSay, play } from '../lib/audio.ts';
import {
  ALL_STEPS,
  firstMeaning,
  isExtra,
  KANJI_LINES,
  kanjiLevel,
  nextWords,
  THEMED,
  tint,
  WORD_STEPS,
  wordDeck,
  wordDecks,
  wordsDone,
  wordsKey,
  wordsKnown,
} from '../lib/series.ts';
import { leave, useReturn } from '../lib/scroll.ts';
import { cards, useStore } from '../lib/store.ts';
import type { LineId, Step, Word, WordDeck } from '../lib/types.ts';
import { go, pl, shuffle } from '../lib/util.ts';
import { Badge, Bar, Bubble, Say, Seal, Top } from '../ui/parts.tsx';
import { CardPile, CardRun, Kinds, Rings, RunEnd, StepList } from '../ui/Series.tsx';
import { Watch } from '../ui/Watch.tsx';
import { WordFlash } from '../ui/WordFlash.tsx';

const num = (n: number) => n.toLocaleString('fr');

export function WordSeries({ id, step: raw }: { id: string; step: string }) {
  const d = wordDeck(id),
    step = +raw as Step;
  return d && WORD_STEPS[step] ? <Series d={d} step={step} /> : null;
}
function Series({ d, step }: { d: WordDeck; step: Step }) {
  const hear = (w: Word) => {
    if (canSay(w.a)) play(w.a, w.kana);
  };
  return (
    <CardRun
      items={step === 1 ? d.ws : shuffle(d.ws)}
      ask={WORD_STEPS[step].ask}
      style={tint(d)}
      mark={wordsKey(d, step)}
      hearFront={step === 2 ? hear : undefined}
      hearBack={step === 2 ? undefined : hear}
      card={(w, p) => <WordFlash w={w} d={d} step={step} {...p} />}
      end={(missed) => <End d={d} step={step} missed={missed} />}
    />
  );
}
function End({ d, step, missed }: { d: WordDeck; step: Step; missed: Word[] }) {
  const nx = nextWords(d.l);
  return (
    <RunEnd
      style={tint(d)}
      name={`Mots ${d.l}`}
      total={d.ws.length}
      missed={missed.length}
      praise={step === 3 ? 'Vous sauriez les dire sans aide.' : 'Rien à reprendre.'}
      next={
        nx && {
          to: `#/serie-mots/${nx.d.id}/${nx.step}`,
          label: nx.d === d ? `Étape suivante : ${WORD_STEPS[nx.step].name.toLowerCase()}` : `Suite : ${nx.d.fr}`,
        }
      }
    >
      <Rows ws={missed} />
    </RunEnd>
  );
}

/** Home page entry: the next theme of words of the reader's level. */
export function NextWords() {
  const nx = nextWords();
  if (!nx) return null;
  const { d, step } = nx;
  return (
    <button
      className="panel flex w-full items-center gap-3.5 px-4 py-3 transition-transform duration-75 active:translate-y-[3px]"
      style={tint(d)}
      onClick={() => go(`#/serie-mots/${d.id}/${step}`)}
    >
      <b className="font-jp text-[52px] leading-none font-bold text-[var(--k)] dark:text-gold" lang="ja">
        {d.c}
      </b>
      <span className="min-w-0 flex-1">
        <b className="block font-hd text-lg leading-tight font-bold">
          Mots {d.l} : {d.fr}
        </b>
        <small className="block text-[15px] leading-snug text-muted">
          {WORD_STEPS[step].name} {pl(d.ws.length, 'carte')}
        </small>
      </span>
      <Rings done={(s) => wordsDone(d, s)} current={step} />
    </button>
  );
}

const Rows = ({ ws, list }: { ws: Word[]; list?: string }) => (
  <ul className="wl">
    {ws.map((w) => (
      <li key={w.id} className={cards.has(w.key) ? 'bg-goodbg!' : ''}>
        <Say a={w.a} t={w.kana} />
        <button className="wline" onClick={() => (list ? leave(list, '#/mot/' + w.id) : go('#/mot/' + w.id))}>
          <b lang="ja">{w.jp}</b>
          <span lang="ja">{w.jp !== w.kana ? w.kana : ''}</span>
          <small>{w.fr}</small>
        </button>
      </li>
    ))}
  </ul>
);
/** Every word of a level on one page. Series far from the screen are not laid out: N1 has 2,652 words. */
function AllWords({ line, decks }: { line: LineId; decks: WordDeck[] }) {
  const list = 'mots-' + line;
  useReturn(list);
  return (
    <>
      <p className="text-base text-muted">Touchez un mot pour sa fiche. En vert, ceux que vous avez appris.</p>
      {decks.map((d) => (
        <section
          key={d.id}
          className="flex flex-col gap-2.5 [content-visibility:auto]"
          style={{ containIntrinsicSize: `auto ${50 + d.ws.length * 72}px` }}
        >
          <h2 className="pt-2 text-[22px] leading-tight font-bold">{d.fr}</h2>
          <Rows ws={d.ws} list={list} />
        </section>
      ))}
    </>
  );
}
const Tiles = ({ decks, list }: { decks: WordDeck[]; list: string }) => (
  <ul className="grid grid-cols-2 gap-2.5 min-[960px]:grid-cols-3">
    {decks.map((x) => (
      <li key={x.id} style={tint(x)}>
        <button
          className="panel flex size-full min-h-[118px] flex-col gap-0.5 p-3.5 transition-transform duration-75 active:translate-y-[3px]"
          onClick={() => leave(list, '#/mots/' + x.id)}
        >
          <span className="flex w-full items-center gap-3">
            <Seal c={x.c} />
            <Rings done={(s) => wordsDone(x, s)} />
          </span>
          <b className="mt-auto pt-3 font-hd text-lg leading-tight font-bold">{x.fr}</b>
          <small className="w-full truncate text-base leading-snug text-muted">
            {x.ws
              .slice(0, 4)
              .map((w) => firstMeaning(w.fr))
              .join(', ')}
          </small>
        </button>
      </li>
    ))}
  </ul>
);

export function Words({ id, all }: { id: string; all?: boolean }) {
  useStore();
  const d = wordDeck(id);
  if (d) return <Deck d={d} />;
  const line = KANJI_LINES.includes(id as LineId) ? (id as LineId) : kanjiLevel();
  return <Level line={line} whole={!!all} />;
}
function Level({ line, whole }: { line: LineId; whole: boolean }) {
  const list = 'series-mots-' + line;
  useReturn(list);
  const decks = wordDecks(line),
    own = decks.filter((d) => !isExtra(d)),
    more = decks.filter(isExtra),
    all = [...new Set(decks.flatMap((d) => d.ws))],
    k = wordsKnown(all),
    nx = nextWords(line),
    w = nx && (nx.d.ws.find((x) => !cards.has(x.key)) ?? nx.d.ws[0]);
  return (
    <div className="page">
      <Top
        jp="単語"
        title="Mots"
        sub={k ? `${num(k)} sur ${num(all.length)} appris` : `${num(all.length)} mots en ${line}`}
        line={line}
      />
      <Kinds at="mots" />
      <nav className="seg" aria-label="Niveau">
        {KANJI_LINES.map((l) => (
          <button
            key={l}
            role="radio"
            aria-checked={l === line}
            onClick={() => location.replace(`#/mots/${l}${whole ? '/tous' : ''}`)}
          >
            {l}
          </button>
        ))}
      </nav>
      <nav className="seg" aria-label="Affichage">
        <button role="radio" aria-checked={!whole} onClick={() => location.replace('#/mots/' + line)}>
          Séries de cartes
        </button>
        <button role="radio" aria-checked={whole} onClick={() => location.replace(`#/mots/${line}/tous`)}>
          Tous les mots
        </button>
      </nav>
      {whole ? (
        <AllWords line={line} decks={decks} />
      ) : (
        <>
          {nx && w ? (
            <CardPile
              style={tint(nx.d)}
              seal={nx.d.c}
              title={nx.d.fr}
              done={(s) => wordsDone(nx.d, s)}
              step={nx.step}
              to={`#/serie-mots/${nx.d.id}/${nx.step}`}
              cta={`${WORD_STEPS[nx.step].name} ${pl(nx.d.ws.length, 'carte')}`}
            >
              <span
                className={`font-jp leading-[1.4] font-bold ${w.jp.length < 4 ? 'text-[64px]' : 'text-[38px]'}`}
                lang="ja"
              >
                {w.jp}
              </span>
              <span className="px-14 font-hd text-lg leading-tight text-muted">{WORD_STEPS[nx.step].how}</span>
            </CardPile>
          ) : (
            <Bubble mood="happy">
              <h2>Tous les mots {line} sont vus</h2>
              <p>Ils reviennent maintenant dans vos révisions.</p>
            </Bubble>
          )}
          <h2 className="mt-3 text-[22px] leading-tight font-bold">
            {THEMED.includes(line) ? `Les thèmes ${line}` : `Les séries ${line}, du plus courant au plus rare`}
          </h2>
          <Tiles decks={own} list={list} />
          {more.length > 0 && (
            <>
              <h2 className="mt-3 text-[22px] leading-tight font-bold">Pour la vie de tous les jours</h2>
              <p className="-mt-2 text-base text-muted">
                Des thèmes en plus, du niveau {line}. Beaucoup de ces mots manquent aux listes du JLPT.
              </p>
              <Tiles decks={more} list={list} />
            </>
          )}
        </>
      )}
    </div>
  );
}
function Deck({ d }: { d: WordDeck }) {
  const nx = ALL_STEPS.find((s) => !wordsDone(d, s)),
    list = 'serie-' + d.id;
  useReturn(list);
  return (
    <div className="page" style={tint(d)}>
      <Bar title={d.fr}>
        <span className="muted">
          {wordsKnown(d.ws)} / {d.ws.length}
        </span>
        <Badge line={d.l} />
      </Bar>
      <StepList steps={WORD_STEPS} done={(s) => wordsDone(d, s)} to={'#/serie-mots/' + d.id} />
      <button className="cta" onClick={() => go(`#/serie-mots/${d.id}/${nx ?? 3}`)}>
        {nx ? `${WORD_STEPS[nx].name} ${pl(d.ws.length, 'carte')}` : 'Redire toute la série'}
      </button>
      {!isExtra(d) && (
        <button className="ghostb" onClick={() => go(`#/lecon/${d.id}/w`)}>
          Leçon guidée, avec questions
        </button>
      )}
      <h2>Les {d.ws.length} mots</h2>
      <Rows ws={d.ws} list={list} />
      <Watch on={d.id} />
    </div>
  );
}
