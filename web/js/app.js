import { html, render, useState, useEffect, useStore, D, loadData, LINES, LINE_NAME, Badge, Icon, go, parts, pl, toast, PART, Scene, Bubble, Seal, Noren, Kippu } from './lib2.js';
import { S, set, load, due, done, sync, streak, days as studied, pending } from './store.js';
import { native } from './native.js';
import { dayOf } from './fsrs.js';
import { Station, Lesson, Deck, Practice } from './lesson.js';
import { ReviewHome, Cards } from './review.js';
import { Expressions, Theme, Series, Expression, Pile, nextSeries } from './cards.js';
import { ExamHome, Exam } from './exam.js';
import { Search, Word, Kanji } from './search.js';
import { Me, SignIn, applyTheme } from './me.js';

const full = s => parts(s).every(p => done.has(`${s.id}/${p}`));
const BLURB = { K: 'Lire les deux alphabets', N5: 'Les bases du quotidien', N4: 'Tenir une conversation simple', N3: 'Vocabulaire et kanji courants', N2: 'Vocabulaire et kanji avancés', N1: 'Vocabulaire et kanji experts' };

const SHOP = { a: ['仮', 'kana', 'Kana'], w: ['語', 'voc', 'Vocabulaire'], k: ['漢', 'kan', 'Kanji'], g: ['文', 'gra', 'Grammaire'] };
const hello = h => h < 4 || h >= 18 ? 'こんばんは' : h < 11 ? 'おはよう' : 'こんにちは';
/** One workshop per skill: progress on the line, and a way into the next lesson of that kind. */
function Shop({ p, L }) {
  const all = L.filter(s => parts(s).includes(p)), next = all.find(s => !done.has(`${s.id}/${p}`)), k = all.filter(s => done.has(`${s.id}/${p}`)).length, [c, cls, name] = SHOP[p];
  return html`<li><button class=${'shop ' + cls} onClick=${() => go(`#/lecon/${(next || all[0]).id}/${p}`)}><${Noren} /><span><${Seal} c=${c} k=${cls} /><b>${name}</b></span><small>${next ? next.fr : 'Tout est fait. Refaire un tour ?'}</small><i class="gauge"><u style=${{ width: k / all.length * 100 + '%' }}></u></i><small style="min-height:0">${k} sur ${all.length}</small></button></li>`;
}
function Home() {
  useStore(); const [all, setAll] = useState(false);
  const L = D.lines[S.level], at = L.findIndex(s => !full(s)), st = L[at < 0 ? L.length - 1 : at], n = due().filter(k => D.byKey.has(k)).length, left = L.filter(s => !full(s)).length, gone = L.length - left;
  const days = S.examDate ? Math.ceil((new Date(S.examDate) - Date.now()) / 864e5) : 0, begun = parts(st).some(p => done.has(`${st.id}/${p}`)), nextP = parts(st).find(p => !done.has(`${st.id}/${p}`)), now = studied.get(dayOf(Date.now())) || 0;
  useEffect(() => { setAll(false); scrollTo(0, 0); }, [S.level]);
  const from = all ? 0 : Math.max(0, (at < 0 ? L.length : at) - 1), show = all ? L : L.slice(from, from + 6);
  return html`<div class=${'page home l-' + S.level}>
    <${Scene} line=${S.level} tall><div class="ttl"><h1 lang="ja">${hello(new Date().getHours())}</h1><p>${S.user || 'Bienvenue à bord'}</p></div><button class="round" aria-label="Profil et réglages" onClick=${() => go('#/profil')}><${Icon} n="me" />${S.token && pending() > 0 && html`<i class="dot"></i>`}</button><//>
    <div class="today">
      <button onClick=${() => go('#/profil')}><b>${streak()}</b><span>${streak() > 1 ? 'jours' : 'jour'} d’affilée</span></button>
      <button onClick=${() => go('#/reviser')}><b>${now}</b><span>${now > 1 ? 'exercices' : 'exercice'} aujourd’hui</span></button>
      <button onClick=${() => go(S.examDate ? '#/examen' : '#/profil')}>${days > 0 ? html`<b>${days}</b><span>${days > 1 ? 'jours' : 'jour'} avant l’examen</span>` : html`<b>?</b><span>date d’examen</span>`}</button></div>
    <div class="cols"><div class="now">
      ${nextSeries() && html`<h2>Vos expressions du jour</h2><${Pile} />`}
      ${n > 0 && html`<button class="duebar" onClick=${() => go('#/cartes')}><b>${n}</b><span>${n > 1 ? 'cartes à réviser' : 'carte à réviser'}<small>Juste avant de les oublier</small></span><${Icon} n="next" s=${22} /></button>`}
      <h2>Le parcours JLPT</h2>
      <nav class="lines" aria-label="Niveau">${LINES.map(l => html`<button key=${l} class=${'l-' + l} aria-pressed=${S.level === l} aria-label=${'Ligne ' + LINE_NAME[l]} onClick=${() => set({ level: l })}><span lang="ja">${l === 'K' ? 'かな' : l}</span></button>`)}</nav>
      ${at < 0 ? html`<${Bubble} mood="happy"><h2>Terminus !</h2><p>Toute la ligne ${LINE_NAME[S.level]} est parcourue. Un examen blanc pour vérifier ?</p><button class="ghostb" onClick=${() => go('#/examen')}>Passer un examen</button><//>`
      : html`<${Bubble} mood=${now ? 'happy' : 'calm'}><h2>${begun ? 'On continue ?' : 'En voiture !'}</h2><p>« ${st.fr} », partie ${PART[nextP].toLowerCase()}.</p><button class="ghostb" onClick=${() => go(`#/lecon/${st.id}/${nextP}`)}>${begun ? 'Continuer' : 'Commencer'}</button><//>`}
      <button class="route" onClick=${() => go('#/station/' + st.id)}><span><b>${at < 0 ? 'Terminus' : 'Prochain arrêt'} : ${st.ro}</b><small>${gone} sur ${L.length}</small></span><i class="track" aria-hidden="true"><u style=${{ width: gone / L.length * 100 + '%' }}></u><span style=${{ position: 'absolute', left: `calc(20px + (100% - 40px) * ${gone / L.length})` }}><${Kippu} s=${40} /></span></i></button>
      ${days > 0 && left > 0 && html`<p class="note">Pour finir la ligne ${LINE_NAME[S.level]} à temps : ${left / days >= 1 ? pl(Math.ceil(left / days), 'station') + ' par jour' : pl(Math.ceil(left / (days / 7)), 'station') + ' par semaine'}.</p>`}
      <h2>Leçons du niveau ${LINE_NAME[S.level]}</h2><ul class="shops">${['a', 'w', 'k', 'g'].filter(p => L.some(s => parts(s).includes(p))).map(p => html`<${Shop} key=${p} p=${p} L=${L} />`)}</ul>
    </div>
    <section class="mapw"><h2>${BLURB[S.level]}</h2><ol class="map">${show.map(s => html`<li key=${s.id} class=${full(s) ? 'done' : s === st ? 'here' : ''}>${s === st && at >= 0 ? html`<${Kippu} s=${50} />` : html`<i class="stop">${full(s) && html`<${Icon} n="check" s=${16} />`}</i>`}<button class="plate" onClick=${() => go('#/station/' + s.id)}><b>${s.fr}</b><small>${s.ro}</small><em lang="ja" class=${s.jp.length > 3 ? 'long' : ''}>${s.jp}</em></button></li>`)}</ol>
      ${L.length > show.length || all ? html`<button class="ghostb" onClick=${() => setAll(!all)}>${all ? 'Réduire la ligne' : `Voir les ${L.length} stations`}</button>` : ''}</section></div></div>`;
}
function Welcome() {
  const [l, setL] = useState('K');
  return html`<div class=${'page welcome l-' + l}><${Scene} line=${l} tall><div class="ttl"><h1 lang="ja">ようこそ</h1><p>Bienvenue sur Nihongo Line</p></div><//>
    <${Bubble} mood="happy"><h2>Où montez-vous ?</h2><p>Je suis Kippu, votre chef de gare. Choisissez votre ligne, vous pourrez en changer.</p><//>
    <ul class="pick">${LINES.map(x => html`<li key=${x}><button aria-pressed=${l === x} onClick=${() => setL(x)}><${Badge} line=${x} /><span>${x === 'K' ? 'Je débute, je ne lis pas les kana' : BLURB[x]}</span></button></li>`)}</ul>
    <button class="cta" onClick=${() => set({ welcomed: true, level: l })}>Partir de la ligne ${LINE_NAME[l]}</button><button class="ghostb" onClick=${() => go('#/connexion')}>J’ai déjà un profil sur le PC</button></div>`;
}
const TABS = [['', '家', 'Accueil'], ['expressions', '話', 'Expressions'], ['reviser', '復', 'Réviser'], ['examen', '試', 'Examen'], ['chercher', '辞', 'Chercher']];
const route = () => decodeURIComponent(location.hash).replace(/^#\/?/, '').split('?')[0].split('/');
function App() {
  const [r, setR] = useState(route); useStore();
  useEffect(() => { const f = () => { setR(route()); scrollTo(0, 0); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  const [a, b, c] = r;
  if (!S.welcomed && a !== 'connexion') return html`<${Welcome} />`;
  const V = { '': Home, reviser: ReviewHome, expressions: b ? Theme : Expressions, examen: ExamHome, chercher: Search }[a];
  const inner = V ? html`<${V} id=${b} key=${a + b} />` : a === 'station' ? html`<${Station} id=${b} key=${b} />` : a === 'lecon' ? html`<${Lesson} id=${b} part=${c} key=${b + c} />` : a === 'liste' ? html`<${Deck} kind=${b} key=${b} />` : a === 'seance' ? html`<${Practice} kind=${b} key=${b} />` : a === 'serie' ? html`<${Series} id=${b} step=${c} key=${b + c} />` : a === 'expression' ? html`<${Expression} id=${b} n=${+c} key=${b} />` : a === 'cartes' ? html`<${Cards} />` : a === 'epreuve' ? html`<${Exam} />` : a === 'mot' ? html`<${Word} id=${+b} key=${b} />` : a === 'kanji' ? html`<${Kanji} c=${b} key=${b} />` : a === 'profil' ? html`<${Me} />` : a === 'connexion' ? html`<${SignIn} />` : html`<${Home} />`;
  const n = due().filter(k => D.byKey.has(k)).length;
  return html`<main>${inner}</main>${V && html`<nav class="tabs" aria-label="Navigation">${TABS.map(([p, i, l]) => html`<button key=${p} aria-current=${a === p ? 'page' : null} onClick=${() => go('#/' + p)}><span class="ti" lang="ja">${i}${p === 'reviser' && n > 0 && html`<i class="cnt">${n > 99 ? '99' : n}</i>`}</span>${l}</button>`)}</nav>`}`;
}
applyTheme(); matchMedia('(prefers-color-scheme:dark)').addEventListener('change', applyTheme);
try {
  await Promise.all([loadData(), load()]);
  document.getElementById('app').textContent = ''; render(html`<${App} />`, document.getElementById('app'));
  const quiet = () => sync().catch(() => {}); quiet();
  addEventListener('online', quiet); document.addEventListener('visibilitychange', () => { if (!document.hidden) quiet(); }); setInterval(quiet, 120000);
  if (!native && 'serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(e => console.warn('sw', e));
} catch (e) { console.error(e); document.getElementById('app').innerHTML = '<div class="page"><h1>Démarrage impossible</h1><p>Rechargez la page. Si le problème continue, vérifiez que le serveur tourne sur le PC.</p></div>'; }
