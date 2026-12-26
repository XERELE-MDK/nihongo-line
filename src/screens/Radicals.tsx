import { canSay, play } from '../lib/audio.ts';
import { D } from '../lib/data.ts';
import { leave, useReturn } from '../lib/scroll.ts';
import {
  ALL_STEPS,
  nextRadicals,
  RADICAL_STEPS,
  radicalDeck,
  radicalDecks,
  radicalsDone,
  radicalsKey,
  tint,
} from '../lib/series.ts';
import { cards, useStore } from '../lib/store.ts';
import type { RadicalCard, RadicalDeck, Step } from '../lib/types.ts';
import { go, pl, shuffle } from '../lib/util.ts';
import { Bar, Bubble } from '../ui/parts.tsx';
import { RadicalFlash, Shape } from '../ui/RadicalFlash.tsx';
import { CardPile, CardRun, Rings, RunEnd, StepList } from '../ui/Series.tsx';

const known = (xs: RadicalCard[]) => xs.filter((x) => cards.has(x.key)).length;
const range = (d: RadicalDeck) => `${d.n * 12 + 1} à ${d.n * 12 + d.rs.length}`,
  nameOf = (d: RadicalDeck) => 'Radicaux ' + range(d);
const Tiles = ({ rs, list }: { rs: RadicalCard[]; list: string }) => (
  <ul className="grid grid-cols-[repeat(auto-fill,minmax(74px,1fr))] gap-2">
    {rs.map((x) => (
      <li key={x.key}>
        <button
          className={`flex size-full flex-col items-center gap-1 rounded-2xl border-2 px-1 pt-2 pb-2 ${cards.has(x.key) ? 'border-good bg-goodbg' : 'border-rule bg-surface'}`}
          onClick={() => leave(list, '#/radical/' + x.n)}
        >
          <Shape x={x} s={42} />
          <small className="w-full truncate text-center text-[13px] leading-tight text-muted">
            {x.fr.split(', ')[0]}
          </small>
        </button>
      </li>
    ))}
  </ul>
);

export function RadicalSeries({ id, step: raw }: { id: string; step: string }) {
  const d = radicalDeck(id),
    step = +raw as Step;
  if (!d || !RADICAL_STEPS[step]) return null;
  return (
    <CardRun
      items={step === 1 ? d.rs : shuffle(d.rs)}
      ask={RADICAL_STEPS[step].ask}
      style={tint(d)}
      mark={radicalsKey(d, step)}
      aids={false}
      hearBack={(x) => {
        if (canSay(x.a)) play(x.a, x.name);
      }}
      card={(x, p) => <RadicalFlash x={x} step={step} {...p} />}
      end={(missed) => <End d={d} step={step} missed={missed} />}
    />
  );
}
function End({ d, step, missed }: { d: RadicalDeck; step: Step; missed: RadicalCard[] }) {
  const nx = nextRadicals();
  return (
    <RunEnd
      style={tint(d)}
      name="Radicaux"
      total={d.rs.length}
      missed={missed.length}
      praise={step === 2 ? 'Vous les repérez dans un kanji inconnu.' : 'Rien à reprendre.'}
      next={
        nx && {
          to: `#/serie-radicaux/${nx.d.id}/${nx.step}`,
          label:
            nx.d === d
              ? `Étape suivante : ${RADICAL_STEPS[nx.step].name.toLowerCase()}`
              : `Suite : ${nameOf(nx.d).toLowerCase()}`,
        }
      }
    >
      <Tiles rs={missed} list="fin" />
    </RunEnd>
  );
}

export function Radicals({ id }: { id?: string }) {
  useStore();
  const d = id && radicalDeck(id);
  return d ? <Deck d={d} /> : <All />;
}
function All() {
  useReturn('radicaux');
  const decks = radicalDecks(),
    nx = nextRadicals(),
    n = known(D.radicals),
    total = Object.keys(D.kanji).length;
  // Share of the kanji whose radical is known once this series and those before it are done.
  let seen = 0;
  const share = decks.map((d) => Math.round(((seen += d.rs.reduce((a, x) => a + x.ks.length, 0)) / total) * 100));
  return (
    <div className="page">
      <Bar title="Radicaux">
        <span className="muted">
          {n} / {D.radicals.length}
        </span>
      </Bar>
      {nx ? (
        <CardPile
          style={tint(nx.d)}
          seal="部"
          title={nameOf(nx.d)}
          done={(s) => radicalsDone(nx.d, s)}
          step={nx.step}
          to={`#/serie-radicaux/${nx.d.id}/${nx.step}`}
          cta={`${RADICAL_STEPS[nx.step].name} ${pl(nx.d.rs.length, 'carte')}`}
        >
          <Shape x={nx.d.rs.find((x) => !cards.has(x.key)) ?? nx.d.rs[0]} s={92} />
          <span className="px-14 pt-1 font-hd text-lg leading-tight text-muted">{RADICAL_STEPS[nx.step].how}</span>
        </CardPile>
      ) : (
        <Bubble mood="happy">
          <h2>Tous les radicaux sont vus</h2>
          <p>Ils reviennent maintenant dans vos révisions.</p>
        </Bubble>
      )}
      <h2>Les séries</h2>
      <p className="-mt-2 text-base text-muted">
        Du plus fréquent au plus rare. Le pourcentage dit dans combien de kanji de l’application vous reconnaîtrez le
        radical, une fois la série finie.
      </p>
      <ul className="grid grid-cols-2 gap-2.5 min-[960px]:grid-cols-3">
        {decks.map((x) => (
          <li key={x.id} style={tint(x)}>
            <button
              className="panel flex size-full flex-col gap-2 p-3.5 transition-transform duration-75 active:translate-y-[3px]"
              onClick={() => leave('radicaux', '#/radicaux/' + x.id)}
            >
              <span className="flex w-full items-center">
                <b className="font-hd text-2xl leading-none font-extrabold">{share[x.n]} %</b>
                <Rings done={(s) => radicalsDone(x, s)} />
              </span>
              <span className="flex w-full justify-between">
                {x.rs.slice(0, 4).map((r) => (
                  <Shape key={r.key} x={r} s={30} className="stroke-ink" />
                ))}
              </span>
              <b className="mt-auto text-left font-hd text-lg leading-tight font-bold">{range(x)}</b>
            </button>
          </li>
        ))}
      </ul>
      <button className="ghostb" onClick={() => leave('radicaux', '#/structure')}>
        Comprendre la structure des kanji
      </button>
    </div>
  );
}
function Deck({ d }: { d: RadicalDeck }) {
  const nx = ALL_STEPS.find((s) => !radicalsDone(d, s)),
    list = 'radicaux-' + d.id;
  useReturn(list);
  return (
    <div className="page" style={tint(d)}>
      <Bar title={nameOf(d)}>
        <span className="muted">
          {known(d.rs)} / {d.rs.length}
        </span>
      </Bar>
      <StepList steps={RADICAL_STEPS} done={(s) => radicalsDone(d, s)} to={'#/serie-radicaux/' + d.id} />
      <button className="cta" onClick={() => go(`#/serie-radicaux/${d.id}/${nx ?? 3}`)}>
        {nx ? `${RADICAL_STEPS[nx].name} ${pl(d.rs.length, 'carte')}` : 'Réécrire toute la série'}
      </button>
      <h2>Les {d.rs.length} radicaux</h2>
      <Tiles rs={d.rs} list={list} />
    </div>
  );
}
