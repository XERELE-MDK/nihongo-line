import { html, useState, useEffect, useRef, render } from './vendor/preact.js';
import { native, nativeCall } from './native.js';
import { Kippu } from './scene.js';
import { S, subscribe, favs, favourite } from './store.js';
export { Kippu, Scene, Top, Bubble, Seal, Noren } from './scene.js';
export { html, useState, useEffect, useRef, render };

// ---------- data
export const D = { words: [], kana: [], grammar: [], themes: [], lines: {}, kanji: {}, exams: {}, audio: new Set(), byKey: new Map() };
export async function loadData() {
  const get = n => fetch(`data/${n}.json`).then(r => { if (!r.ok) throw new Error('Contenu introuvable : ' + n); return r.json(); });
  const [core, kanji, exams, audio] = await Promise.all(['core', 'kanji', 'exams', 'audio'].map(get));
  D.words = core.words.map(([id, jp, kana, ro, fr, l, a, en]) => ({ id, jp, kana, ro, fr, l, a, en, key: `w:${jp}|${kana}` }));
  D.kana = core.kana.map(([c, ro, a, s]) => ({ c, ro, a, s, key: 'a:' + c }));
  D.grammar = core.grammar.map(g => ({ ...g, key: 'g:' + g.id }));
  D.kanji = kanji; D.exams = exams; D.audio = new Set(audio);
  for (const [k, st] of Object.entries(core.lines)) D.lines[k] = st.map((s, i) => ({ ...s, id: `${k}-${i + 1}`, line: k, i }));
  D.themes = core.themes.map((t, n) => ({ ...t, n })); for (const t of D.themes) t.p = t.p.map((p, i) => ({ ...p, key: 'e:' + plain(p.j), jp: plain(p.j), kana: p.j.replace(RUBY, '$2'), ro: p.r, fr: p.f, l: t.l, th: t, i }));
  for (const x of [...D.words, ...D.kana, ...D.grammar, ...D.themes.flatMap(t => t.p)]) D.byKey.set(x.key, x);
  for (const [c, k] of Object.entries(kanji)) { k.c = c; k.key = 'k:' + c; D.byKey.set(k.key, k); }
}
export const LV = { K: 9, N5: 5, N4: 4, N3: 3, N2: 2, N1: 1 };
export const LINES = ['K', 'N5', 'N4', 'N3', 'N2', 'N1'];
export const LINE_NAME = { K: 'Kana', N5: 'N5', N4: 'N4', N3: 'N3', N2: 'N2', N1: 'N1' };
export const parts = s => [s.c?.length && 'a', s.w?.length && 'w', s.k?.length && 'k', s.g?.length && 'g'].filter(Boolean);
export const PART = { a: 'Kana', w: 'Vocabulaire', k: 'Kanji', g: 'Grammaire' };

