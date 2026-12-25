import { html, useState, useEffect, useRef, useStore, D, J, Icon, Choices, play, audioBlob, hasAudio, toast, stopAudio, audioEl, shuffle, sample, go, Bar, LV, pl, Badge, Top } from './lib2.js';
import { S, exams, log } from './store.js';

const TYPE = { yomi: ['漢字読み', 'Lecture des kanji'], kaki: ['表記', 'Écriture en kanji'], context: ['文脈規定', 'Mot selon le contexte'], synonym: ['言い換え類義', 'Phrase équivalente'], usage: ['用法', 'Emploi du mot'], gram: ['文法形式', 'Forme grammaticale'], star: ['文の組み立て', 'Remettre dans l’ordre'], cloze: ['文章の文法', 'Grammaire d’un texte'], read: ['読解', 'Compréhension écrite'], task: ['課題理解', 'Comprendre la tâche'], point: ['ポイント理解', 'Saisir le point clé'], say: ['発話表現', 'Choisir quoi dire'], quick: ['即時応答', 'Répondre du tac au tac'], voc: ['語彙', 'Vocabulaire'], lis: ['聴解', 'Écoute'] };
const DO = { yomi: 'Comment se lit le mot souligné ?', kaki: 'Comment s’écrit le mot souligné ?', context: 'Quel mot complète la phrase ?', synonym: 'Quelle phrase a presque le même sens ?', usage: 'Dans quelle phrase ce mot est-il bien employé ?', gram: 'Quelle forme complète la phrase ?', star: 'Quel élément va à la place de l’étoile ?', cloze: 'Que mettre dans la case ?', task: 'Écoutez, puis répondez.', point: 'Écoutez, puis répondez.', say: 'Écoutez la situation et les trois propositions.', quick: 'Écoutez la phrase et les trois réponses.' };
/** Sections, minutes and pass marks. Marks follow the official scale: total and per-section minimum. */
const FULL = {
  N5: { sec: [['Vocabulaire', 15, { yomi: 7, kaki: 5, context: 6, synonym: 3 }], ['Grammaire et lecture', 30, { gram: 9, star: 4, cloze: 1, 'read-short': 2, 'read-mid': 1, 'read-info': 1 }], ['Écoute', 20, { task: 4, point: 4, say: 5, quick: 6 }]], pass: 80 },
  N4: { sec: [['Vocabulaire', 20, { yomi: 7, kaki: 5, context: 8, synonym: 4, usage: 4 }], ['Grammaire et lecture', 40, { gram: 13, star: 4, cloze: 1, 'read-short': 3, 'read-mid': 1, 'read-info': 1 }], ['Écoute', 25, { task: 4, point: 4, say: 5, quick: 6 }]], pass: 90 },
};
const QUICK = [['Test rapide', 10, { yomi: 3, kaki: 2, context: 3, gram: 4, star: 1, 'read-short': 1, quick: 2 }]];

function questions(lv, type, n) {
  const E = D.exams[lv], fix = (q, o) => ({ ...q, o: shuffle(o), a: o[0] });
  if (type === 'gram') return sample(D.grammar.filter(g => 'N' + g.l === lv), n).map(g => { const e = sample(g.e, 1)[0], a = e.j.match(/\*(.+?)\*/)[1]; return fix({ k: 'gram', j: e.j, f: e.f, why: g.x }, [a, ...e.d]); });
  if (type === 'star') return sample(E.star, n).map(q => { const m = q.p.slice(1, 5), o = shuffle(m); return { k: 'star', p: q.p, f: q.f, o, a: m[2] }; });
  if (type === 'cloze' || type.startsWith('read')) return sample(E[type], n).flatMap(t => t.q.map((q, i) => fix({ k: type === 'cloze' ? 'cloze' : 'read', text: t.j, title: t.t, tf: t.f, q: q.q, n: i + 1, f: q.f }, q.o)));
  if (['task', 'point', 'say', 'quick'].includes(type)) return sample(E[type], n).map(q => ({ k: type, au: q.a, n: q.n, d: q.d, f: q.f, o: type === 'say' || type === 'quick' ? ['1', '2', '3'] : q.o, a: type === 'say' || type === 'quick' ? String(q.c + 1) : q.o[q.c], lines: q.o }));
  return sample(E[type], n).map(q => fix({ k: type, q: q.q, f: q.f, x: q.x }, q.o));
}
/** N3 to N1 have vocabulary only, so their test is built from the word list. */
function vocab(lv, n) {
  const pool = D.words.filter(w => 'N' + w.l === lv && !w.en), pick = sample(pool.filter(w => w.jp !== w.kana), n);
  const near = (w, f) => [...new Set(sample(pool, 200).filter(x => f(x) !== f(w)).sort((a, b) => Math.abs(f(a).length - f(w).length) - Math.abs(f(b).length - f(w).length)).map(f))].slice(0, 3);
  return pick.map((w, i) => { const r = i % 2, f = r ? x => x.kana : x => x.fr; return { k: 'voc', q: w.jp, w: w.id, jp: !!r, a: f(w), o: shuffle([f(w), ...near(w, f)]), f: `${w.kana} : ${w.fr}` }; });
}
const KEY = 'jap-exam', saved = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
const store = x => x ? localStorage.setItem(KEY, JSON.stringify(x)) : localStorage.removeItem(KEY);

