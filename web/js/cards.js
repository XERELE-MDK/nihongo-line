import { html, useState, useEffect, useRef, useStore, D, J, Bar, Progress, Say, Icon, Fav, play, stopAudio, shuffle, go, pl, Top, Bubble, Seal, Noren, Kippu } from './lib2.js';
import { S, cards, done, log, review, practise } from './store.js';
import { Phrase, Quiz } from './speak.js';

/** The three passes over a theme. Each one asks for the same expressions in a harder way. */
export const STEPS = { 1: ['読', 'Lire', 'Du japonais vers le sens'], 2: ['聞', 'Écouter', 'La voix seule, sans texte'], 3: ['話', 'Dire', 'La situation, à vous de parler'] };
export const POL = { F: 'Familier', P: 'Poli', T: 'Très poli', N: 'Partout' };
const TINT = ['#C25A00', '#4F7F22', '#C03A78', '#3558A8', '#8457B0'];
export const tint = t => `--k:${TINT[t.n % 5]}`;
const doneKey = (t, s) => `E-${t.id}/${s}`, isDone = (t, s) => done.has(doneKey(t, s)), stepsOf = t => [1, 2, 3].filter(s => isDone(t, s)).length;
export const known = t => t.p.filter(x => cards.has(x.key)).length;
/** The next series: a theme already begun first, then themes of the reader's level, then the easier ones. */
export function nextSeries() {
  const lv = +S.level[1] || 5, rank = t => (t.l <= lv ? 0 : 10) + (5 - t.l);
  const open = D.themes.filter(t => stepsOf(t) < 3).sort((a, b) => (stepsOf(b) > 0) - (stepsOf(a) > 0) || rank(a) - rank(b) || a.n - b.n), t = open[0];
  return t && { t, step: [1, 2, 3].find(s => !isDone(t, s)) };
}
const size = s => { const n = s.length; return n < 5 ? 'xl' : n < 8 ? 'l' : n < 12 ? 'm' : n < 18 ? 's' : 'xs'; };
const Big = ({ x, mode }) => html`<div class=${'fjp ' + size(x.jp)}><${J} t=${x.j.replace(/。$/, '')} mode=${mode} /></div>`;

/** One flashcard. Tap to turn it over; once turned, slide right when known, left to see it again. */
export function Flash({ x, step, open, onFlip, onGrade }) {
  const el = useRef(null), d = useRef(null), [out, setOut] = useState(0);
  const leave = ok => { if (out) return; const c = el.current; setOut(ok ? 1 : -1); c.style.transition = 'transform .22s ease-in,opacity .22s'; c.style.transform = `translateX(${ok ? 120 : -120}%) rotate(${ok ? 14 : -14}deg)`; c.style.opacity = 0; setTimeout(() => onGrade(ok), 200); };
  const move = dx => { const c = el.current; c.style.transition = dx ? 'none' : ''; c.style.transform = dx ? `translateX(${dx}px) rotate(${dx / 26}deg)` : ''; c.style.setProperty('--yes', Math.max(0, Math.min(1, dx / 90))); c.style.setProperty('--no', Math.max(0, Math.min(1, -dx / 90))); };
  const down = e => { if (e.button || out) return; d.current = { x: e.clientX, y: e.clientY, on: false }; };
  const drag = e => {
    const s = d.current; if (!s || !open) return; const dx = e.clientX - s.x;
    if (!s.on && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(e.clientY - s.y)) { s.on = true; el.current.setPointerCapture(e.pointerId); }
    if (s.on) move(dx);
  };
  const up = e => { const s = d.current; d.current = null; if (!s?.on) return; const dx = e.clientX - s.x; el.current.dataset.dragged = 1; setTimeout(() => el.current && delete el.current.dataset.dragged, 60); Math.abs(dx) > 80 && e.type === 'pointerup' ? leave(dx > 0) : move(0); };
  useEffect(() => {
    const f = e => { if (e.target.closest?.('button,a,input')) return; if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); onFlip(); } else if (open && e.key === 'ArrowRight') leave(true); else if (open && e.key === 'ArrowLeft') leave(false); };
    addEventListener('keydown', f); return () => removeEventListener('keydown', f);
  });
  return html`<div class=${'flash' + (open ? ' open' : '')} style=${tint(x.th)} ref=${el} onPointerDown=${down} onPointerMove=${drag} onPointerUp=${up} onPointerCancel=${up} onClick=${() => !el.current.dataset.dragged && onFlip()}>
    <div class="turn">
      <section class="face" inert=${open}><${Noren} /><header><${Seal} c=${x.th.c} /><span>${x.th.fr}</span></header>
        <div class="mid">${step === 1 ? html`<${Big} x=${x} />${S.romaji && html`<p class="fro">${x.ro}</p>`}`
      : step === 2 ? html`<${Say} big a=${x.a} t=${x.j} /><p class="fq">Qu’avez-vous entendu ?</p>`
      : html`<${Kippu} s=${92} /><p class="fsit"><${J} t=${x.sit} mode="all" cls="mix" /></p><p class="ffr small">« ${x.fr.replace(/[.]$/, '')} »</p><p class="fq">Que dites-vous ?</p>`}</div>
        <footer>Touchez la carte pour la retourner</footer></section>
      <section class="face back" inert=${!open}><${Noren} /><header><${Seal} c=${x.th.c} /><span class=${'pol p' + x.pol}>${POL[x.pol]}</span></header>
        <div class="mid"><${Big} x=${x} mode="all" />${S.romaji && html`<p class="fro">${x.ro}</p>`}<p class="ffr">${x.fr}</p>
          <div class="tools"><${Say} big a=${x.a} t=${x.j} /><${Say} big a=${x.a} t=${x.j} rate=${.65} label="Écouter lentement" /></div>
          <${Use} x=${x} sit=${step !== 3} /></div></section>
    </div><i class="mark yes" aria-hidden="true">Je sais</i><i class="mark no" aria-hidden="true">À revoir</i></div>`;
}
/** When to say it, what to watch for, and what the other person answers. */
export const Use = ({ x, sit = true }) => html`<dl class="use">${sit && html`<dt>Quand</dt><dd><${J} t=${x.sit} mode="all" cls="mix" /></dd>`}${x.n && html`<dt>À savoir</dt><dd><${J} t=${x.n} mode="all" cls="mix" /></dd>`}${x.rep && html`<dt>On répond</dt><dd><b><${J} t=${x.rep[0]} mode="all" /></b> ${x.rep[1]}</dd>`}</dl>`;

