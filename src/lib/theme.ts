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
  // The bar above the page takes the colour of the sky. A canvas turns any way of writing it into #rrggbb.
  const css = getComputedStyle(root),
    pen = document.createElement('canvas').getContext('2d')!;
  pen.fillStyle = css.getPropertyValue('--sky1').trim();
  document.querySelectorAll<HTMLMetaElement>('meta[name=theme-color]').forEach((m) => {
    m.content = pen.fillStyle as string;
  });
}
