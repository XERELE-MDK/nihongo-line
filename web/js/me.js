import { html, useState, useEffect, useStore, D, Bar, Badge, Icon, go, toast, pl, LINES, parts, Kippu } from './lib2.js';
import { S, set, sync, signIn, signOut, pending, streak, cards, done, request, days } from './store.js';
import { native, nativeCall } from './native.js';
import qrcode from './vendor/qrcode.js';

const local = !native && ['localhost', '127.0.0.1'].includes(location.hostname);
const ago = t => { const m = Math.round((Date.now() - t) / 6e4); return m < 1 ? 'à l’instant' : m < 60 ? `il y a ${m} min` : m < 1440 ? `il y a ${Math.round(m / 60)} h` : `le ${new Date(t).toLocaleDateString('fr')}`; };
export function Me() {
  useStore(); const [busy, setBusy] = useState(false), p = pending();
  const doSync = async () => { setBusy(true); try { await sync(); toast('Progression synchronisée.'); } catch (e) { toast(e.status ? e.message : 'PC injoignable. Votre progression reste sur l’appareil et partira plus tard.'); } setBusy(false); };
  const Seg = ({ k, o }) => html`<div class="seg" role="radiogroup">${o.map(([v, l]) => html`<button key=${v} role="radio" aria-checked=${S[k] === v} onClick=${() => { set({ [k]: v }); applyTheme(); }}>${l}</button>`)}</div>`;
  return html`<div class="page"><${Bar} title="Profil" />
    <section class="paper">${S.token ? html`<div class="row"><div><h2>${S.user}</h2><p>${p ? `${pl(p, 'activité')} à envoyer au PC.` : S.lastSync ? `Synchronisé ${ago(S.lastSync)}.` : 'Jamais synchronisé.'}</p></div><${Kippu} mood="happy" s=${76} /></div><div class="row two"><button class="cta" disabled=${busy} onClick=${doSync}><${Icon} n="sync" s=${20} />${busy ? 'Envoi…' : 'Synchroniser'}</button><button class="ghostb" onClick=${async () => { try { await signOut(); } catch { toast('Rapprochez-vous du PC avant de changer de profil : une partie de la progression n’est pas envoyée.'); } }}>Changer de profil</button></div>`
      : html`<h2>Relier cet appareil</h2><p>Un profil garde la même progression sur le PC et sur vos téléphones. Sans profil, tout reste sur cet appareil.</p><button class="cta" onClick=${() => go('#/connexion')}>Relier à un profil</button>`}</section>
    <h2>Progression</h2><div class="stats"><div><b>${streak()}</b><small>${streak() > 1 ? 'jours d’affilée' : 'jour d’affilée'}</small></div><div><b>${cards.size}</b><small>${cards.size > 1 ? 'cartes apprises' : 'carte apprise'}</small></div><div><b>${days.size}</b><small>${days.size > 1 ? 'jours étudiés' : 'jour étudié'}</small></div></div>
    <ul class="by">${LINES.map(l => { const L = D.lines[l], n = L.reduce((a, s) => a + parts(s).length, 0), k = L.reduce((a, s) => a + parts(s).filter(q => done.has(`${s.id}/${q}`)).length, 0); return html`<li key=${l} class=${'l-' + l}><span><${Badge} line=${l} sm /></span><i><u class="lc" style=${{ width: k / n * 100 + '%' }}></u></i><span>${Math.round(k / n * 100)} %</span></li>`; })}</ul>
    <h2>Réglages</h2><div class="sets paper">
      <label><span>Date de votre examen</span><input type="date" value=${S.examDate} onChange=${e => set({ examDate: e.target.value })} /></label>
      <div><span>Lecture au-dessus des kanji</span><${Seg} k="furi" o=${[['all', 'Toujours'], ['smart', 'Selon le niveau'], ['tap', 'Au toucher'], ['none', 'Jamais']]} /></div>
      <div><span>Romaji</span><${Seg} k="romaji" o=${[[true, 'Afficher'], [false, 'Masquer']]} /></div>
      <div><span>Cartes de révision</span><${Seg} k="cards" o=${[['read', 'Lire'], ['mix', 'Mélange'], ['listen', 'Écouter']]} /></div>
      <div><span>Exercices de lecture</span><${Seg} k="typing" o=${[[true, 'Écrire en romaji'], [false, 'Choisir']]} /></div>
      <div><span>Vitesse de la voix</span><${Seg} k="rate" o=${[[.8, 'Lente'], [1, 'Normale'], [1.2, 'Rapide']]} /></div>
      <div><span>Apparence</span><${Seg} k="theme" o=${[['auto', 'Auto'], ['light', 'Claire'], ['dark', 'Sombre']]} /></div></div>
    ${!native && html`<${Offline} /><h2>Installer sur un téléphone</h2><${Connect} />`}
    ${native && html`<h2>Sur ce téléphone</h2><p>Leçons, examens et voix N5 à N3 sont dans l’application. Les mots N2 et N1 utilisent la voix japonaise d’Android.</p><button class="ghostb" onClick=${() => native.openVoiceSettings()}>Régler la voix d’Android</button>`}
    <h2>Sources</h2><p class="muted">Dictionnaires JMdict et KANJIDIC2 (EDRDG, CC BY-SA 4.0), tracés KanjiVG (CC BY-SA 3.0), listes de mots open-anki-jlpt-decks (MIT), polices Nunito, Baloo 2 et Zen Kaku Gothic New (OFL). Le JLPT ne publie pas de liste officielle : les niveaux sont indicatifs.</p></div>`;
}
export const applyTheme = () => { const t = S.theme === 'auto' ? matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light' : S.theme; document.documentElement.dataset.theme = t; document.querySelectorAll('meta[name=theme-color]').forEach(m => { m.content = t === 'dark' ? '#14143A' : '#86CBEB'; }); native?.setDark(t === 'dark'); };

function Offline() {
  const [n, setN] = useState(null), [run, setRun] = useState(false), can = 'serviceWorker' in navigator && window.isSecureContext, all = [...D.audio].map(a => `audio/${a}.mp3`);
  const count = async () => setN((await (await caches.open('jap-voix')).keys()).length);
  useEffect(() => { can && count(); }, []);
  if (!can) return html`<h2>Hors ligne</h2><p>Cette page est ouverte sans connexion sécurisée, le navigateur interdit donc le mode hors ligne. Installez l’application Android ou suivez l’étape iPhone.</p>`;
  const dl = async () => {
    setRun(true); const c = await caches.open('jap-voix'), have = new Set((await c.keys()).map(r => r.url)), todo = all.filter(u => !have.has(new URL(u, location.href).href)); let bad = 0;
    const work = async () => { for (let u; (u = todo.pop());) { try { const r = await fetch(u); if (r.ok) await c.put(u, r); else bad++; } catch { bad++; } if (todo.length % 25 === 0) count(); } };
    await Promise.all(Array.from({ length: 6 }, work)); await count(); setRun(false); toast(bad ? `${bad} voix non téléchargées. Relancez près du PC.` : 'Toutes les voix sont sur l’appareil.');
  };
  return html`<h2>Hors ligne</h2><p>Les leçons sont déjà sur cet appareil. ${n >= all.length ? 'Les voix aussi.' : `Voix : ${n ?? 0} sur ${all.length}.`}</p>${n < all.length && html`<button class="ghostb" disabled=${run} onClick=${dl}>${run ? 'Téléchargement…' : 'Télécharger les voix'}</button>`}`;
}
export function Connect() {
  const [i, setI] = useState(null), [bad, setBad] = useState(false);
  useEffect(() => { request('/api/info').then(setI).catch(() => setBad(true)); }, []);
  if (bad) return html`<p>Le serveur ne répond pas. Relancez-le sur le PC avec npm start.</p>`;
  if (!i) return html`<p class="muted">Recherche de l’adresse du PC…</p>`;
  if (!i.addresses.length) return html`<p>Ce PC n’est relié à aucun réseau. Connectez-le au Wi-Fi, ou au partage de connexion du téléphone.</p>`;
  const url = `http://${local ? i.addresses[0] : location.hostname}:${i.port}/install`, q = qrcode(0, 'M'); q.addData(url); q.make();
  return html`<div class="connect"><div class="qr" dangerouslySetInnerHTML=${{ __html: q.createSvgTag({ scalable: true, margin: 2 }) }}></div><div><p>Scannez ce code avec l’appareil photo du téléphone, sur le même Wi-Fi que le PC.</p><p class="url">${url}</p>${i.addresses.length > 1 && html`<p class="muted">Autres adresses : ${i.addresses.slice(1).join(', ')}</p>`}</div></div>`;
}
export function SignIn() {
  const [mode, setMode] = useState('register'), [name, setName] = useState(''), [pin, setPin] = useState(''), [srv, setSrv] = useState(S.server), [err, setErr] = useState(''), [busy, setBusy] = useState(''), [found, setFound] = useState(!native || !!S.server);
  const search = async () => { setBusy('find'); setErr(''); try { const u = await nativeCall('discover'); setSrv(u); setFound(true); } catch { setErr('PC introuvable. Vérifiez que le serveur est lancé et que le téléphone est sur le même Wi-Fi, ou saisissez l’adresse affichée sur le PC.'); } setBusy(''); };
  useEffect(() => { if (native && !S.server) search(); }, []);
  const submit = async e => {
    e.preventDefault(); setBusy('go'); setErr('');
    let u = srv.trim().replace(/\/.*$/, m => m.startsWith('//') ? m : ''); u = srv.trim().replace(/\/+$/, ''); if (native) { if (!/^https?:\/\//.test(u)) u = 'http://' + u; if (!/:\d+$/.test(u)) u += ':5858'; }
    try { await signIn(mode, name, pin, native ? u : undefined); toast('Appareil relié.'); set({ welcomed: true }); location.replace('#/profil'); } catch (x) { setErr(x.message); } setBusy('');
  };
  return html`<div class="page"><${Bar} title="Relier à un profil" />
    <div class="seg wide" role="radiogroup"><button role="radio" aria-checked=${mode === 'register'} onClick=${() => setMode('register')}>Nouveau profil</button><button role="radio" aria-checked=${mode === 'login'} onClick=${() => setMode('login')}>J’ai déjà un profil</button></div>
    <form onSubmit=${submit} class="sets">
      ${native && html`<label><span>Adresse du PC</span><input value=${srv} placeholder="192.168.1.20:5858" inputmode="url" autocapitalize="off" required onInput=${e => setSrv(e.target.value)} /></label><button type="button" class="ghostb" disabled=${!!busy} onClick=${search}>${busy === 'find' ? 'Recherche du PC…' : found && srv ? 'PC trouvé. Chercher à nouveau' : 'Chercher le PC sur le réseau'}</button>`}
      <label><span>Nom</span><input value=${name} minlength="2" maxlength="24" required autocomplete="username" onInput=${e => setName(e.target.value)} /></label>
      <label><span>Code (4 à 8 chiffres)</span><input type="password" value=${pin} inputmode="numeric" pattern="[0-9]{4,8}" required autocomplete=${mode === 'login' ? 'current-password' : 'new-password'} onInput=${e => setPin(e.target.value)} /></label>
      ${err && html`<p class="err" role="alert">${err}</p>`}<button class="cta" disabled=${!!busy}>${busy === 'go' ? 'Connexion…' : mode === 'login' ? 'Se connecter' : 'Créer le profil'}</button></form></div>`;
}