export function Series({ id, step: raw }) {
  const t = D.themes.find(x => x.id === id), step = +raw || 1;
  const [q, setQ] = useState(() => t ? step === 1 ? t.p : shuffle(t.p) : []), [i, setI] = useState(0), [open, setOpen] = useState(false), [first] = useState(() => new Map()), x = q[i], end = t && i >= q.length;
  useEffect(() => { scrollTo(0, 0); if (x && step === 2) play(x.a, x.j); return stopAudio; }, [i]);
  useEffect(() => { if (end) log({ k: 's', s: doneKey(t, step) }); }, [end]);
  if (!t || !STEPS[step]) return null;
  if (end) return html`<${SeriesEnd} t=${t} step=${step} first=${first} />`;
  const flip = () => { if (!open && step !== 2) play(x.a, x.j); setOpen(!open); };
  const grade = ok => {
    if (!first.has(x.key)) first.set(x.key, ok);
    cards.has(x.key) ? practise(x.key, ok) : review(x.key, ok ? 3 : 1);
    if (!ok) setQ([...q, x]); setOpen(false); setI(i + 1);
  };
  return html`<div class="page lesson series" style=${tint(t)}><header class="bar"><button class="icon" aria-label="Quitter la série" onClick=${() => history.back()}><${Icon} n="close" /></button><${Progress} v=${i / q.length} /><small class="left">${i + 1} / ${q.length}</small><${Fav} k=${x.key} /></header>
    <h1 class="ask">${step === 1 ? 'Quel est le sens ?' : step === 2 ? 'Écoutez, puis retrouvez le sens' : 'À vous de parler'}</h1>
    <${Flash} key=${i} x=${x} step=${step} open=${open} onFlip=${flip} onGrade=${grade} />
    <footer class="foot">${open ? html`<div class="row two"><button class="ghostb again" onClick=${() => grade(false)}>À revoir</button><button class="cta sure" onClick=${() => grade(true)}>Je sais</button></div>` : html`<button class="cta" onClick=${flip}>Retourner la carte</button>`}</footer></div>`;
}
function SeriesEnd({ t, step, first }) {
  const bad = t.p.filter(x => first.get(x.key) === false), ok = t.p.length - bad.length, nx = nextSeries(), same = nx?.t === t;
  return html`<div class="page lesson" style=${tint(t)}><div class="stage arrive"><div class="stamp" lang="ja">${bad.length ? '到着' : '満点'}<small>${t.fr}</small></div>
    <${Bubble} mood="happy"><h2>${ok} sur ${t.p.length} du premier coup</h2><p>${bad.length ? 'Les autres reviendront vite dans vos révisions.' : step === 3 ? 'Vous sauriez les dire sur place.' : 'Rien à reprendre.'}</p><//>
    ${bad.length > 0 && html`<h2>À retravailler</h2><${List} xs=${bad} />`}</div>
    <footer class="foot">${nx && html`<button class="cta" onClick=${() => location.replace(`#/serie/${nx.t.id}/${nx.step}`)}>${same ? `Étape suivante : ${STEPS[nx.step][1].toLowerCase()}` : `Thème suivant : ${nx.t.fr.toLowerCase()}`}</button>`}<button class=${nx ? 'ghostb' : 'cta'} onClick=${() => go('#/')}>Retour à l’accueil</button></footer></div>`;
}
export const List = ({ xs }) => html`<ul class="wl">${xs.map(x => html`<li key=${x.key}><${Say} a=${x.a} t=${x.j} /><button class="wline one" onClick=${() => go(`#/expression/${x.th.id}/${x.i + 1}`)}><b><${J} t=${x.j} mode="none" /></b><small>${x.fr}</small></button></li>`)}</ul>`;

