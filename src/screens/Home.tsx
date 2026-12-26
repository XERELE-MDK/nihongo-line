import { useEffect, useState } from 'react';
import { D, LINE_NAME, LINES, PART, parts } from '../lib/data.ts';
import { dayOf } from '../lib/fsrs.ts';
import { nextSeries } from '../lib/series.ts';
import { days as studied, done, due, pending, S, set, streak, useStore, cutOff } from '../lib/store.ts';
import type { LineId, Part, StationInfo } from '../lib/types.ts';
import { go, pl } from '../lib/util.ts';
import { Badge, Bubble, Icon, Kippu, Noren, Scene, Seal } from '../ui/parts.tsx';
import { Pile } from './Expressions.tsx';
import { NextScene } from './Immersion.tsx';
import { NextKana } from './Kanas.tsx';
import { NextKanji } from './Kanjis.tsx';
import { NextWords } from './Words.tsx';

const BLURB: Record<LineId, string> = {
  K: 'Lire les deux alphabets',
  N5: 'Les bases du quotidien',
  N4: 'Tenir une conversation simple',
  N3: 'Vocabulaire et kanji courants',
  N2: 'Vocabulaire et kanji avancés',
  N1: 'Vocabulaire et kanji experts',
};
export const SEAL: Record<Part, { c: string; k: string }> = {
  a: { c: '仮', k: 'kana' },
  w: { c: '語', k: 'voc' },
  k: { c: '漢', k: 'kan' },
  g: { c: '文', k: 'gra' },
};
const partDone = (s: StationInfo, p: Part) => done.has(`${s.id}/${p}`);
const full = (s: StationInfo) => parts(s).every((p) => partDone(s, p));
const hello = (h: number) => (h < 4 || h >= 18 ? 'こんばんは' : h < 11 ? 'おはよう' : 'こんにちは');

/** One workshop per skill: progress on the line, and a way into the next lesson of that kind. */
function Shop({ p, line }: { p: Part; line: StationInfo[] }) {
  const all = line.filter((s) => parts(s).includes(p)),
    next = all.find((s) => !partDone(s, p)),
    k = all.filter((s) => partDone(s, p)).length;
  return (
    <li>
      <button
        className={`panel k-${SEAL[p].k} relative flex size-full flex-col gap-[9px] overflow-hidden px-[13px] pt-[27px] pb-[13px] transition-transform duration-75 active:translate-y-1 active:shadow-press`}
        onClick={() => go(`#/lecon/${(next ?? all[0]).id}/${p}`)}
      >
        <Noren />
        <span className="flex items-center gap-2 max-[350px]:flex-col max-[350px]:items-start">
          <Seal {...SEAL[p]} small />
          <b className="font-hd text-[17px] leading-tight font-bold">{PART[p]}</b>
        </span>
        <small className="min-h-[2.5em] text-sm leading-tight text-muted">
          {next ? next.fr : 'Tout est fait. Refaire un tour ?'}
        </small>
        <i className="mt-auto block h-[9px] w-full overflow-hidden rounded-[5px] bg-soft">
          <u className="block h-full rounded-[5px] bg-[var(--k)]" style={{ width: `${(k / all.length) * 100}%` }} />
        </i>
        <small className="text-sm leading-tight text-muted">
          {k} sur {all.length}
        </small>
      </button>
    </li>
  );
}
const Fact = ({ n, label, to }: { n: number | string; label: string; to: string }) => (
  <button
    className="min-h-[68px] border-dashed border-rule px-1.5 pt-[9px] pb-2.5 text-center not-first:border-l-2"
    onClick={() => go(to)}
  >
    <b className="block font-hd text-[26px] leading-tight font-extrabold max-[350px]:text-[22px]">{n}</b>
    <span className="block text-sm leading-tight font-bold text-muted">{label}</span>
  </button>
);
function Levels() {
  return (
    <nav className="grid grid-cols-6 gap-1.5" aria-label="Niveau">
      {LINES.map((l) => {
        const on = S.level === l,
          look = on
            ? `translate-y-[3px] border-[var(--c)] bg-[var(--c)] after:bg-current ${l === 'N3' ? 'text-[#33243A]' : 'text-white'}`
            : 'border-rule bg-surface shadow-[0_3px_0_var(--edge)] after:bg-[var(--c)]';
        return (
          <button
            key={l}
            className={`l-${l} relative h-[46px] rounded-[14px] border-2 text-center font-hd text-[17px] leading-none font-bold after:absolute after:inset-x-1/4 after:bottom-[5px] after:h-1 after:rounded-sm ${look}`}
            aria-pressed={on}
            aria-label={`Ligne ${LINE_NAME[l]}`}
            onClick={() => set({ level: l })}
          >
            {l === 'K' ? 'かな' : l}
          </button>
        );
      })}
    </nav>
  );
}
function Track({ at }: { at: number }) {
  return (
    <i
      className="relative mt-3.5 block h-5 rounded-[10px] bg-soft before:absolute before:inset-x-2 before:bottom-1 before:h-1 before:bg-[repeating-linear-gradient(90deg,var(--muted)_0_6px,transparent_6px_14px)] before:opacity-60"
      aria-hidden
    >
      <u className="absolute inset-y-0 left-0 min-w-5 rounded-[10px] bg-[var(--c)]" style={{ width: `${at * 100}%` }} />
      <span className="absolute -top-[19px] -ml-5" style={{ left: `calc(20px + (100% - 40px) * ${at})` }}>
        <Kippu s={40} />
      </span>
    </i>
  );
}
function Stop({ s, here }: { s: StationInfo; here: boolean }) {
  const ok = full(s);
  return (
    <li className={here ? 'here' : ''}>
      {here ? (
        <span className="relative -ml-[5px]">
          <Kippu s={50} />
        </span>
      ) : (
        <i
          className={`relative ml-1.5 grid size-8 place-items-center rounded-full border-5 border-[var(--c)] ${ok ? 'bg-[var(--c)] text-white' : 'bg-surface'}`}
        >
          {ok && <Icon n="check" s={16} />}
        </i>
      )}
      <button
        className={`grid min-h-16 w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2.5 rounded-2xl px-3.5 py-[9px] shadow-edge transition-transform duration-75 active:translate-y-1 active:shadow-press ${here ? 'border-3 border-[var(--c)] bg-goldbg' : 'border-2 border-rule bg-surface'} ${ok ? 'opacity-80' : ''}`}
        onClick={() => go('#/station/' + s.id)}
      >
        <b className="text-lg leading-tight font-bold">{s.fr}</b>
        <small className="font-hd text-[15px] leading-tight font-medium text-muted">{S.romaji ? s.ro : s.kana}</small>
        <em
          className={`col-start-2 row-span-2 row-start-1 max-w-[5.5em] text-right font-jp leading-tight font-bold not-italic ${s.jp.length > 3 ? 'text-lg' : 'text-[25px]'}`}
          lang="ja"
        >
          {s.jp}
        </em>
      </button>
    </li>
  );
}

