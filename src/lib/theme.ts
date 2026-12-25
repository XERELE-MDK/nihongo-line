import { native } from './native.ts';
import { S } from './store.ts';

export function applyTheme() {
  const theme = S.theme === 'auto' ? (matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light') : S.theme;
  document.documentElement.dataset.theme = theme;
  document.querySelectorAll<HTMLMetaElement>('meta[name=theme-color]').forEach((m) => {
    m.content = theme === 'dark' ? '#14143A' : '#86CBEB';
  });
  native?.setDark(theme === 'dark');
}
