import { html, useState, useEffect, useStore, D, Sign, Bar, Say, Badge, Fav, fold, plain, go, play, toast, Strokes, Top, Bubble } from './lib2.js';
import { KanjiCard } from './lesson.js';
import { List } from './cards.js';
import { cards, review, S } from './store.js';
import { ivLabel } from './fsrs.js';
let memo = '', idx, exp;
const strip = s => fold(s).replace(/[^a-z0-9]/g, '');
export function Search() {
  const [q, setQ] = useState(memo); memo = q;
  idx ??= D.words.map(w => [w, w.jp, w.kana, strip(w.ro), ' ' + fold(w.fr).replace(/[^a-z0-9]+/g, ' ') + ' ']);
  const t = q.trim(), f = fold(t).replace(/[^a-z0-9]+/g, ' ').trim(), r = f.replace(/ /g, '').replace(/ou/g, 'o').replace(/oo/g, 'o').replace(/uu/g, 'u'); let res = [], ks = [], es = [];
  exp ??= D.themes.flatMap(t => t.p).map(x => [x, strip(x.ro).replace(/ou/g, 'o').replace(/oo/g, 'o').replace(/uu/g, 'u'), ' ' + fold(plain(`${x.fr} ${x.sit} ${x.th.fr}`)).replace(/[^a-z0-9]+/g, ' ')]);
  if (t) es = /[぀-ヿ一-龯]/.test(t) ? exp.filter(([x]) => x.jp.includes(t) || x.kana.includes(t)) : f.length > 1 ? exp.map(x => [...x, x[1].startsWith(r) || fold(x[0].fr).startsWith(f) ? 0 : fold(x[0].fr).includes(f) || (f.length > 3 && strip(x[0].fr).includes(strip(f))) ? 1 : x[2].includes(' ' + f) ? 2 : r.length > 3 && x[1].includes(r) ? 3 : 9]).filter(x => x[3] < 9).sort((a, b) => a[3] - b[3]) : [];
  if (t) {
    if (/[぀-ヿ一-龯]/.test(t)) { res = idx.filter(x => x[1].includes(t) || x[2].includes(t)).sort((a, b) => a[1].length - b[1].length); ks = [...new Set(t)].filter(c => D.kanji[c]); }
    else if (f) { const sc = x => x[3] === r || x[3] === f ? 0 : x[4].startsWith(` ${f} `) ? 1 : x[4].includes(` ${f} `) ? 2 : x[3].startsWith(r) ? 3 : x[4].includes(' ' + f) ? 4 : 9; res = idx.map(x => [...x, sc(x)]).filter(x => x[5] < 9).sort((a, b) => a[5] - b[5] || b[0].l - a[0].l); }
  }
  return html`<div class="page"><${Top} jp="辞書" title="Chercher" sub="Le dictionnaire de poche" line=${S.level} /><input class="search" type="search" placeholder="merci, eki, えき ou 駅" aria-label="Chercher un mot" value=${q} onInput=${e => setQ(e.target.value)} />
    ${!t && html`<${Bubble}><p>${exp.length} expressions, ${D.words.length.toLocaleString('fr')} mots et ${Object.keys(D.kanji).length.toLocaleString('fr')} kanji, du N5 au N1, disponibles hors ligne.</p><//>`}
    ${ks.length > 0 && html`<div class="kjs">${ks.map(c => html`<button key=${c} onClick=${() => go('#/kanji/' + c)}><b lang="ja">${c}</b><small>${D.kanji[c].fr}</small></button>`)}</div>`}
    ${t && !res.length && !ks.length && !es.length && html`<${Bubble} mood="sad"><p>Rien pour « ${t} ». Essayez un mot plus court, ou sa lecture en romaji.</p><//>`}
    ${es.length > 0 && html`<h2>Expressions</h2><${List} xs=${es.slice(0, 5).map(x => x[0])} />${res.length > 0 && html`<h2>Mots</h2>`}`}
    <ul class="wl">${res.slice(0, 60).map(([w]) => html`<li key=${w.id}><${Say} a=${w.a} t=${w.kana} /><button class="wline" onClick=${() => go('#/mot/' + w.id)}><b lang="ja">${w.jp}</b><span lang="ja">${w.jp !== w.kana ? w.kana : ''}</span><small>${w.fr}</small></button><${Badge} line=${'N' + w.l} sm /></li>`)}</ul></div>`;
}
const Add = ({ k }) => { useStore(); const c = cards.get(k); return c ? html`<p class="muted center">Dans vos révisions, prochain passage : ${c.iv ? 'intervalle de ' + ivLabel(c.iv) : 'aujourd’hui'}.</p>` : html`<button class="cta" onClick=${() => { review(k, 3); toast('Ajouté à vos révisions.'); }}>Ajouter à mes révisions</button>`; };
export function Word({ id }) {
  const w = D.words[id]; useEffect(() => { w && play(w.a, w.kana); }, [id]); if (!w) return null;
  const ks = [...new Set(w.jp)].filter(c => D.kanji[c]);
  return html`<div class=${'page l-N' + w.l}><${Bar} title=${w.fr.split(/[,;]/)[0]}><${Badge} line=${'N' + w.l} /><${Fav} k=${w.key} /><//>
    <${Sign} line=${'N' + w.l} jp=${w.jp} kana=${w.jp !== w.kana && w.kana} ro=${w.ro} fr=${w.fr}><div class="tools"><${Say} big a=${w.a} t=${w.kana} /><${Say} big a=${w.a} t=${w.kana} rate=${.65} label="Écouter lentement" /></div><//>
    ${w.en ? html`<p class="muted center">Traduction anglaise : ce mot manque au dictionnaire français.</p>` : ''}<${Add} k=${w.key} />
    ${ks.length > 0 && html`<h2>Ses kanji</h2><div class="kjs">${ks.map(c => html`<button key=${c} onClick=${() => go('#/kanji/' + c)}><b lang="ja">${c}</b><small>${D.kanji[c].fr}</small></button>`)}</div>`}</div>`;
}
export function Kanji({ c }) {
  const k = D.kanji[c], [tr, setTr] = useState(false); if (!k) return null;
  return html`<div class="page"><${Bar} title="Kanji"><${Badge} line=${'N' + k.l} /><${Fav} k=${k.key} /><//>${tr ? html`<h2 class="ask">Tracez <span lang="ja">${c}</span></h2><${Strokes} paths=${k.s} trace=${true} />` : html`<${KanjiCard} k=${k} />`}<button class="ghostb" onClick=${() => setTr(!tr)}>${tr ? 'Voir la fiche' : 'M’exercer à le tracer'}</button><${Add} k=${k.key} /></div>`;
}