export function Home() {
  useStore();
  const [all, setAll] = useState(false),
    line = D.lines[S.level],
    at = line.findIndex((s) => !full(s)),
    over = at < 0;
  const st = line[over ? line.length - 1 : at],
    left = line.filter((s) => !full(s)).length,
    gone = line.length - left;
  const n = due().filter((k) => D.byKey.has(k)).length,
    now = studied.get(dayOf(Date.now())) ?? 0,
    run = streak();
  const days = S.examDate ? Math.ceil((+new Date(S.examDate) - Date.now()) / 864e5) : 0;
  const nextPart = parts(st).find((p) => !partDone(st, p)),
    begun = parts(st).some((p) => partDone(st, p));
  useEffect(() => {
    setAll(false);
    scrollTo(0, 0);
  }, [S.level]);
  const from = all ? 0 : Math.max(0, (over ? line.length : at) - 1),
    show = all ? line : line.slice(from, from + 6);
  return (
    <div className={`page home l-${S.level}`}>
      <Scene line={S.level} tall>
        <div>
          <h1 lang="ja">{hello(new Date().getHours())}</h1>
          <p>{S.user || 'Bienvenue à bord'}</p>
        </div>
        <button
          className="relative grid size-[46px] flex-none place-items-center rounded-full bg-glass text-ink"
          aria-label="Profil et réglages"
          onClick={() => go('#/profil')}
        >
          <Icon n="me" />
          {(cutOff() || (S.token && pending() > 0)) && (
            <i className="absolute top-px right-px size-3 rounded-full border-2 border-surface bg-cta" />
          )}
        </button>
      </Scene>
      <div className="relative -mt-[52px] grid grid-cols-3 rounded-[18px] border-2 border-rule bg-glass min-[960px]:mx-auto min-[960px]:w-full min-[960px]:max-w-[560px]">
        <Fact n={run} label={`${run > 1 ? 'jours' : 'jour'} d’affilée`} to="#/profil" />
        <Fact n={now} label={`${now > 1 ? 'exercices' : 'exercice'} aujourd’hui`} to="#/reviser" />
        <Fact
          n={days > 0 ? days : '?'}
          label={days > 0 ? `${days > 1 ? 'jours' : 'jour'} avant l’examen` : 'date d’examen'}
          to={S.examDate ? '#/examen' : '#/profil'}
        />
      </div>
      <div className="flex flex-col gap-[22px] min-[960px]:mt-1.5 min-[960px]:flex-row min-[960px]:items-start min-[960px]:gap-14">
        <div className="now flex min-w-0 flex-1 flex-col gap-[18px]">
          {nextSeries() && (
            <>
              <h2>Vos expressions du jour</h2>
              <Pile />
            </>
          )}
          <NextScene />
          {S.level === 'K' ? (
            <NextKana />
          ) : (
            <>
              <NextWords />
              <NextKanji />
            </>
          )}
          {n > 0 && (
            <button
              className="flex w-full items-center gap-3.5 rounded-[18px] bg-night px-4 py-2.5 text-lg leading-tight font-bold text-[#FFF3DC] shadow-[0_5px_0_var(--nighte)]"
              onClick={() => go('#/cartes')}
            >
              <b className="pt-1 font-hd text-[34px] leading-none font-extrabold">{n}</b>
              <span className="flex-1">
                {n > 1 ? 'cartes à réviser' : 'carte à réviser'}
                <small className="block text-[15px] font-normal">Juste avant de les oublier</small>
              </span>
              <Icon n="next" s={22} />
            </button>
          )}
          <h2>Le parcours JLPT</h2>
          <Levels />
          {over || !nextPart ? (
            <Bubble mood="happy">
              <h2>Terminus !</h2>
              <p>Toute la ligne {LINE_NAME[S.level]} est parcourue. Un examen blanc pour vérifier ?</p>
              <button className="ghostb" onClick={() => go('#/examen')}>
                Passer un examen
              </button>
            </Bubble>
          ) : (
            <Bubble mood={now ? 'happy' : 'calm'}>
              <h2>{begun ? 'On continue ?' : 'En voiture !'}</h2>
              <p>
                « {st.fr} », partie {PART[nextPart].toLowerCase()}.
              </p>
              <button className="ghostb" onClick={() => go(`#/lecon/${st.id}/${nextPart}`)}>
                {begun ? 'Continuer' : 'Commencer'}
              </button>
            </Bubble>
          )}
          <button className="panel block w-full px-4 pt-3.5 pb-4" onClick={() => go('#/station/' + st.id)}>
            <span className="flex items-baseline justify-between gap-2.5">
              <b className="font-hd text-[19px] leading-tight font-bold">
                {over ? 'Terminus' : 'Prochain arrêt'} : {S.romaji ? st.ro : st.kana}
              </b>
              <small className="text-[15px] text-muted">
                {gone} sur {line.length}
              </small>
            </span>
            <Track at={gone / line.length} />
          </button>
          {days > 0 && left > 0 && (
            <p className="text-base text-muted">
              Pour finir la ligne {LINE_NAME[S.level]} à temps :{' '}
              {left / days >= 1
                ? pl(Math.ceil(left / days), 'station') + ' par jour'
                : pl(Math.ceil(left / (days / 7)), 'station') + ' par semaine'}
              .
            </p>
          )}
          <h2>Leçons du niveau {LINE_NAME[S.level]}</h2>
          <ul className="grid grid-cols-2 gap-x-3.5 gap-y-4">
            {(['a', 'w', 'k', 'g'] as Part[])
              .filter((p) => line.some((s) => parts(s).includes(p)))
              .map((p) => (
                <Shop key={p} p={p} line={line} />
              ))}
          </ul>
        </div>
        <section className="mapw min-w-0 flex-1">
          <h2>{BLURB[S.level]}</h2>
          <ol className="map">
            {show.map((s) => (
              <Stop key={s.id} s={s} here={s === st && !over} />
            ))}
          </ol>
          {(all || line.length > show.length) && (
            <button className="ghostb" onClick={() => setAll(!all)}>
              {all ? 'Réduire la ligne' : `Voir les ${line.length} stations`}
            </button>
          )}
        </section>
      </div>
    </div>
  );
}

