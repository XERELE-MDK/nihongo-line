import { html, useState, useEffect, useRef, Icon } from './lib.js';

/** Stroke order for one character, then guided tracing. Paths use KanjiVG's 109-unit box. */
export function Strokes({ paths, trace = false, onDone }) {
  const [n, setN] = useState(trace ? 0 : paths.length), [run, setRun] = useState(0), [hint, setHint] = useState(false), [ink, setInk] = useState(''), [err, setErr] = useState(0);
  const svg = useRef(), pts = useRef(null), refs = useRef([]);
  useEffect(() => { setN(trace ? 0 : paths.length); setErr(0); setHint(false); setInk(''); }, [paths, trace]);
  const at = e => { const r = svg.current.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 109, (e.clientY - r.top) / r.height * 109]; };
  const down = e => { if (!trace || n >= paths.length) return; e.preventDefault(); svg.current.setPointerCapture(e.pointerId); pts.current = [at(e)]; };
  const move = e => { if (!pts.current) return; pts.current.push(at(e)); setInk('M' + pts.current.map(p => p.map(v => v.toFixed(1)).join(' ')).join('L')); };
  const up = () => {
    const p = pts.current; pts.current = null; setInk(''); if (!p || p.length < 2) return;
    const path = refs.current[n], L = path.getTotalLength(), want = k => { const q = path.getPointAtLength(L * k); return [q.x, q.y]; };
    const cum = [0]; for (let i = 1; i < p.length; i++) cum.push(cum[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    const T = cum.at(-1), got = k => p[Math.max(0, cum.findIndex(c => c >= T * k))];
    const dist = [0, .25, .5, .75, 1].map(k => { const a = want(k), b = got(k); return Math.hypot(a[0] - b[0], a[1] - b[1]); });
    if (Math.max(...dist) < 30 && dist.reduce((a, b) => a + b) / 5 < 19 && T > L * .4) { setHint(false); setN(n + 1); if (n + 1 === paths.length) onDone?.(err); }
    else { setErr(err + 1); setHint(true); }
  };
  return html`<div class="strokes">
    <svg ref=${svg} viewBox="0 0 109 109" class=${trace ? 'trace' : ''} role="img" aria-label=${trace ? 'Zone de tracé' : 'Ordre des traits'} onPointerDown=${down} onPointerMove=${move} onPointerUp=${up} onPointerCancel=${() => { pts.current = null; setInk(''); }}>
      <path class="grid" d="M54.500 2v105M2 54.500h105" /><rect class="grid" x="2" y="2" width="105" height="105" rx="3" />
      ${paths.map((d, i) => html`<path key=${'g' + i} ref=${e => { refs.current[i] = e; }} d=${d} class="ghost" />`)}
      ${paths.slice(0, n).map((d, i) => html`<path key=${run + '-' + i} d=${d} pathLength="1" class=${trace ? 'ink' : 'ink draw'} style=${{ animationDelay: i * .5 + 's' }} />`)}
      ${hint && html`<path key=${'h' + n + err} d=${paths[n]} pathLength="1" class="ink draw hint" />`}
      ${ink && html`<path d=${ink} class="finger" />`}
    </svg>
    <div class="row"><span class="muted">${trace ? n < paths.length ? `Trait ${n + 1} sur ${paths.length}` : err ? `Terminé, ${err} reprise${err > 1 ? 's' : ''}` : 'Terminé sans faute' : `${paths.length} trait${paths.length > 1 ? 's' : ''}`}</span>
      <button class="link" onClick=${() => { if (trace) { setN(0); setErr(0); setHint(false); } else setRun(run + 1); }}><${Icon} n="undo" s=${18} />${trace ? 'Recommencer' : 'Revoir le tracé'}</button></div>
  </div>`;
}
