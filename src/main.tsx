import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { loadData } from './lib/data.ts';
import { native } from './lib/native.ts';
import { load, sync } from './lib/store.ts';
import { applyTheme } from './lib/theme.ts';
import './styles/index.css';

const root = document.getElementById('app')!;
const quietSync = () => {
  sync().catch(() => {});
}; // a PC out of reach is normal

applyTheme();
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', applyTheme);
try {
  await Promise.all([loadData(), load()]);
  createRoot(root).render(<App />);
  quietSync();
  addEventListener('online', quietSync);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) quietSync();
  });
  setInterval(quietSync, 120000);
  if (import.meta.env.PROD && !native && 'serviceWorker' in navigator && isSecureContext)
    navigator.serviceWorker.register('/sw.js').catch((e) => console.warn('sw', e));
} catch (e) {
  console.error(e);
  root.innerHTML =
    '<div class="page"><h1>Démarrage impossible</h1><p>Rechargez la page. Si le problème continue, vérifiez que le serveur tourne sur le PC.</p></div>';
}
