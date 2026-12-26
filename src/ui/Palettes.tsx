import { applyTheme, isDark, PALETTES } from '../lib/theme.ts';
import { S, set } from '../lib/store.ts';
import { Icon } from './Icon.tsx';

/** Each theme shows itself: the same landscape and button, in its own colours. */
export const Palettes = () => (
  <div
    className="grid grid-cols-2 gap-3 min-[560px]:grid-cols-3 min-[760px]:grid-cols-4"
    role="radiogroup"
    aria-label="Thème de couleur"
  >
    {PALETTES.map(([id, seal, name]) => {
      const on = S.palette === id;
      return (
        <button
          key={id}
          role="radio"
          aria-checked={on}
          data-palette={id}
          data-theme={isDark() ? 'dark' : 'light'}
          className={`overflow-hidden rounded-[18px] border-[3px] bg-surface text-left text-ink shadow-edge transition-transform duration-75 active:translate-y-[3px] ${on ? 'border-cta' : 'border-rule'}`}
          onClick={() => {
            set({ palette: id });
            applyTheme();
          }}
        >
          <svg viewBox="0 0 160 74" className="block w-full" aria-hidden="true">
            <defs>
              <linearGradient id={'sky-' + id} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="var(--sky1)" />
                <stop offset="1" stopColor="var(--sky2)" />
              </linearGradient>
            </defs>
            <path d="M0 0h160v74H0z" fill={`url(#sky-${id})`} />
            <circle cx="126" cy="20" r="10" fill="var(--sun)" />
            <path d="M20 68q32-14 45-38 3-5 7-5h6q4 0 7 5 13 24 45 38z" fill="var(--fuji)" />
            <path d="M58 40q4-6 7-10 3-5 7-5h6q4 0 7 5 3 4 7 10l-6-2-4 4-5-5-4 5-5-4-4 4z" fill="#fff" />
            <path d="M0 58q30-12 70-3t90-4v23H0z" fill="var(--hill2)" />
            <g fill="var(--tree)">
              <circle cx="18" cy="53" r="8" />
              <circle cx="144" cy="50" r="9" />
            </g>
            <path d="M0 66q50-8 90-2t70-2v12H0z" fill="var(--hill1)" />
          </svg>
          <span className="flex items-center gap-2 bg-bg px-2.5 py-2">
            <b
              className="grid size-8 flex-none place-items-center rounded-[9px] bg-cta font-jp text-lg leading-none text-ctat"
              lang="ja"
            >
              {on ? <Icon n="check" s={20} /> : seal}
            </b>
            <b className="min-w-0 text-base leading-tight">{name}</b>
          </span>
        </button>
      );
    })}
  </div>
);
