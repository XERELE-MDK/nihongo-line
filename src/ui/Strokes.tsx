import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { Icon } from './Icon.tsx';

type Point = [number, number];

/** Stroke order for one character, then guided tracing. Paths use KanjiVG's 109-unit box. */
export function Strokes({ paths, trace = false }: { paths: string[]; trace?: boolean }) {
  const [n, setN] = useState(trace ? 0 : paths.length),
    [run, setRun] = useState(0),
    [hint, setHint] = useState(false),
    [ink, setInk] = useState(''),
    [err, setErr] = useState(0);
  const svg = useRef<SVGSVGElement>(null),
    pts = useRef<Point[] | null>(null),
    refs = useRef<(SVGPathElement | null)[]>([]);
  useEffect(() => {
    setN(trace ? 0 : paths.length);
    setErr(0);
    setHint(false);
    setInk('');
  }, [paths, trace]);
  const at = (e: PointerEvent): Point => {
    const r = svg.current!.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * 109, ((e.clientY - r.top) / r.height) * 109];
  };
  const down = (e: PointerEvent) => {
    if (!trace || n >= paths.length) return;
    e.preventDefault();
    svg.current!.setPointerCapture(e.pointerId);
    pts.current = [at(e)];
  };
  const move = (e: PointerEvent) => {
    if (!pts.current) return;
    pts.current.push(at(e));
    setInk('M' + pts.current.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L'));
  };
  const up = () => {
    const p = pts.current;
    pts.current = null;
    setInk('');
    if (!p || p.length < 2) return;
    const path = refs.current[n]!,
      L = path.getTotalLength(),
      want = (k: number): Point => {
        const q = path.getPointAtLength(L * k);
        return [q.x, q.y];
      };
    const cum = [0];
    for (let i = 1; i < p.length; i++) cum.push(cum[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    const T = cum.at(-1)!,
      got = (k: number) =>
        p[
          Math.max(
            0,
            cum.findIndex((c) => c >= T * k),
          )
        ];
    const dist = [0, 0.25, 0.5, 0.75, 1].map((k) => {
      const a = want(k),
        b = got(k);
      return Math.hypot(a[0] - b[0], a[1] - b[1]);
    });
    if (Math.max(...dist) < 30 && dist.reduce((a, b) => a + b) / 5 < 19 && T > L * 0.4) {
      setHint(false);
      setN(n + 1);
    } else {
      setErr(err + 1);
      setHint(true);
    }
  };
  return (
    <div className="strokes">
      <svg
        ref={svg}
        viewBox="0 0 109 109"
        className={trace ? 'trace' : ''}
        role="img"
        aria-label={trace ? 'Zone de tracé' : 'Ordre des traits'}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={() => {
          pts.current = null;
          setInk('');
        }}
      >
        <path className="grid" d="M54.500 2v105M2 54.500h105" />
        <rect className="grid" x="2" y="2" width="105" height="105" rx="3" />
        {paths.map((d, i) => (
          <path
            key={'g' + i}
            ref={(e) => {
              refs.current[i] = e;
            }}
            d={d}
            className="ghost"
          />
        ))}
        {paths.slice(0, n).map((d, i) => (
          <path
            key={run + '-' + i}
            d={d}
            pathLength="1"
            className={trace ? 'ink' : 'ink draw'}
            style={{ animationDelay: i * 0.5 + 's' }}
          />
        ))}
        {hint && <path key={'h' + n + err} d={paths[n]} pathLength="1" className="ink draw hint" />}
        {ink && <path d={ink} className="finger" />}
      </svg>
      <div className="row">
        <span className="muted">
          {trace
            ? n < paths.length
              ? `Trait ${n + 1} sur ${paths.length}`
              : err
                ? `Terminé, ${err} reprise${err > 1 ? 's' : ''}`
                : 'Terminé sans faute'
            : `${paths.length} trait${paths.length > 1 ? 's' : ''}`}
        </span>
        <button
          className="link"
          onClick={() => {
            if (trace) {
              setN(0);
              setErr(0);
              setHint(false);
            } else setRun(run + 1);
          }}
        >
          <Icon n="undo" s={18} />
          {trace ? 'Recommencer' : 'Revoir le tracé'}
        </button>
      </div>
    </div>
  );
}

/** Blank square to write a character from memory. Nothing is checked: the card's back shows the model. */
export function Pad() {
  const [lines, setLines] = useState<string[]>([]),
    svg = useRef<SVGSVGElement>(null),
    drawing = useRef(false);
  const at = (e: PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    return `${(((e.clientX - r.left) / r.width) * 109).toFixed(1)} ${(((e.clientY - r.top) / r.height) * 109).toFixed(1)}`;
  };
  const stop = () => {
    drawing.current = false;
  };
  return (
    <div
      className="strokes relative self-stretch [&>svg]:w-[min(100%,180px,22dvh)]"
      onClick={(e) => e.stopPropagation()}
    >
      <svg
        ref={svg}
        viewBox="0 0 109 109"
        className="trace"
        role="img"
        aria-label="Zone pour écrire de mémoire"
        onPointerDown={(e) => {
          e.preventDefault();
          svg.current!.setPointerCapture(e.pointerId);
          drawing.current = true;
          const p = at(e);
          setLines((l) => [...l, `M${p}L${p}`]);
        }}
        onPointerMove={(e) => {
          if (!drawing.current) return;
          const p = at(e);
          setLines((l) => [...l.slice(0, -1), `${l.at(-1)}L${p}`]);
        }}
        onPointerUp={stop}
        onPointerCancel={stop}
      >
        <path className="grid" d="M54.500 2v105M2 54.500h105" />
        <rect className="grid" x="2" y="2" width="105" height="105" rx="3" />
        {lines.map((d, i) => (
          <path key={i} d={d} className="ink" />
        ))}
      </svg>
      {lines.length > 0 && (
        <button
          className="absolute right-0 bottom-0 grid size-12 place-items-center rounded-full bg-soft"
          aria-label="Effacer"
          onClick={() => setLines([])}
        >
          <Icon n="undo" s={20} />
        </button>
      )}
    </div>
  );
}
