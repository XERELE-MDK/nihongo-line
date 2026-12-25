import { S, set, useStore } from '../lib/store.ts';
import { Icon } from './Icon.tsx';

const Chip = ({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) => (
  <button
    className={`flex min-h-11 items-center gap-1.5 rounded-full border-2 px-3.5 text-[15px] leading-none font-bold ${on ? 'border-rule bg-soft text-ink' : 'border-dashed border-rule text-muted line-through'}`}
    aria-pressed={on}
    onClick={onClick}
  >
    <Icon n={on ? 'show' : 'hide'} s={18} />
    {label}
  </button>
);
/** Reading aids, one tap away wherever Japanese is studied. The same settings are in Profil. */
export function Aids({ className = '' }: { className?: string }) {
  useStore();
  const furi = S.furi !== 'none';
  return (
    <div className={`flex gap-2 ${className}`} role="group" aria-label="Aides de lecture">
      <Chip
        on={furi}
        label="Furigana"
        onClick={() => set(furi ? { furi: 'none', furiWas: S.furi } : { furi: S.furiWas })}
      />
      <Chip on={S.romaji} label="Romaji" onClick={() => set({ romaji: !S.romaji })} />
    </div>
  );
}
