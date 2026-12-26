import { native } from './native.ts';
import { S } from './store.ts';

/** Colour themes, in the order of the settings. Their colours are in styles/palettes.css. */
export const PALETTES: [id: string, seal: string, name: string][] = [
  ['shu', '朱', 'Vermillon'],
  ['sakura', '桜', 'Sakura'],
  ['matcha', '抹', 'Matcha'],
  ['ai', '藍', 'Indigo'],
  ['momiji', '葉', 'Érable'],
  ['fuji', '藤', 'Glycine'],
  ['umi', '海', 'Lagon'],
  ['sumi', '墨', 'Encre'],
];
export const isDark = () =>
  S.theme === 'dark' || (S.theme === 'auto' && matchMedia('(prefers-color-scheme:dark)').matches);

export function applyTheme() {
  const root = document.documentElement,
    dark = isDark();
  root.dataset.theme = dark ? 'dark' : 'light';
  root.dataset.palette = PALETTES.some(([id]) => id === S.palette) ? S.palette : 'shu';
  // The bars around the page take its colours. A canvas turns any way of writing one into #rrggbb.
  const css = getComputedStyle(root),
    pen = document.createElement('canvas').getContext('2d')!;
  const [sky, paper, page] = ['--sky1', '--surface', '--bg'].map((k) => {
    pen.fillStyle = css.getPropertyValue(k).trim();
    return pen.fillStyle;
  });
  document.querySelectorAll<HTMLMetaElement>('meta[name=theme-color]').forEach((m) => {
    m.content = sky;
  });
  native?.setColors(dark, sky, paper, page);
}
