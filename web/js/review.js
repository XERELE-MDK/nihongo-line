import { html, useState, useEffect, useStore, D, J, Sign, Progress, Say, Icon, Fav, play, stopAudio, go, pl, lineOf, Top, Bubble, Seal, Kippu } from './lib2.js';
import { due, cards, misses, favs, review, S } from './store.js';
import { next, ivLabel, dayOf } from './fsrs.js';
import { Flash } from './cards.js';

export function ReviewHome() {
  useStore();
  const now = Date.now(), n = due(now).filter(k => D.byKey.has(k)).length, today = dayOf(now), bad = [...misses.keys()].filter(k => D.byKey.has(k)).length;
  const wk = Array.from({ length: 7 }, (_, i) => [...cards.values()].filter(c => { const d = dayOf(c.t) + c.iv - today; return i ? d === i : d <= 0; }).length), max = Math.max(1, ...wk);
  const strong = [...cards.values()].filter(c => c.s >= 21).length;
  return html`<div class="page"><${Top} jp="復習" title="Réviser" sub="Juste avant l’oubli" line=${S.level} />
    ${cards.size === 0 ? html`<${Bubble} mood="sleep"><h2>Rien à revoir</h2><p>Vos expressions et vos mots arriveront ici, puis reviendront juste avant que vous ne les oubliiez.</p><button class="cta" onClick=${() => go('#/expressions')}>Voir les expressions</button><//>` : html`
    ${n ? html`<section class="lacquer"><div><b>${n}</b><p>${n > 1 ? 'cartes à revoir' : 'carte à revoir'}</p></div><${Kippu} s=${104} /><button class="cta" onClick=${() => go('#/cartes')}>${n > 30 ? 'Réviser les 30 plus urgentes' : 'Commencer la révision'}</button></section>`
      : html`<${Bubble} mood="sleep"><h2>Tout est à jour</h2><p>Revenez demain, ou avancez dans le parcours.</p><//>`}
    <h2>Les sept prochains jours</h2>
    <div class="week">${wk.map((v, i) => html`<div key=${i}><b>${v}</b><i style=${{ height: Math.max(3, v / max * 84) + 'px' }}></i><small>${i ? new Date(now + i * 864e5).toLocaleDateString('fr', { weekday: 'short' }) : 'auj.'}</small></div>`)}</div>
    <h2>Votre mémoire</h2><p>${pl(cards.size, 'carte')} en cours, dont ${strong} bien ${strong > 1 ? 'ancrées' : 'ancrée'} (plus de trois semaines).</p>`}
    ${(cards.size > 0 || favs.size > 0) && html`<h2>Séances à part</h2><ul class="parts plain">${[['erreurs', 'Mes erreurs', bad, 'à corriger', 'Aucune erreur à corriger'], ['favoris', 'Mes favoris', favs.size, 'dans la liste', 'Touchez l’étoile d’une expression pour le garder ici']].map(([id, t, n, s, none]) => html`<li key=${id}><button onClick=${() => go('#/liste/' + id)}><${Seal} c=${id === 'erreurs' ? '誤' : '愛'} k=${id === 'erreurs' ? '' : 'oral'} /><span><b>${t}</b><small>${n ? `${n} ${s}` : none}</small></span><${Icon} n="next" s=${20} /></button></li>`)}</ul>`}
  </div>`;
}
export function Cards() {
  const [q, setQ] = useState(() => due().filter(k => D.byKey.has(k)).slice(0, 30)), [i, setI] = useState(0), [open, setOpen] = useState(false), [n, setN] = useState([0, 0]);
  const k = q[i], x = D.byKey.get(k), c = cards.get(k);
  // An expression turns up in a new form at each visit: read, heard, then to be said.
  const ex1 = x?.key[0] === 'e', step = ex1 ? S.cards === 'listen' ? 2 : S.cards === 'read' ? 1 : 1 + (c?.n || 0) % 3 : 0;
  const listen = x && (ex1 ? step === 2 : x.kana && (S.cards === 'listen' || (S.cards === 'mix' && c && c.n % 3 === 2)));
  const ex = x?.e && x.e[(c?.n || 0) % x.e.length];
  const hear = () => ex ? play(ex.a, ex.j) : play(x.a, x.kana || x.c);
  useEffect(() => { setOpen(false); scrollTo(0, 0); if (listen) hear(); return stopAudio; }, [i]);
  if (!x) return html`<div class="page lesson"><div class="stage arrive"><${Bubble} mood="happy"><h2>Révision terminée</h2><p>${pl(n[0], 'carte vue', 'cartes vues')}, ${n[1]} à reprendre.</p><//></div><footer class="foot"><button class="cta" onClick=${() => go('#/')}>Retour à l’accueil</button>${due().length > 0 && html`<button class="ghostb" onClick=${() => { setQ(due().filter(k => D.byKey.has(k)).slice(0, 30)); setI(0); setN([0, 0]); }}>Continuer à réviser</button>`}</footer></div>`;
  const flip = () => { if (open) return setOpen(!ex1); setOpen(true); if (!listen && !(k[0] === 'k')) hear(); };
  const grade = g => { review(k, g); setN([n[0] + 1, n[1] + (g === 1)]); if (g === 1) setQ([...q, k]); setI(i + 1); };
  return html`<div class="page lesson"><header class="bar"><button class="icon" aria-label="Quitter la révision" onClick=${() => history.back()}><${Icon} n="close" /></button><${Progress} v=${i / q.length} /><${Fav} k=${k} /></header>
    ${ex1 ? html`<h1 class="ask">${step === 1 ? 'Quel est le sens ?' : step === 2 ? 'Écoutez, puis retrouvez le sens' : 'À vous de parler'}</h1><${Flash} key=${i} x=${x} step=${step} open=${open} onFlip=${flip} onGrade=${ok => grade(ok ? 3 : 1)} />` : html`<div class="stage" key=${i} onClick=${() => !open && flip()}>
      ${ex ? html`<h2 class="ask">${x.t}</h2><div class="sentence"><${J} t=${ex.j} blank=${!open} /><p>${ex.f}</p></div>${open && html`<p class="muted">${x.x}</p>`}`
      : listen && !open ? html`<h2 class="ask">Écoutez et retrouvez le sens</h2><div class="hear"><${Say} big a=${x.a} t=${x.kana} /></div>`
      : html`<${Sign} line=${lineOf(x)} jp=${x.jp || x.c} hide=${!open} kana=${x.kana && x.kana !== x.jp ? x.kana : x.on ? [...x.on, ...x.kun].slice(0, 4).join('、') : ''} ro=${(S.romaji || x.key[0] === 'a') && x.ro} fr=${x.fr}>${open && (x.kana || x.a) && html`<div class="tools"><${Say} big a=${x.a} t=${x.kana || x.c} /></div>`}<//>`}
    </div>`}
    <footer class="foot">${open ? html`<div class="grades">${[[1, 'Oublié'], [2, 'Difficile'], [3, 'Su'], [4, 'Facile']].map(([g, l]) => html`<button key=${g} class=${'g' + g} onClick=${() => grade(g)}><b>${l}</b><small>${ivLabel(next(c, g, Date.now()).iv)}</small></button>`)}</div>` : html`<button class="cta" onClick=${flip}>Voir la réponse</button>`}</footer></div>`;
}
