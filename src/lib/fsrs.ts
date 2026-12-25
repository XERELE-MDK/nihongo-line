import type { Memory } from './types.ts';

// FSRS-5 scheduler with its published default weights, day granularity.
const W = [
  0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192, 1.01925, 1.9395, 0.11, 0.29605,
  2.2698, 0.2315, 2.9898, 0.51655, 0.6621,
];
const DECAY = -0.5,
  FACTOR = 19 / 81,
  DAY = 864e5,
  MAX = 365 * 3;
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const d0 = (g: number) => clamp(W[4] - Math.exp(W[5] * (g - 1)) + 1, 1, 10);

/** Study days begin at 4 am local time, so a late session still counts for the evening. */
export const dayOf = (t: number) => {
  const d = new Date(t - 4 * 36e5);
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY);
};
export const recall = (c: Memory, now: number) => (1 + (FACTOR * Math.max(0, dayOf(now) - dayOf(c.t))) / c.s) ** DECAY;

/** c: {s stability, d difficulty, t last review, iv days, n reviews, lapses} or undefined. g: 1 again, 2 hard, 3 good, 4 easy */
export function next(c: Memory | undefined, g: number, t: number): Memory {
  let s: number, d: number;
  if (!c) {
    s = W[g - 1];
    d = d0(g);
  } else {
    const same = dayOf(t) === dayOf(c.t),
      r = recall(c, t);
    d = clamp(W[7] * d0(4) + (1 - W[7]) * (c.d - (W[6] * (g - 3) * (10 - c.d)) / 9), 1, 10);
    if (same) s = c.s * Math.exp(W[17] * (g - 3 + W[18]));
    else if (g === 1) s = Math.min(c.s, W[11] * c.d ** -W[12] * ((c.s + 1) ** W[13] - 1) * Math.exp(W[14] * (1 - r)));
    else
      s =
        c.s *
        (1 +
          Math.exp(W[8]) *
            (11 - c.d) *
            c.s ** -W[9] *
            (Math.exp(W[10] * (1 - r)) - 1) *
            (g === 2 ? W[15] : 1) *
            (g === 4 ? W[16] : 1));
  }
  s = clamp(s, 0.01, 36500);
  return {
    s,
    d,
    t,
    iv: g === 1 ? 0 : clamp(Math.round(s), 1, MAX),
    n: (c?.n ?? 0) + 1,
    lapses: (c?.lapses ?? 0) + (c && g === 1 ? 1 : 0),
  };
}
export const isDue = (c: Memory, now: number) =>
  c.iv === 0 ? now - c.t > 6e5 || dayOf(now) > dayOf(c.t) : dayOf(now) >= dayOf(c.t) + c.iv;
export const ivLabel = (iv: number) =>
  iv === 0
    ? '10 min'
    : iv < 31
      ? `${iv} j`
      : iv < 365
        ? `${Math.round(iv / 30)} mois`
        : `${(iv / 365).toFixed(1).replace('.', ',')} an${iv >= 730 ? 's' : ''}`;

/** Mistakes still to fix. One leaves the list after a right answer in a practice session (p), or in a review on a later day. */
export function trackMiss(miss: Map<string, number>, e: { c: string; g: number; t: number; p?: number }) {
  if (e.g === 1) miss.set(e.c, e.t);
  else if (e.g >= 3 && miss.has(e.c) && (e.p || dayOf(e.t) > dayOf(miss.get(e.c)!))) miss.delete(e.c);
}