// ---------- helpers
export const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const sample = (a, n) => shuffle(a).slice(0, n);
export const go = h => { location.hash = h; };
export const back = () => history.length > 1 ? history.back() : go('#/');
export const pl = (n, s, p = s + 's') => `${n} ${n > 1 ? p : s}`;
export const useStore = () => { const [, f] = useState(0); useEffect(() => subscribe(() => f(n => n + 1)), []); };
export const fold = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
let tt; export function toast(m) { const t = document.getElementById('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 3600); }

// ---------- Japanese text with furigana: 漢字[かんじ], *target*, <u>underlined</u>
const RUBY = /((?:[一-龯々〆ヶ]|か(?=月\[))+)\[([^\]]+)\]/g;
export const plain = s => s.replace(RUBY, '$1').replace(/[*]|<\/?u>/g, '');
/** mode: 'exam' shows furigana only above `level`; otherwise the reader's own setting applies. */
export function J({ t, level = 9, mode, blank, hl = true, cls = '' }) {
  const pref = mode === 'exam' ? 'smart' : mode || S.furi, out = [];
  const lv = mode === 'exam' ? level : LV[S.level] === 9 ? 6 : LV[S.level];
  const seg = (str, key) => {
    const o = []; let i = 0;
    for (const m of str.matchAll(RUBY)) {
      if (m.index > i) o.push(str.slice(i, m.index));
      const hard = [...m[1]].some(c => (D.kanji[c]?.l ?? 0) < lv);
      const show = pref === 'all' || (pref === 'smart' && (mode === 'exam' ? hard : hard || lv === 5));
      o.push(show ? html`<ruby>${m[1]}<rt>${m[2]}</rt></ruby>` : pref === 'tap' ? html`<${Tap} k=${m[1]} r=${m[2]} />` : m[1]); i = m.index + m[0].length;
    }
    o.push(str.slice(i)); return o;
  };
  t.split(/(\*[^*]+\*|<u>.*?<\/u>|\n|【\d】)/).forEach(p => {
    if (!p) return;
    if (p === '\n') out.push(html`<br />`);
    else if (p[0] === '*') out.push(blank ? html`<span class="gap" aria-label="mot manquant">${blank === true ? '' : html`<${J} t=${blank} />`}</span>` : hl ? html`<b class="hl">${seg(p.slice(1, -1))}</b>` : seg(p.slice(1, -1)));
    else if (p.startsWith('<u>')) out.push(html`<u>${seg(p.slice(3, -4))}</u>`);
    else if (p[0] === '【') out.push(html`<span class="gapn">${p[1]}</span>`);
    else out.push(...seg(p));
  });
  return html`<span lang="ja" class=${'jp ' + cls}>${out}</span>`;
}
function Tap({ k, r }) { const [o, f] = useState(false); return html`<ruby class="tap" onClick=${e => { e.stopPropagation(); f(!o); }}>${k}<rt>${o ? r : '・'}</rt></ruby>`; }

// ---------- audio
const el = new Audio(); let token = 0, url;
export const hasAudio = a => a && D.audio.has(a);
export function stopAudio() { token++; el.pause(); native?.stopSpeak(); window.speechSynthesis?.cancel(); }
export const audioBlob = a => fetch(`audio/${a}.mp3`).then(r => { if (!r.ok) throw new Error('Voix absente'); return r.blob(); });
/** Plays the recorded voice, or the phone's Japanese voice when there is no recording. Resolves when finished. */
export async function play(a, text, rate = S.rate) {
  stopAudio(); const me = token;
  if (hasAudio(a)) try {
    const b = await audioBlob(a); if (me !== token) return;
    if (url) URL.revokeObjectURL(url);
    el.src = url = URL.createObjectURL(b); el.playbackRate = rate; el.preservesPitch = true;
    await el.play();
    return await new Promise(ok => { el.onended = ok; el.onpause = ok; });
  } catch (e) { if (me !== token || e.name === 'NotAllowedError' || e.name === 'AbortError') return; }
  if (!text) return toast('Cette voix n’est pas encore sur l’appareil. Téléchargez les voix dans Profil.');
  text = plain(text);
  if (native) return nativeCall('speak', text, rate).catch(e => toast(e.message));
  const v = window.speechSynthesis?.getVoices().find(v => v.lang.replace('_', '-').startsWith('ja'));
  if (!v) return toast('Aucune voix japonaise sur cet appareil.');
  const u = new SpeechSynthesisUtterance(text); u.voice = v; u.lang = 'ja-JP'; u.rate = rate * 0.9;
  return new Promise(ok => { u.onend = u.onerror = ok; speechSynthesis.speak(u); });
}
export const audioEl = el;
window.speechSynthesis?.getVoices();

// ---------- icons (24px, stroke)
const I = {
  map: 'M6 4v16M6 8h8a4 4 0 0 1 0 8H6|c6 4 2|c6 20 2', cards: 'M4 7h12v13H4zM8 7V4h12v13h-4', talk: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21',
  exam: 'M5 3h14v18H5zM8.5 8h.01M8.5 12h.01M8.5 16h.01M12 8h4M12 12h4M12 16h4', find: 'M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM15.5 15.5 21 21', me: 'M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM4 21c0-4.5 3.5-7 8-7s8 2.5 8 7',
  play: 'M4 9.5v5h3.5L12 19V5L7.500 9.5zM15.500 9a4.500 4.500 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11', back: 'M15 5l-7 7 7 7', close: 'M6 6l12 12M18 6 6 18', check: 'M5 12.500 10 17.500 19.500 7', sync: 'M4 12a8 8 0 0 1 14-5l2 2M20 4v5h-5M20 12a8 8 0 0 1-14 5l-2-2M4 20v-5h5', off: 'M3 3l18 18M8.500 15.500a5 5 0 0 1 7 0M5 12a10 10 0 0 1 4-2.400M12 19h.01M13 9.100a10 10 0 0 1 6 2.900',
  undo: 'M9 7 4 12l5 5M4 12h10a6 6 0 0 1 6 6', rec: 'M12 4a8 8 0 1 1 0 16 8 8 0 0 1 0-16zM12 9.500a2.500 2.500 0 1 1 0 5 2.500 2.500 0 0 1 0-5z', next: 'M9 5l7 7-7 7', phone: 'M7 3h10v18H7zM11 18h2', star: 'M12 3.500l2.600 5.300 5.900.8-4.300 4.100 1 5.800L12 16.700 6.800 19.500l1-5.800L3.500 9.600l5.900-.8z',
};
export const Icon = ({ n, s = 24 }) => html`<svg width=${s} height=${s} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n].split('|').map(p => p[0] === 'c' ? html`<circle cx=${p.slice(1).split(' ')[0]} cy=${p.split(' ')[1]} r=${p.split(' ')[2]} fill="var(--surface)" />` : html`<path d=${p} />`)}</svg>`;

// ---------- shared pieces
export const Say = ({ a, t, rate, big, label = 'Écouter' }) => html`<button class=${'say' + (big ? ' big' : '')} aria-label=${label} onClick=${e => { e.stopPropagation(); play(a, t, rate); }}>${rate && rate < 1 ? html`<b class="slow">Lent</b>` : html`<${Icon} n="play" s=${big ? 30 : 22} />`}</button>`;
export const Fav = ({ k }) => { useStore(); const on = favs.has(k); return html`<button class="icon fav" aria-pressed=${on} aria-label=${on ? 'Retirer des favoris' : 'Ajouter aux favoris'} onClick=${() => { favourite(k, !on); toast(on ? 'Retiré de vos favoris.' : 'Ajouté à vos favoris.'); }}><${Icon} n="star" /></button>`; };
/** Line a studied item belongs to. */
export const lineOf = x => 'c' in x && x.ro ? 'K' : 'N' + x.l;
export const Badge = ({ line, n, sm }) => html`<span class=${'badge l-' + line + (sm ? ' sm' : '')}><i>${line === 'K' ? 'か' : line}</i>${n != null && html`<b>${String(n).padStart(2, '0')}</b>`}</span>`;
export const Bar = ({ title, onBack = back, children }) => html`<header class="bar"><button class="icon" aria-label="Retour" onClick=${onBack}><${Icon} n="back" /></button><h1>${title}</h1>${children}</header>`;
export const Progress = ({ v }) => html`<div class="prog" role="progressbar" aria-valuenow=${Math.round(v * 100)} aria-valuemin="0" aria-valuemax="100"><i style=${{ transform: `scaleX(${v})` }}></i></div>`;
/** Answer panel at the foot of a question. */
export const Feedback = ({ ok, note, onNext, btn, label = 'Continuer' }) => html`<footer class=${'foot fb ' + (ok ? 'good' : 'bad')}><div class="fbt" role="status"><${Kippu} mood=${ok ? 'happy' : 'sad'} s=${62} /><div><b>${ok ? 'Exact !' : 'Pas encore'}</b><p>${note || (ok ? 'Bien joué, on continue.' : 'La bonne réponse est affichée au-dessus.')}</p></div></div><button class="cta" ref=${btn} onClick=${onNext}>${label}</button></footer>`;
/** The station nameboard: kana, kanji, romaji, and the line band when it has neighbours. */
export const Sign = ({ line, jp, kana, ro, fr, prev, next, hide, badge, children, size }) => html`<div class=${`sign l-${line}`}>
  ${badge}
  ${kana && html`<div class="sign-kana" lang="ja">${hide ? '　' : kana}</div>`}
  <div class=${'sign-jp' + ((size || jp.length) > 5 ? ' long' : '') + ((size || jp.length) > 9 ? ' xlong' : '')} lang="ja">${jp}</div>
  ${!hide && ro && html`<div class="sign-ro">${ro}</div>`}
  ${(prev || next) && html`<div class="band"><span>${prev || ''}</span><i></i><span>${next || ''}</span></div>`}
  ${!hide && fr && html`<div class="sign-fr">${fr}</div>`}
  ${children}</div>`;
export const Choices = ({ opts, answer, picked, onPick, render: R = o => o, cls = '' }) => html`<div class=${'choices ' + cls}>${opts.map((o, i) => html`<button key=${i} disabled=${picked != null} class=${picked == null ? '' : o === answer ? 'good' : i === picked ? 'bad' : 'dim'} onClick=${() => onPick(i, o === answer)}><span class="num">${i + 1}</span><span>${R(o)}</span>${picked != null && o === answer && html`<${Icon} n="check" s=${20} />`}</button>`)}</div>`;
