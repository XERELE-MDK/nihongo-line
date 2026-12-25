export const shuffle = <T>(list: readonly T[]) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
export const sample = <T>(a: readonly T[], n: number) => shuffle(a).slice(0, n);
export const go = (hash: string) => {
  location.hash = hash;
};
export const back = () => (history.length > 1 ? history.back() : go('#/'));
export const pl = (n: number, one: string, many = one + 's') => `${n} ${n > 1 ? many : one}`;
export const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

let timer: ReturnType<typeof setTimeout>;
export function toast(message: string) {
  const t = document.getElementById('toast')!;
  t.textContent = message;
  t.classList.add('on');
  clearTimeout(timer);
  timer = setTimeout(() => t.classList.remove('on'), 3600);
}
