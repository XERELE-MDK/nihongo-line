import { html, useState, useEffect, useRef, useStore, D, J, Sign, Badge, Bar, Progress, Choices, Say, Icon, Strokes, play, plain, shuffle, sample, go, parts, PART, stopAudio, pl, Fav, lineOf, toast, Feedback, Bubble, Seal } from './lib2.js';
import { review, practise, log, cards, done, misses, favs, S } from './store.js';
import { toKana, answerKana, sameReading } from './kana.js';

const KJ = { a: ['仮', 'kana'], w: ['語', 'voc'], k: ['漢', 'kan'], g: ['文', 'gra'] };
const senses = w => w.fr.replace(/\(.*?\)/g, '').split(/[,;]/).map(s => s.trim());
/** Wrong answers from the same level, never a near-synonym of the right one. */
const others = (w, f) => { const v = f(w), mine = senses(w), pool = D.words.filter(x => x.l === w.l && x.id !== w.id && f(x) !== v && !x.en && !senses(x).some(s => mine.includes(s))); return [...new Set(shuffle(pool).slice(0, 60).map(f))].slice(0, 3); };
/** One question about a word; the reading is typed unless the reader prefers choices. */
const askWord = (w, m) => m === 'read' ? S.typing ? { t: 'q', key: w.key, m: 'type', w } : { t: 'q', key: w.key, m, w, a: w.kana, o: shuffle([w.kana, ...others(w, x => x.kana)]) } : { t: 'q', key: w.key, m, w, a: w.fr, o: shuffle([w.fr, ...others(w, x => x.fr)]) };
const askKana = (k, hear) => {
  const pool = sample(D.kana.filter(x => x.ro !== k.ro && x.c.length === k.c.length && (x.c < '゠') === (k.c < '゠')), 3);
  return hear ? { t: 'q', key: k.key, m: 'hear', k, a: k.c, o: shuffle([k.c, ...pool.map(x => x.c)]) } : { t: 'q', key: k.key, m: 'kana', k, a: k.ro, o: shuffle([k.ro, ...pool.map(x => x.ro)]) };
};
const askKanji = k => ({ t: 'q', key: k.key, m: 'kfr', k, a: k.fr, o: shuffle([k.fr, ...sample([...new Set(Object.values(D.kanji).filter(x => x.l === k.l && x.fr !== k.fr).map(x => x.fr))], 3)]) });
const askGrammar = (g, e) => { const a = e.j.match(/\*(.+?)\*/)[1]; return { t: 'q', key: g.key, m: 'cloze', e, a, o: shuffle([a, ...e.d]) }; };
const wordModes = w => w.jp !== w.kana ? ['fr', 'listen', 'read'] : ['fr', 'listen'];
/** An expression is asked by meaning, against others of its own level. */
const askExpr = (x, n) => ({ t: 'q', key: x.key, m: n % 2 ? 'listen' : 'fr', w: x, a: x.fr, o: shuffle([x.fr, ...sample([...new Set(D.themes.filter(t => t.l === x.l).flatMap(t => t.p.map(p => p.fr)).filter(f => f !== x.fr))], 3)]) });
const askAny = (x, n) => x.key[0] === 'e' ? askExpr(x, n) : x.key[0] === 'w' ? askWord(x, wordModes(x).at(-1 - n % wordModes(x).length)) : x.key[0] === 'a' ? askKana(x, n % 2) : x.key[0] === 'k' ? askKanji(x) : askGrammar(x, sample(x.e, 1)[0]);
/** Turns a part of a station into an ordered list of steps: discover a few, then practise them. */
function plan(st, p) {
  const out = [], push = (...x) => out.push(...x);
  if (p === 'w') {
    const ws = st.w.map(i => D.words[i]);
    for (let i = 0; i < ws.length; i += 5) {
      const g = ws.slice(i, i + 5); g.forEach(w => push({ t: 'word', w }));
      push(...shuffle(g.map((w, j) => askWord(w, wordModes(w)[(i + j) % wordModes(w).length]))));
    }
  } else if (p === 'a') {
    const cs = st.c.map(i => D.kana[i]);
    for (let i = 0; i < cs.length; i += 5) {
      const g = cs.slice(i, i + 5); g.forEach(k => push({ t: 'kana', k }));
      push(...shuffle(g).map((k, j) => askKana(k, j % 2 === 0)));
    }
  } else if (p === 'k') {
    const ks = st.k.map(c => D.kanji[c]); 
    ks.forEach(k => push({ t: 'kanji', k }, { t: 'trace', k }));
    push(...shuffle(ks).map(askKanji));
  } else {
    const g = D.byKey.get('g:' + st.g[0]); push({ t: 'grammar', g });
    push(...g.e.map(e => askGrammar(g, e)));
  }
  return out;
}