export function ExamHome() {
  useStore();
  const lv = S.level === 'K' ? 'N5' : S.level, full = FULL[lv], cur = saved();
  const start = kind => {
    const sec = kind === 'full' ? full.sec : kind === 'quick' ? QUICK : [['Vocabulaire et kanji', 10, null]];
    store({ lv, kind, s: 0, left: sec[0][1] * 60, sec: sec.map(([name, min, mix]) => ({ name, min, q: mix ? Object.entries(mix).flatMap(([t, n]) => questions(lv, t, n)) : vocab(lv, 20) })), ans: {}, at: Date.now() });
    go('#/epreuve');
  };
  const hist = exams.filter(e => e.l === lv).slice(-6).reverse();
  return html`<div class=${'page l-' + lv}><${Top} jp="試験" title="Examen" sub=${'Niveau ' + lv} line=${lv} />
    ${cur && html`<div class="resume"><p><b>Épreuve ${cur.lv} en pause.</b> Le chrono s’est arrêté avec elle.</p><button class="cta" onClick=${() => go('#/epreuve')}>Reprendre l’épreuve</button><button class="ghostb" onClick=${() => { store(null); go('#/examen?' + Date.now()); }}>L’abandonner</button></div>`}
    ${full ? html`<section class="paper"><h2>Examen blanc</h2><p>Les trois sections du JLPT dans l’ordre, chronométrées. L’écoute ne passe qu’une fois.</p>
      <table><tbody>${full.sec.map(([n, m, x]) => html`<tr><th>${n}</th><td>${m} min</td><td>${Object.keys(x).length} exercices</td></tr>`)}</tbody></table>
      <button class="cta" onClick=${() => start('full')}>Commencer l’examen blanc</button></section>
    <section class="paper"><h2>Test rapide</h2><p>Une quinzaine de questions mélangées, en dix minutes.</p><button class="ghostb" onClick=${() => start('quick')}>Commencer le test rapide</button></section>`
    : html`<section class="paper"><h2>Test de vocabulaire</h2><p>Vingt mots du ${lv}, lecture et sens, en dix minutes. L’examen blanc complet existe pour le N5 et le N4.</p><button class="cta" onClick=${() => start('voc')}>Commencer le test</button></section>`}
    ${hist.length > 0 && html`<h2>Vos résultats</h2><ul class="hist">${hist.map(e => html`<li key=${e.id}><span>${new Date(e.t).toLocaleDateString('fr', { day: 'numeric', month: 'long' })}</span><b>${e.m === 'full' ? `${e.p} / 180` : `${e.ok} / ${e.n}`}</b><small class=${e.pass ? 'pass' : ''}>${e.m === 'full' ? e.pass ? 'Reçu' : 'Pas encore' : 'Test rapide'}</small></li>`)}</ul>`}
    <p class="muted">Questions originales écrites au format du JLPT. Ce ne sont pas des sujets officiels.</p></div>`;
}

