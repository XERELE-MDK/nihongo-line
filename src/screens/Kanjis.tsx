import { useLayoutEffect } from 'react';
import { canSay, play } from '../lib/audio.ts';
import {
  ALL_STEPS,
  deckById,
  deckDone,
  deckKey,
  deckName,
  decksOf,
  KANJI_LINES,
  KANJI_STEPS,
  kanjiKnown,
  kanjiLevel,
  nextDeck,
  tint,
} from '../lib/series.ts';
import { cards, useStore } from '../lib/store.ts';
import type { KanjiDeck, KanjiInfo, LineId, Step } from '../lib/types.ts';
import { go, pl, shuffle } from '../lib/util.ts';
import { KanjiFlash, wordFor } from '../ui/KanjiFlash.tsx';
import { Badge, Bar, Bubble, Top } from '../ui/parts.tsx';
import { CardPile, CardRun, Kinds, Rings, RunEnd, StepList } from '../ui/Series.tsx';
import { KanjiTiles } from './Search.tsx';

const chars = (ks: KanjiInfo[]) => ks.map((k) => k.c);

export function KanjiSeries({ id, step: raw }: { id: string; step: string }) {
  const d = deckById(id),
    step = +raw as Step;
  return d && KANJI_STEPS[step] ? <Series d={d} step={step} /> : null;
}
function Series({ d, step }: { d: KanjiDeck; step: Step }) {
  return (
    <CardRun
      items={step === 1 ? d.ks : shuffle(d.ks)}
      ask={KANJI_STEPS[step].ask}
      style={tint(d)}
      mark={deckKey(d, step)}
      aids={step !== 3}
      hearBack={(k) => {
        const w = wordFor(k);
        if (step === 2 && w && canSay(w.a)) play(w.a, w.kana);
      }}
      card={(k, p) => <KanjiFlash x={k} step={step} {...p} />}
      end={(missed) => <End d={d} step={step} missed={missed} />}
    />
  );
}
function End({ d, step, missed }: { d: KanjiDeck; step: Step; missed: KanjiInfo[] }) {
  const nx = nextDeck(d.l);
  return (
    <RunEnd
      style={tint(d)}
      name={`Kanji ${d.l}`}
      total={d.ks.length}
      missed={missed.length}
      praise={step === 3 ? 'Vous sauriez les écrire sans modèle.' : 'Rien à reprendre.'}
      next={
        nx && {
          to: `#/serie-kanji/${nx.d.id}/${nx.step}`,
          label:
            nx.d === d ? `Étape suivante : ${KANJI_STEPS[nx.step].name.toLowerCase()}` : `Suite : ${deckName(nx.d)}`,
        }
      }
    >
      <KanjiTiles ks={chars(missed)} />
    </RunEnd>
  );
}

/** Home page entry: the next dozen kanji of the reader's level. */
export function NextKanji() {
  const nx = nextDeck();
  if (!nx) return null;
  const { d, step } = nx,
    k = d.ks.find((x) => !cards.has(x.key)) ?? d.ks[0];
  return (
    <button
      className="panel flex w-full items-center gap-3.5 px-4 py-3 transition-transform duration-75 active:translate-y-[3px]"
      style={tint(d)}
      onClick={() => go(`#/serie-kanji/${d.id}/${step}`)}
    >
      <b className="font-jp text-[52px] leading-none font-bold text-[var(--k)] dark:text-gold" lang="ja">
        {k.c}
      </b>
      <span className="min-w-0 flex-1">
        <b className="block font-hd text-lg leading-tight font-bold">
          {deckName(d)} du {d.l}
        </b>
        <small className="block text-[15px] leading-snug text-muted">
          {KANJI_STEPS[step].name} {pl(d.ks.length, 'carte')}
        </small>
      </span>
      <Rings done={(s) => deckDone(d, s)} current={step} />
    </button>
  );
}

