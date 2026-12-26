import { MotionConfig } from 'motion/react';
import { useEffect, useState, type ReactNode } from 'react';
import { D } from './lib/data.ts';
import { due, S, useStore } from './lib/store.ts';
import { go } from './lib/util.ts';
import { Exam, ExamHome } from './screens/Exam.tsx';
import { Expression, Expressions, Series, Theme } from './screens/Expressions.tsx';
import { Home, Welcome } from './screens/Home.tsx';
import { Bath, Immersion, Immersions } from './screens/Immersion.tsx';
import { AlikePage, AlikeTest, RulePage, RuleTest } from './screens/KanaRules.tsx';
import { Kanas, KanaSeries } from './screens/Kanas.tsx';
import { Kanjis, KanjiSeries } from './screens/Kanjis.tsx';
import { Deck, Lesson, Practice, Station } from './screens/Lesson.tsx';
import { Profile, SignIn } from './screens/Profile.tsx';
import { Cards, ReviewHome } from './screens/Review.tsx';
import { Kanji, Search, Word } from './screens/Search.tsx';
import { Radicals, RadicalSeries } from './screens/Radicals.tsx';
import { RadicalPage, Structure } from './screens/Structure.tsx';
import { Videos } from './screens/Videos.tsx';
import { Words, WordSeries } from './screens/Words.tsx';
import { Drill, FormPage, Topic, VerbPage, Verbs } from './screens/Verbs.tsx';

const TABS = [
  ['', '家', 'Accueil'],
  ['expressions', '札', 'Flashcards'],
  ['reviser', '復', 'Réviser'],
  ['examen', '試', 'Examen'],
  ['chercher', '辞', 'Chercher'],
];
/** Each address starts with #/ and a screen name. `key` remounts a screen when its subject changes. */
const SCREENS: Record<string, (b: string, c: string) => ReactNode> = {
  '': () => <Home />,
  expressions: (b) => (b ? <Theme key={b} id={b} /> : <Expressions />),
  kana: (b) => <Kanas key={b} id={b} />,
  'serie-kana': (b, c) => <KanaSeries key={b + c} id={b} step={c} />,
  regle: (b, c) => (c ? <RuleTest key={b} id={b} /> : <RulePage key={b} id={b} />),
  confondre: (b, c) => (c ? <AlikeTest key={b} s={b} /> : <AlikePage key={b} s={b} />),
  kanjis: (b = '', c) => <Kanjis key={b + c} id={b} all={c === 'tous'} />,
  'serie-kanji': (b, c) => <KanjiSeries key={b + c} id={b} step={c} />,
  mots: (b = '', c) => <Words key={b + c} id={b} all={c === 'tous'} />,
  'serie-mots': (b, c) => <WordSeries key={b + c} id={b} step={c} />,
  structure: () => <Structure />,
  radicaux: (b) => <Radicals key={b} id={b} />,
  'serie-radicaux': (b, c) => <RadicalSeries key={b + c} id={b} step={c} />,
  radical: (b) => <RadicalPage key={b} n={+b} />,
  verbes: (b) => (b ? <Topic key={b} id={b} /> : <Verbs />),
  videos: () => <Videos />,
  verbe: (b) => <VerbPage key={b} jp={b} />,
  forme: (b) => <FormPage key={b} id={b} />,
  exercice: (b) => <Drill key={b} id={b} />,
  immersion: (b, c) => (c ? <Bath key={c} of={c} /> : b ? <Immersion key={b} id={b} /> : <Immersions />),
  reviser: () => <ReviewHome />,
  examen: () => <ExamHome />,
  chercher: () => <Search />,
  station: (b) => <Station key={b} id={b} />,
  lecon: (b, c) => <Lesson key={b + c} id={b} part={c} />,
  liste: (b) => <Deck key={b} kind={b} />,
  seance: (b) => <Practice key={b} kind={b} />,
  serie: (b, c) => <Series key={b + c} id={b} step={c} />,
  expression: (b, c) => <Expression key={b} id={b} n={+c} />,
  cartes: () => <Cards />,
  epreuve: () => <Exam />,
  mot: (b) => <Word key={b} id={+b} />,
  kanji: (b) => <Kanji key={b} c={b} />,
  profil: () => <Profile />,
  connexion: () => <SignIn />,
};
const route = () => decodeURIComponent(location.hash).replace(/^#\/?/, '').split('?')[0].split('/');

function Tabs({ at }: { at: string }) {
  const n = due().filter((k) => D.byKey.has(k)).length;
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-5 flex justify-center border-t-2 border-rule bg-surface px-1.5 pt-2 pb-[calc(var(--bot)+7px)]"
      aria-label="Navigation"
    >
      {TABS.map(([p, seal, label]) => (
        <button
          key={p}
          className={`flex min-h-[58px] max-w-[120px] flex-auto flex-col items-center gap-[3px] text-sm font-bold max-[350px]:text-[12.5px] ${at === p ? 'text-ink' : 'text-muted'}`}
          aria-current={at === p ? 'page' : undefined}
          onClick={() => go('#/' + p)}
        >
          <span
            className={`relative grid h-[38px] w-10 place-items-center rounded-xl font-jp text-[25px] leading-none font-bold transition-transform duration-150 ${at === p ? '-rotate-4 bg-cta text-ctat' : ''}`}
            lang="ja"
          >
            {seal}
            {p === 'reviser' && n > 0 && (
              <i className="absolute -top-[5px] -right-[9px] min-w-5 rounded-[10px] bg-gold px-1 text-center font-hd text-[13px] leading-5 font-bold text-[#33243A] not-italic">
                {n > 99 ? '99' : n}
              </i>
            )}
          </span>
          {label}
        </button>
      ))}
    </nav>
  );
}

export function App() {
  const [[a, b, c], setRoute] = useState(route);
  useStore();
  useEffect(() => {
    const move = () => {
      setRoute(route());
      scrollTo(0, 0);
    };
    addEventListener('hashchange', move);
    return () => removeEventListener('hashchange', move);
  }, []);
  const known = a in SCREENS ? a : '',
    at = ['mots', 'kana', 'kanjis', 'verbes'].includes(known) ? 'expressions' : known, // one tab for all kinds of cards
    tab = TABS.some(([p]) => p === at);
  return (
    <MotionConfig reducedMotion="user">
      {!S.welcomed && a !== 'connexion' ? (
        <main>
          <Welcome />
        </main>
      ) : (
        <>
          <main>{SCREENS[known](b, c)}</main>
          {tab && <Tabs at={at} />}
        </>
      )}
    </MotionConfig>
  );
}
