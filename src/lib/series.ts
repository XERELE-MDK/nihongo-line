import type { CSSProperties } from 'react';
import { D } from './data.ts';
import { cards, done, S } from './store.ts';
import type { Expr, Step, Theme } from './types.ts';

/** The three passes over a theme. Each one asks for the same expressions in a harder way. */
export const STEPS: Record<Step, { seal: string; name: string; how: string; ask: string }> = {
  1: { seal: '読', name: 'Lire', how: 'Du japonais vers le sens', ask: 'Quel est le sens ?' },
  2: { seal: '聞', name: 'Écouter', how: 'La voix seule, sans texte', ask: 'Écoutez, puis retrouvez le sens' },
  3: { seal: '話', name: 'Dire', how: 'La situation, à vous de parler', ask: 'À vous de parler' },
};
export const ALL_STEPS: Step[] = [1, 2, 3];
export const POLITENESS: Record<Expr['pol'], string> = { F: 'Familier', P: 'Poli', T: 'Très poli', N: 'Partout' };

const TINT = ['#C25A00', '#4F7F22', '#C03A78', '#3558A8', '#8457B0'];
/** Each theme has its own curtain colour, passed down as --k. */
export const tint = (t: Theme) => ({ '--k': TINT[t.n % TINT.length] }) as CSSProperties;

export const doneKey = (t: Theme, s: Step) => `E-${t.id}/${s}`;
export const isDone = (t: Theme, s: Step) => done.has(doneKey(t, s));
export const stepsDone = (t: Theme) => ALL_STEPS.filter((s) => isDone(t, s)).length;
export const known = (t: Theme) => t.p.filter((x) => cards.has(x.key)).length;
export const themeById = (id: string) => D.themes.find((t) => t.id === id);

/** The next series: a theme already begun first, then themes of the reader's level, then the easier ones. */
export function nextSeries(): { t: Theme; step: Step } | undefined {
  const level = +S.level[1] || 5;
  const rank = (t: Theme) => (t.l <= level ? 0 : 10) + (5 - t.l);
  const [t] = D.themes
    .filter((x) => stepsDone(x) < 3)
    .sort((a, b) => +(stepsDone(b) > 0) - +(stepsDone(a) > 0) || rank(a) - rank(b) || a.n - b.n);
  return t && { t, step: ALL_STEPS.find((s) => !isDone(t, s))! };
}