/** Where the grid was left, so that closing a kanji's page comes back to the same row. */
const left = new Map<LineId, number>();
/** Every kanji of a level on one page, in the order of the series. */
function AllKanji({ line, ks }: { line: LineId; ks: KanjiInfo[] }) {
  useLayoutEffect(() => {
    scrollTo(0, left.get(line) ?? 0);
    left.delete(line);
  }, [line]);
  return (
    <>
      <h2 className="mt-1 text-[22px] leading-tight font-bold">
        Les {ks.length.toLocaleString('fr')} kanji {line}
      </h2>
      <p className="-mt-2 text-base text-muted">Touchez un kanji pour sa fiche. En vert, ceux que vous avez appris.</p>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(74px,1fr))] gap-2">
        {ks.map((k) => (
          <li key={k.c}>
            <button
              className={`flex w-full flex-col items-center gap-0.5 rounded-2xl border-2 px-1 pt-1.5 pb-2 ${cards.has(k.key) ? 'border-good bg-goodbg' : 'border-rule bg-surface'}`}
              onClick={() => {
                left.set(line, scrollY);
                go('#/kanji/' + k.c);
              }}
            >
              <b className="font-jp text-[38px] leading-[1.2] font-bold" lang="ja">
                {k.c}
              </b>
              <small className="w-full truncate text-center text-[13px] leading-tight text-muted">
                {k.fr.split(', ')[0]}
              </small>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

export function Kanjis({ id, all: whole }: { id: string; all?: boolean }) {
  useStore();
  const d = deckById(id);
  if (d) return <Deck d={d} />;
  const line = KANJI_LINES.includes(id as LineId) ? (id as LineId) : kanjiLevel(),
    decks = decksOf(line),
    all = decks.flatMap((x) => x.ks),
    k = kanjiKnown(all),
    nx = nextDeck(line);
  return (
    <div className="page">
      <Top
        jp="漢字"
        title="Kanji"
        sub={k ? `${k} sur ${all.length} appris` : `${all.length} kanji en ${line}`}
        line={line}
      />
      <Kinds at="kanjis" />
      <nav className="seg" aria-label="Niveau">
        {KANJI_LINES.map((l) => (
          <button
            key={l}
            role="radio"
            aria-checked={l === line}
            onClick={() => location.replace(`#/kanjis/${l}${whole ? '/tous' : ''}`)}
          >
            {l}
          </button>
        ))}
      </nav>
      <nav className="seg" aria-label="Affichage">
        <button role="radio" aria-checked={!whole} onClick={() => location.replace('#/kanjis/' + line)}>
          Séries de cartes
        </button>
        <button role="radio" aria-checked={!!whole} onClick={() => location.replace(`#/kanjis/${line}/tous`)}>
          Tous les kanji
        </button>
      </nav>
      {whole ? (
        <AllKanji line={line} ks={all} />
      ) : (
        <>
          {' '}
          {nx ? (
            <CardPile
              style={tint(nx.d)}
              seal="漢"
              title={deckName(nx.d)}
              done={(s) => deckDone(nx.d, s)}
              step={nx.step}
              to={`#/serie-kanji/${nx.d.id}/${nx.step}`}
              cta={`${KANJI_STEPS[nx.step].name} ${pl(nx.d.ks.length, 'carte')}`}
            >
              <span className="font-jp text-[88px] leading-[1.2] font-bold" lang="ja">
                {(nx.d.ks.find((x) => !cards.has(x.key)) ?? nx.d.ks[0]).c}
              </span>
              <span className="px-14 font-hd text-lg leading-tight text-muted">{KANJI_STEPS[nx.step].how}</span>
            </CardPile>
          ) : (
            <Bubble mood="happy">
              <h2>Tous les kanji {line} sont vus</h2>
              <p>Ils reviennent maintenant dans vos révisions.</p>
            </Bubble>
          )}
          <h2 className="mt-3 text-[22px] leading-tight font-bold">Les séries {line}</h2>
          <ul className="grid grid-cols-2 gap-2.5 min-[960px]:grid-cols-3">
            {decks.map((x) => (
              <li key={x.id} style={tint(x)}>
                <button
                  className="panel flex size-full min-h-[112px] flex-col gap-1 p-3.5 transition-transform duration-75 active:translate-y-[3px]"
                  onClick={() => go('#/kanjis/' + x.id)}
                >
                  <span className="flex w-full items-center">
                    <b className="font-jp text-[34px] leading-none font-bold text-[var(--k)] dark:text-gold" lang="ja">
                      {x.ks[0].c}
                    </b>
                    <Rings done={(s) => deckDone(x, s)} />
                  </span>
                  <b className="mt-auto pt-2 font-hd text-lg leading-tight font-bold">{deckName(x)}</b>
                  <span className="w-full truncate font-jp text-base leading-snug text-muted" lang="ja">
                    {chars(x.ks.slice(1, 7)).join(' ')}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
function Deck({ d }: { d: KanjiDeck }) {
  const nx = ALL_STEPS.find((s) => !deckDone(d, s));
  return (
    <div className="page" style={tint(d)}>
      <Bar title={deckName(d)}>
        <span className="muted">
          {kanjiKnown(d.ks)} / {d.ks.length}
        </span>
        <Badge line={d.l} />
      </Bar>
      <StepList steps={KANJI_STEPS} done={(s) => deckDone(d, s)} to={'#/serie-kanji/' + d.id} />
      <button className="cta" onClick={() => go(`#/serie-kanji/${d.id}/${nx ?? 3}`)}>
        {nx ? `${KANJI_STEPS[nx].name} ${pl(d.ks.length, 'carte')}` : 'Réécrire toute la série'}
      </button>
      <h2>Les {d.ks.length} kanji</h2>
      <KanjiTiles ks={chars(d.ks)} />
    </div>
  );
}