export function Station({ id }) {
  const [line, n] = id.split('-'), L = D.lines[line], st = L?.[n - 1];
  if (!st) { go('#/'); return null; }
  const ps = parts(st), nextP = ps.find(p => !done.has(`${id}/${p}`));
  const count = { a: st.c?.length, w: st.w?.length, k: st.k?.length, g: 1 };
  return html`<div class=${'page l-' + line}>
    <${Bar} title=${st.fr}><${Badge} line=${line} n=${st.i + 1} /><//>
    <${Sign} line=${line} jp=${st.jp} kana=${st.kana} ro=${st.ro} prev=${L[st.i - 1]?.ro} next=${L[st.i + 1]?.ro} />
    <ul class="parts">${ps.map(p => { const ok = done.has(`${id}/${p}`); return html`<li key=${p}><button class=${ok ? 'ok' : ''} onClick=${() => go(`#/lecon/${id}/${p}`)}>
      ${ok ? html`<span class="tick"><${Icon} n="check" s=${24} /></span>` : html`<${Seal} c=${KJ[p][0]} k=${KJ[p][1]} />`}
      <span><b>${PART[p]}</b><small>${p === 'g' ? D.byKey.get('g:' + st.g[0]).t : p === 'k' ? html`<span lang="ja">${st.k.join('　')}</span>` : p === 'a' ? html`<span lang="ja">${st.c.map(i => D.kana[i].c).join('　')}</span>` : pl(count[p], 'mot')}</small></span><${Icon} n="next" s=${20} /></button></li>`; })}</ul>
    <button class="cta" onClick=${() => go(`#/lecon/${id}/${nextP || ps[0]}`)}>${nextP ? `Commencer : ${PART[nextP].toLowerCase()}` : 'Refaire la station'}</button>
    ${st.w && html`<h2>Les mots de la station</h2><ul class="wl">${st.w.map(i => { const w = D.words[i]; return html`<li key=${i}><${Say} a=${w.a} t=${w.kana} /><button class="wline" onClick=${() => go('#/mot/' + w.id)}><b lang="ja">${w.jp}</b><span lang="ja">${w.jp !== w.kana ? w.kana : ''}</span><small>${w.fr}</small></button></li>`; })}</ul>`}
  </div>`;
}

export function Lesson({ id, part }) {
  const [line, n] = id.split('-'), st = D.lines[line]?.[n - 1], [steps] = useState(() => plan(st, part));
  const finish = miss => {
    // First answers decide the first interval of each new card. Cards already in review keep their own schedule.
    for (const [k, bad] of miss) if (!cards.has(k)) review(k, bad ? 1 : 3); else if (bad) log({ k: 'p', c: k, g: 1, p: 1 });
    log({ k: 's', s: `${id}/${part}` });
  };
  return html`<${Run} first=${steps} lineFor=${() => line} onEnd=${finish} End=${({ miss }) => html`<${Arrived} st=${st} part=${part} miss=${miss} />`} />`;
}
const keyOf = s => s.key || (s.w || s.k || s.g).key;
/** Plays a list of steps. A missed question comes back at the end. */
function Run({ first, lineFor, onAnswer, onEnd, End }) {
  const [steps, setSteps] = useState(first), [i, setI] = useState(0), [pick, setPick] = useState(null), [right, setRight] = useState(false), [miss] = useState(() => new Map()), told = useRef(false);
  const s = steps[i], end = i >= steps.length, foot = useRef(null);
  useEffect(() => {
    if (!s) return; scrollTo(0, 0);
    if (s.t === 'word') play(s.w.a, s.w.kana); if (s.t === 'kana') play(s.k.a, s.k.c);
    if (s.t === 'q') { if (s.m === 'listen') play(s.w.a, s.w.kana); if (s.m === 'hear') play(s.k.a, s.k.c); }
    return stopAudio;
  }, [i]);
  useEffect(() => { if (end) onEnd?.(miss); }, [end]);
  useEffect(() => { if (pick != null && s?.m === 'type') foot.current?.focus(); }, [pick]);
  if (end) return html`<${End} miss=${miss} />`;
  const line = lineFor(s);
  const onPick = (j, ok) => {
    setPick(j); setRight(ok); if (!miss.has(s.key)) { miss.set(s.key, 0); onAnswer?.(s.key, ok); }
    if (!ok) { miss.set(s.key, miss.get(s.key) + 1); setSteps([...steps, s.o ? { ...s, o: shuffle(s.o) } : { ...s }]); }
    if (s.w && s.m !== 'listen') play(s.w.a, s.w.kana); if (s.e) play(s.e.a, s.e.j); if (s.k?.a && s.m === 'kana') play(s.k.a, s.k.c);
  };
  const nxt = () => { setPick(null); setI(i + 1); };   // together, so no step ever sees the previous answer
  // A known item skips its questions; a first good review brings it back in three days as a check.
  const known = () => {
    const k = keyOf(s);
    if (!cards.has(k)) { review(k, 3); if (!told.current) toast('Questions passées. Une vérification viendra dans 3 jours.'); told.current = true; }
    setSteps(steps.filter((x, j) => j <= i || keyOf(x) !== k)); nxt();
  };
  return html`<div class=${'page lesson l-' + line}>
    <header class="bar"><button class="icon" aria-label="Quitter la leçon" onClick=${() => history.back()}><${Icon} n="close" /></button><${Progress} v=${i / steps.length} /><${Fav} k=${keyOf(s)} /></header>
    <div class="stage" key=${i}>
      ${s.t === 'word' && html`<${Sign} line=${line} jp=${s.w.jp} kana=${s.w.jp !== s.w.kana && s.w.kana} ro=${S.romaji && s.w.ro} fr=${s.w.fr}><div class="tools"><${Say} big a=${s.w.a} t=${s.w.kana} /><${Say} big a=${s.w.a} t=${s.w.kana} rate=${.65} label="Écouter lentement" /></div>${s.w.jp !== s.w.kana && html`<div class="inside">${[...new Set(s.w.jp)].filter(c => D.kanji[c]).map(c => html`<span><b lang="ja">${c}</b>${D.kanji[c].fr}</span>`)}</div>`}<//>${s.w.en ? html`<p class="muted center">Traduction anglaise : ce mot manque au dictionnaire français.</p>` : ''}`}
      ${s.t === 'kana' && html`<${Sign} line=${line} jp=${s.k.c} ro=${s.k.ro}><div class="tools"><${Say} big a=${s.k.a} t=${s.k.c} /></div><//>${s.k.s.length === 1 && html`<${Strokes} paths=${s.k.s[0]} trace=${true} />`}`}
      ${s.t === 'kanji' && html`<${KanjiCard} k=${s.k} />`}
      ${s.t === 'trace' && html`<h2 class="ask">Tracez <span lang="ja">${s.k.c}</span>, ${s.k.fr}</h2><${Strokes} paths=${s.k.s} trace=${true} />`}
      ${s.t === 'grammar' && html`<${GrammarCard} g=${s.g} />`}
      ${s.t === 'q' && html`<${Question} s=${s} pick=${pick} onPick=${onPick} line=${line} />`}
    </div>
    ${s.t === 'q' && pick != null ? html`<${Feedback} ok=${right} btn=${foot} onNext=${nxt} note=${!right && 'Cette question reviendra à la fin.'} />` : s.t !== 'q' && html`<footer class="foot"><div class="row two">${s.t !== 'trace' && html`<button class="ghostb" onClick=${known}>Je connais déjà</button>`}<button class="cta" onClick=${nxt}>${s.t === 'grammar' ? 'S’entraîner' : 'Continuer'}</button></div></footer>`}
  </div>`;
}
const ASK = { fr: 'Que veut dire ce mot ?', listen: 'Qu’avez-vous entendu ?', read: 'Comment se lit ce mot ?', kana: 'Quel est ce son ?', hear: 'Quel kana entendez-vous ?', kfr: 'Que veut dire ce kanji ?', cloze: 'Complétez la phrase' };
/** The kana appear on the sign while romaji is typed, so the field itself stays untouched by the app. */
function Typed({ s: { w }, pick, onPick, line }) {
  const [v, setV] = useState(''), [hint, setHint] = useState(false), box = useRef(null);
  useEffect(() => { box.current?.focus(); }, []);
  const check = e => {
    e.preventDefault(); if (!v.trim()) return;
    const ok = sameReading(v, w.kana, w.ro);
    if (!ok && D.words.some(x => x.jp === w.jp && x.key !== w.key && sameReading(v, x.kana, x.ro))) { setHint(true); setV(''); box.current?.focus(); return; }
    onPick(v, ok);
  };
  const ok = pick != null && sameReading(pick, w.kana, w.ro);
  return html`<h2 class="ask">Écrivez la lecture de ce mot</h2>
    <${Sign} line=${line} jp=${w.jp} kana=${pick == null ? toKana(v) || '　' : w.kana} ro=${pick != null && S.romaji && w.ro} fr=${(pick != null || hint) && w.fr} />
    ${pick == null ? html`<form class="type" onSubmit=${check}><input ref=${box} class="search" value=${v} placeholder="Par exemple : taberu" aria-label="Lecture en romaji ou en kana" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck=${false} enterkeyhint="done" onInput=${e => setV(e.target.value)} />
      ${hint && html`<p role="status">Cette lecture existe aussi. Ici, écrivez l’autre.</p>`}
      <button class="cta" disabled=${!v.trim()}>Vérifier</button><button type="button" class="ghostb" onClick=${() => onPick('', false)}>Je ne sais pas</button></form>`
    : !ok && pick && html`<p class="verdict">Vous avez écrit <b lang="ja">${answerKana(pick)}</b>.</p>`}`;
}
function Question({ s, pick, onPick, line }) {
  if (s.m === 'type') return html`<${Typed} s=${s} pick=${pick} onPick=${onPick} line=${line} />`;
  const jpOpts = ['read', 'hear', 'cloze'].includes(s.m);
  return html`<h2 class="ask">${s.m === 'fr' && s.key[0] === 'e' ? 'Que veut dire cette expression ?' : ASK[s.m]}</h2>
    ${(s.m === 'fr' || s.m === 'read') && html`<${Sign} line=${line} jp=${s.w.jp} size=${s.key[0] === 'e' && s.w.jp.length + 3} kana=${pick != null && s.w.jp !== s.w.kana && s.w.kana} ro=${pick != null && S.romaji && s.w.ro} fr=${s.m === 'read' && pick != null && s.w.fr} />`}
    ${s.m === 'listen' && html`<div class="hear"><${Say} big a=${s.w.a} t=${s.w.kana} /><${Say} big a=${s.w.a} t=${s.w.kana} rate=${.65} label="Écouter lentement" />${pick != null && html`<b lang="ja">${s.w.jp}</b>`}</div>`}
    ${s.m === 'hear' && html`<div class="hear"><${Say} big a=${s.k.a} t=${s.k.c} /></div>`}
    ${(s.m === 'kana' || s.m === 'kfr') && html`<${Sign} line=${line} jp=${s.k.c} />`}
    ${s.m === 'cloze' && html`<div class="sentence"><${J} t=${s.e.j} blank=${pick == null ? true : s.a} /><p>${s.e.f}</p></div>`}
    <${Choices} opts=${s.o} answer=${s.a} picked=${pick} onPick=${onPick} cls=${jpOpts ? 'jpo' : ''} render=${o => jpOpts ? html`<${J} t=${o} />` : o} />`;
}
export const KanjiCard = ({ k }) => html`<div class="kcard"><h2 class="ask"><span lang="ja">${k.c}</span> ${k.fr}</h2><${Strokes} paths=${k.s} />
  <dl class="reads">${k.on.length > 0 && html`<dt>Lecture chinoise</dt><dd lang="ja">${k.on.join('、')}</dd>`}${k.kun.length > 0 && html`<dt>Lecture japonaise</dt><dd lang="ja">${k.kun.join('、')}</dd>`}</dl>
  ${k.w.length > 0 && html`<ul class="wl">${k.w.slice(0, 5).map(i => { const w = D.words[i]; return html`<li key=${i}><${Say} a=${w.a} t=${w.kana} /><button class="wline" onClick=${() => go('#/mot/' + w.id)}><b lang="ja">${w.jp}</b><span lang="ja">${w.kana}</span><small>${w.fr}</small></button></li>`; })}</ul>`}</div>`;
export const GrammarCard = ({ g }) => html`<div class="gcard"><h2 class="ask">${g.t}</h2><p class="pattern" lang="ja">${g.p}</p><p>${g.x}</p>
  ${g.e.map((e, i) => html`<div class="sentence row" key=${i}><${Say} a=${e.a} t=${e.j} /><div><${J} t=${e.j} /><p>${e.f}</p></div></div>`)}</div>`;

function Arrived({ st, part, miss }) {
  const bad = [...miss].filter(([, n]) => n).map(([k]) => D.byKey.get(k)), nextP = parts(st).find(p => !done.has(`${st.id}/${p}`)), nx = D.lines[st.line][st.i + 1];
  return html`<div class=${'page lesson l-' + st.line}><div class="stage arrive">
    <div class="stamp" lang="ja">到着<small>${st.ro}</small></div>
    <${Bubble} mood="happy"><h2>${bad.length ? 'Vous êtes arrivé !' : 'Trajet parfait !'}</h2><p>${PART[part]} : partie terminée. ${bad.length ? `${pl(bad.length, 'élément')} à retravailler.` : 'Première révision dans quelques jours.'}</p><//>
    ${bad.length > 0 && html`<h2>À retravailler</h2><p class="muted">Ces éléments reviendront en premier dans vos révisions.</p><ul class="wl">${bad.map(x => html`<li key=${x.key}><b lang="ja">${x.jp || x.c || x.t}</b> <small>${x.fr || x.ro || x.p}</small></li>`)}</ul>`}</div>
    <footer class="foot">${nextP ? html`<button class="cta" onClick=${() => location.replace(`#/lecon/${st.id}/${nextP}`)}>Continuer : ${PART[nextP].toLowerCase()}</button>` : nx && html`<button class="cta" onClick=${() => location.replace('#/station/' + nx.id)}>Station suivante : ${nx.fr}</button>`}
      <button class="ghostb" onClick=${() => go('#/')}>Retour à l’accueil</button></footer></div>`;
}

// ---------- sessions apart from the schedule: mistakes and favourites
const DECK = { erreurs: { t: 'Mes erreurs', keys: () => [...misses.keys()], none: 'Aucune erreur à corriger. Les réponses manquées en leçon ou en révision arrivent ici.', how: 'Une bonne réponse retire l’élément de la liste.' },
  favoris: { t: 'Mes favoris', keys: () => [...favs].reverse(), none: 'Aucun favori. Touchez l’étoile d’une expression, d’un mot ou d’un kanji pour le garder ici.', how: 'Touchez l’étoile pour retirer un élément.' } };
const deck = kind => (DECK[kind] || DECK.erreurs).keys().map(k => D.byKey.get(k)).filter(Boolean), SIZE = 20;
export function Deck({ kind }) {
  useStore(); const d = DECK[kind] || DECK.erreurs, xs = deck(kind);
  const open = x => x.key[0] === 'e' ? go(`#/expression/${x.th.id}/${x.i + 1}`) : x.key[0] === 'w' ? go('#/mot/' + x.id) : x.key[0] === 'k' && go('#/kanji/' + x.c);
  return html`<div class="page"><${Bar} title=${d.t} />
    ${xs.length ? html`<button class="cta" onClick=${() => go('#/seance/' + kind)}>${xs.length > SIZE ? `S’entraîner sur ${SIZE} éléments` : 'S’entraîner'}</button><p class="muted">${d.how}</p>
      <ul class="wl">${xs.slice(0, 200).map(x => html`<li key=${x.key}>${x.a && html`<${Say} a=${x.a} t=${x.kana || x.c} />`}<button class="wline" disabled=${'ag'.includes(x.key[0])} onClick=${() => open(x)}><b lang=${x.key[0] === 'g' ? 'fr' : 'ja'}>${x.jp || x.c || x.t}</b><span lang="ja">${x.kana && x.kana !== x.jp ? x.kana : ''}</span><small>${x.fr || x.ro || x.p}</small></button><${Fav} k=${x.key} /></li>`)}</ul>`
    : html`<${Bubble} mood="happy"><p>${d.none}</p><//><button class="cta" onClick=${() => go('#/')}>Retour à l’accueil</button>`}</div>`;
}
export function Practice({ kind }) {
  const [round, setRound] = useState(0);
  return html`<${Session} kind=${kind} key=${round} again=${() => setRound(round + 1)} />`;
}
function Session({ kind, again }) {
  const [steps] = useState(() => { const xs = deck(kind); return shuffle((kind === 'favoris' ? shuffle(xs) : xs).slice(0, SIZE)).map(askAny); });
  const End = ({ miss }) => {
    const bad = [...miss].filter(([, n]) => n).map(([k]) => D.byKey.get(k)), left = deck(kind).length;
    return html`<div class="page lesson"><div class="stage arrive"><${Bubble} mood=${bad.length ? 'calm' : 'happy'}><h2>Séance terminée</h2><p>${miss.size ? `${miss.size - bad.length} sur ${miss.size} du premier coup.` : 'Cette liste est vide.'}</p><//>
      ${bad.length > 0 && html`<h2>À retravailler</h2><ul class="wl">${bad.map(x => html`<li key=${x.key}><b lang="ja">${x.jp || x.c || x.t}</b> <small>${x.fr || x.ro || x.p}</small></li>`)}</ul>`}</div>
      <footer class="foot">${left > 0 && html`<button class="cta" onClick=${again}>${kind === 'favoris' ? 'Refaire une séance' : `Reprendre les erreurs restantes (${left})`}</button>`}<button class=${left ? 'ghostb' : 'cta'} onClick=${() => location.replace('#/reviser')}>Retour aux révisions</button></footer></div>`;
  };
  return html`<${Run} first=${steps} lineFor=${s => lineOf(D.byKey.get(s.key))} onAnswer=${practise} End=${End} />`;
}