export function Exam() {
  const [x, setX] = useState(saved), [i, setI] = useState(0), [grid, setGrid] = useState(false), [res, setRes] = useState(null), ref = useRef(x); ref.current = x;
  const upd = p => { const v = { ...ref.current, ...p }; ref.current = v; store(v); setX(v); };
  const endSection = () => {
    const v = ref.current; stopAudio(); setGrid(false);
    if (v.s + 1 < v.sec.length) { upd({ s: v.s + 1, left: v.sec[v.s + 1].min * 60 }); setI(0); return; }
    const r = score(v); store(null); log({ k: 'x', l: v.lv, m: v.kind, ok: r.ok, n: r.n, p: r.total, pass: r.pass ? 1 : 0, by: r.by }); setRes({ ...r, x: v });
  };
  useEffect(() => { if (!x || res) return; const h = setInterval(() => { if (document.hidden) return; const l = ref.current.left - 1; if (l <= 0) { toast('Temps écoulé pour cette section.'); endSection(); } else upd({ left: l }); }, 1000); return () => clearInterval(h); }, [!!res]);
  useEffect(() => stopAudio, []);
  if (res) return html`<${Result} r=${res} />`;
  if (!x) { go('#/examen'); return null; }
  const sec = x.sec[x.s], q = sec.q[i], id = `${x.s}.${i}`, un = sec.q.filter((_, j) => x.ans[`${x.s}.${j}`] == null).length;
  return html`<div class=${'page exam l-' + x.lv}><header class="bar"><button class="icon" aria-label="Mettre en pause" onClick=${() => go('#/examen')}><${Icon} n="close" /></button><h1>${sec.name}</h1><time class=${x.left < 120 ? 'late' : ''}>${Math.floor(x.left / 60)}:${String(x.left % 60).padStart(2, '0')}</time></header>
    <div class="stage" key=${id}><p class="qtype"><b lang="ja">${TYPE[q.k][0]}</b> ${TYPE[q.k][1]}</p><${Ask} q=${q} lv=${x.lv} played=${x.ans['p' + id]} onPlayed=${() => upd({ ans: { ...ref.current.ans, ['p' + id]: 1 } })} />
      <div class="marks" role="radiogroup" aria-label="Réponses">${q.o.map((o, j) => html`<button key=${j} role="radio" aria-checked=${x.ans[id] === j} onClick=${() => upd({ ans: { ...ref.current.ans, [id]: j } })}><span class="oval">${j + 1}</span>${q.k !== 'say' && q.k !== 'quick' && html`<${Opt} q=${q} o=${o} lv=${x.lv} />`}</button>`)}</div></div>
    ${grid && html`<div class="sheet-bg" onClick=${() => setGrid(false)}><div class="sheet" onClick=${e => e.stopPropagation()}><h2>Feuille de réponses</h2><div class="omr">${sec.q.map((z, j) => html`<button key=${j} class=${(x.ans[`${x.s}.${j}`] != null ? 'fill' : '') + (j === i ? ' cur' : '')} onClick=${() => { stopAudio(); setI(j); setGrid(false); }}>${j + 1}</button>`)}</div><p class="muted">${un ? `${pl(un, 'question')} sans réponse.` : 'Toutes les questions ont une réponse.'}</p><button class="cta" onClick=${endSection}>${x.s + 1 < x.sec.length ? 'Rendre la section et passer à la suivante' : 'Rendre la copie'}</button></div></div>`}
    <footer class="foot nav"><button class="ghostb" disabled=${!i} onClick=${() => { stopAudio(); setI(i - 1); }}>Précédent</button><button class="omrb" onClick=${() => setGrid(true)}>${i + 1} / ${sec.q.length}</button>${i + 1 < sec.q.length ? html`<button class="cta" onClick=${() => { stopAudio(); setI(i + 1); }}>Suivant</button>` : html`<button class="cta" onClick=${() => setGrid(true)}>Terminer</button>`}</footer></div>`;
}
const Opt = ({ q, o, lv }) => q.k === 'voc' && !q.jp ? html`<span>${o}</span>` : html`<${J} t=${o} mode=${q.k === 'yomi' || q.k === 'kaki' ? 'none' : 'exam'} level=${LV[lv]} />`;
function Ask({ q, lv, played, onPlayed, review }) {
  const L = LV[lv], lis = q.au, [on, setOn] = useState(false);
  const hear = async () => {
    if (on || !hasAudio(q.au)) return hasAudio(q.au) || toast('Voix absente de cet appareil. Téléchargez les voix dans Profil.');
    try { await audioBlob(q.au); } catch { return toast('Voix absente de cet appareil. Téléchargez les voix dans Profil.'); }
    setOn(true); await play(q.au, '', 1); setOn(false); onPlayed?.();
  };
  const star = q.k === 'star' && html`<div class="sentence"><${J} t=${q.p[0]} mode="exam" level=${L} /> ${[0, 1, 2, 3].map(j => html`<span class="gap" key=${j}>${j === 2 ? '★' : ''}</span> `)}<${J} t=${q.p[5]} mode="exam" level=${L} /></div>`;
  return html`${q.text ? html`<div class="reading"><h3><${J} t=${q.title} mode="exam" level=${L} /></h3><${J} t=${q.text} mode="exam" level=${L} /></div>${q.k === 'cloze' ? html`<h2 class="ask">Que mettre dans la case <span class="gapn">${q.n}</span> ?</h2>` : html`<h2 class="ask"><${J} t=${q.q} mode="exam" level=${L} /></h2>`}`
    : q.k === 'voc' ? html`<h2 class="ask">${q.jp ? 'Comment se lit ce mot ?' : 'Que veut dire ce mot ?'}</h2><div class="sentence center xl"><span lang="ja">${q.q}</span></div>`
    : html`<h2 class="ask">${DO[q.k]}</h2>${lis ? html`<div class="hear"><button class="say big" disabled=${!review && (played || on)} aria-label="Lancer l’écoute" onClick=${hear}><${Icon} n="play" s=${30} /></button><p>${on ? 'Écoute en cours' : played && !review ? 'Écoute terminée' : review ? 'Réécouter' : 'Une seule écoute, comme à l’examen'}</p></div>` : star || html`<div class="sentence"><${J} t=${q.q || q.j} blank=${q.j ? true : null} mode="exam" level=${L} /></div>`}`}`;
}
function score(v) {
  let ok = 0, n = 0; const by = {}, bad = [], sec = v.sec.map(() => [0, 0]);
  v.sec.forEach((s, a) => s.q.forEach((q, b) => { const good = q.o[v.ans[`${a}.${b}`]] === q.a; n++; ok += good; sec[a][0] += good; sec[a][1]++; const y = by[q.k] ??= [0, 0]; y[0] += good; y[1]++; if (!good) bad.push([a, b]); }));
  if (v.kind !== 'full') return { ok, n, by, bad };
  const lang = Math.round((sec[0][0] + sec[1][0]) / (sec[0][1] + sec[1][1]) * 120), lis = Math.round(sec[2][0] / sec[2][1] * 60), total = lang + lis, need = FULL[v.lv].pass;
  return { ok, n, by, bad, lang, lis, total, need, pass: total >= need && lang >= 38 && lis >= 19 };
}
function Result({ r }) {
  const x = r.x, weak = Object.entries(r.by).filter(([, [a, b]]) => a / b < .6).sort((a, b) => a[1][0] / a[1][1] - b[1][0] / b[1][1]).slice(0, 3);
  return html`<div class=${'page l-' + x.lv}><${Bar} title="Résultat" onBack=${() => go('#/examen')} />
    ${x.kind === 'full' ? html`<section class="paper score"><h2>${r.pass ? 'Reçu à cet examen blanc' : 'Pas encore reçu'}</h2><p class="total"><b>${r.total}</b> / 180</p>
      <${Meter} n="Langue et lecture" v=${r.lang} max=${120} min=${38} /><${Meter} n="Écoute" v=${r.lis} max=${60} min=${19} /><p class="muted">Il faut ${r.need} points au total, 38 en langue et 19 en écoute. Le vrai JLPT pondère les questions : prenez ce score comme une estimation.</p></section>`
    : html`<section class="paper score"><p class="total"><b>${r.ok}</b> / ${r.n}</p></section>`}
    <h2>Par type d’exercice</h2><ul class="by">${Object.entries(r.by).map(([k, [a, b]]) => html`<li key=${k}><span><b>${TYPE[k][1]}</b> <small lang="ja">${TYPE[k][0]}</small></span><i><u style=${{ width: a / b * 100 + '%' }}></u></i><span>${a} / ${b}</span></li>`)}</ul>
    ${weak.length > 0 && html`<p>À travailler en priorité : ${weak.map(([k]) => TYPE[k][1].toLowerCase()).join(', ')}.</p>`}
    ${r.bad.length > 0 && html`<h2>${pl(r.bad.length, 'réponse')} à revoir</h2>${r.bad.map(([a, b]) => { const q = x.sec[a].q[b], m = x.ans[`${a}.${b}`]; return html`<details class="fix" key=${a + '.' + b}><summary><span>${TYPE[q.k][1]}</span><${J} t=${q.q || q.j?.replace(/\*/g, '') || q.p?.join(' ') || q.title || q.n || q.d?.[0]?.[1] || ''} mode="none" /></summary>
      <${Ask} q=${q} lv=${x.lv} review />${q.d?.length > 0 || q.n && q.au ? html`<div class="script">${q.n && html`<p><${J} t=${q.n} mode="all" /></p>`}${q.d.map(([v, t]) => html`<p><b>${v === 'M' ? 'Homme' : 'Femme'}</b> <${J} t=${t} mode="all" /></p>`)}</div>` : ''}
      <ol class="fixo">${(q.lines || q.o).map((o, j) => html`<li class=${(q.lines && q.k !== 'task' && q.k !== 'point' ? String(j + 1) : o) === q.a ? 'good' : j === m ? 'bad' : ''}><${J} t=${o} mode=${q.k === 'yomi' || q.k === 'kaki' ? 'none' : 'all'} /></li>`)}</ol>
      ${q.k === 'star' && html`<p><${J} t=${q.p.join(' ')} mode="all" /></p>`}<p>${q.f}</p>${q.why && html`<p class="muted">${q.why}</p>`}</details>`; })}`}
    <button class="cta" onClick=${() => go('#/')}>Retour à l’accueil</button></div>`;
}
const Meter = ({ n, v, max, min }) => html`<div class="meter"><span>${n}</span><b>${v} / ${max}</b><i><u style=${{ width: v / max * 100 + '%' }}></u><em style=${{ left: min / max * 100 + '%' }}></em></i></div>`;