export function Welcome() {
  const [l, setL] = useState<LineId>('K');
  return (
    <div className={`page welcome l-${l}`}>
      <Scene line={l} tall>
        <div>
          <h1 lang="ja">ようこそ</h1>
          <p>Bienvenue sur Nihongo Line</p>
        </div>
      </Scene>
      <Bubble mood="happy">
        <h2>Où montez-vous ?</h2>
        <p>Je suis Kippu, votre chef de gare. Choisissez votre ligne, vous pourrez en changer.</p>
      </Bubble>
      <ul className="panel divide-y divide-rule overflow-hidden">
        {LINES.map((x) => (
          <li key={x}>
            <button
              className={`flex min-h-[60px] w-full items-center gap-3.5 px-3.5 py-2 ${l === x ? 'bg-soft font-bold' : ''}`}
              aria-pressed={l === x}
              onClick={() => setL(x)}
            >
              <Badge line={x} />
              <span>{x === 'K' ? 'Je débute, je ne lis pas les kana' : BLURB[x]}</span>
            </button>
          </li>
        ))}
      </ul>
      <button className="cta" onClick={() => set({ welcomed: true, level: l })}>
        Partir de la ligne {LINE_NAME[l]}
      </button>
      <button className="ghostb" onClick={() => go('#/connexion')}>
        J’ai déjà un profil sur le PC
      </button>
    </div>
  );
}