/** The day's series, shown as a real pile of cards with its first card on top. */
export function Pile() {
  const nx = nextSeries(); if (!nx) return null;
  const { t, step } = nx, x = t.p.find(p => !cards.has(p.key)) || t.p[0], start = () => go(`#/serie/${t.id}/${step}`);
  return html`<section class="pilew" style=${tint(t)}><button class="pile" onClick=${start} aria-label=${`Commencer la série ${t.fr}`}><span class="top"><${Noren} /><span class="ph"><${Seal} c=${t.c} /><b>${t.fr}</b><i class="dots" aria-hidden="true">${[1, 2, 3].map(s => html`<u class=${isDone(t, s) ? 'on' : s === step ? 'cur' : ''}></u>`)}</i></span>
      ${step === 1 ? html`<${Big} x=${x} />${S.romaji && html`<span class="fro">${x.ro}</span>`}` : html`<span class="fjp l" lang="ja">${step === 2 ? '聞く' : '話す'}</span><span class="fro">${STEPS[step][2]}</span>`}<${Kippu} s=${64} /></span></button>
    <button class="cta" onClick=${start}>${STEPS[step][1]} ${pl(t.p.length, 'carte')}</button></section>`;
}
export function Expressions() {
  useStore(); const all = D.themes.reduce((n, t) => n + t.p.length, 0), k = D.themes.reduce((n, t) => n + known(t), 0);
  return html`<div class="page"><${Top} jp="会話" title="Expressions" sub=${k ? `${k} sur ${all} apprises` : `${all} phrases prêtes à dire`} line=${S.level} />
    <${Pile} />
    ${[5, 4, 3].map(l => html`<h2 key=${l}>${{ 5: 'Pour commencer, N5', 4: 'Au quotidien, N4', 3: 'Plus à l’aise, N3' }[l]}</h2><ul class="themes">${D.themes.filter(t => t.l === l).map(t => html`<li key=${t.id} style=${tint(t)}><button onClick=${() => go('#/expressions/' + t.id)}><span class="ph"><${Seal} c=${t.c} /><i class="dots" aria-label=${`${stepsOf(t)} étapes sur 3`}>${[1, 2, 3].map(s => html`<u class=${isDone(t, s) ? 'on' : ''}></u>`)}</i></span><b>${t.fr}</b><${J} t=${t.jp} mode="none" /></button></li>`)}</ul>`)}</div>`;
}
export function Theme({ id }) {
  useStore(); const t = D.themes.find(x => x.id === id), [quiz, setQuiz] = useState(false);
  if (!t) return null;
  if (quiz) return html`<${Quiz} t=${t} close=${() => setQuiz(false)} />`;
  const nx = [1, 2, 3].find(s => !isDone(t, s));
  return html`<div class="page" style=${tint(t)}><${Bar} title=${t.fr}><span class="muted">${known(t)} / ${t.p.length}</span><//>
    <ul class="parts">${[1, 2, 3].map(s => html`<li key=${s}><button class=${isDone(t, s) ? 'ok' : ''} onClick=${() => go(`#/serie/${id}/${s}`)}>${isDone(t, s) ? html`<span class="tick"><${Icon} n="check" /></span>` : html`<${Seal} c=${STEPS[s][0]} />`}<span><b>${STEPS[s][1]}</b><small>${STEPS[s][2]}</small></span><${Icon} n="next" s=${20} /></button></li>`)}</ul>
    <button class="cta" onClick=${() => go(`#/serie/${id}/${nx || 3}`)}>${nx ? `${STEPS[nx][1]} ${pl(t.p.length, 'carte')}` : 'Redire toute la série'}</button>
    <button class="ghostb" onClick=${() => setQuiz(true)}>Quiz à choix</button>
    <h2>Les ${t.p.length} expressions</h2><${List} xs=${t.p} /></div>`;
}
export function Expression({ id, n }) {
  const t = D.themes.find(x => x.id === id), i = n - 1, x = t?.p[i]; if (!x) return null;
  const to = j => location.replace(`#/expression/${id}/${j + 1}`);
  return html`<div class="page l-K" style=${tint(t)}><${Bar} title=${t.fr}><span class="muted">${i + 1} / ${t.p.length}</span><${Fav} k=${x.key} /><//>
    <${Phrase} key=${x.key} p=${x}><span class=${'pol p' + x.pol}>${POL[x.pol]}</span><//>
    <nav class="pager"><button class="ghostb" disabled=${!i} onClick=${() => to(i - 1)}>Précédente</button><button class="ghostb" disabled=${i === t.p.length - 1} onClick=${() => to(i + 1)}>Suivante</button></nav></div>`;
}
