import { useEffect, useRef, useState, type ReactNode } from 'react';
import { audioBlob, hasAudio, play, stopAudio } from '../lib/audio.ts';
import { plain } from '../lib/data.ts';
import { native, nativeCall } from '../lib/native.ts';
import { S } from '../lib/store.ts';
import type { Expr, Theme } from '../lib/types.ts';
import { sample, shuffle, toast } from '../lib/util.ts';
import { Use } from '../ui/Flash.tsx';
import { Bubble, Choices, Feedback, Icon, IconButton, J, Voices } from '../ui/parts.tsx';

/** The part of the browser's speech recognition used here; TypeScript does not know it. */
interface Recogniser {
  lang: string;
  maxAlternatives: number;
  onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
  onerror: () => void;
  onnomatch: () => void;
  onend: () => void;
  start(): void;
}
declare global {
  interface Window {
    SpeechRecognition?: new () => Recogniser;
    webkitSpeechRecognition?: new () => Recogniser;
  }
}
interface Loudness {
  e: number[];
  sec: number;
}

export function Phrase({ p, children }: { p: Expr; children?: ReactNode }) {
  useEffect(() => {
    play(p.a, p.j);
    return stopAudio;
  }, []);
  return (
    <>
      <div className="sign l-K phrase">
        <div className="sign-jp long">
          <J t={p.j} mode="all" />
        </div>
        {S.romaji && <div className="sign-ro">{p.ro}</div>}
        <div className="sign-fr">{p.fr}</div>
        {children}
        <Voices a={p.a} t={p.j} />
      </div>
      <Use x={p} />
      <Record p={p} />
    </>
  );
}

const envelope = async (blob: Blob, ctx: AudioContext): Promise<Loudness> => {
  // loudness over time, silence trimmed
  const d = await ctx.decodeAudioData(await blob.arrayBuffer()),
    x = d.getChannelData(0),
    n = 64;
  const peak = x.reduce((a, v) => Math.max(a, Math.abs(v)), 0) || 1;
  let a = 0,
    b = x.length - 1;
  while (a < b && Math.abs(x[a]) < peak * 0.08) a++;
  while (b > a && Math.abs(x[b]) < peak * 0.08) b--;
  const w = Math.max(1, Math.floor((b - a) / n)),
    e = Array.from({ length: n }, (_, i) => {
      let s = 0;
      for (let j = 0; j < w; j++) s += x[a + i * w + j] ** 2;
      return Math.sqrt(s / w);
    });
  const m = Math.max(...e) || 1;
  return { e: e.map((v) => v / m), sec: (b - a) / d.sampleRate };
};
const Wave = ({ w, label }: { w: Loudness; label: string }) => (
  <div className="wave">
    <small>
      {label}
      <span>{w.sec.toFixed(1).replace('.', ',')} s</span>
    </small>
    <svg viewBox="0 0 128 32" preserveAspectRatio="none" aria-hidden="true">
      {w.e.map((v, i) => (
        <rect key={i} x={i * 2} width="1.300" y={16 - Math.max(0.7, v * 15)} height={Math.max(1.4, v * 30)} />
      ))}
    </svg>
  </div>
);
function Record({ p }: { p: Expr }) {
  const [st, setSt] = useState<'' | 'rec' | 'reco'>(''),
    [res, setRes] = useState<{ mine: Loudness; model: Loudness | null } | null>(null),
    [heard, setHeard] = useState<{ text: string; pct: number } | null>(null),
    rec = useRef<MediaRecorder | null>(null),
    url = useRef('');
  useEffect(
    () => () => {
      rec.current?.stream.getTracks().forEach((t) => t.stop());
      URL.revokeObjectURL(url.current);
    },
    [],
  );
  const mic = !!navigator.mediaDevices?.getUserMedia,
    Reco = window.SpeechRecognition || window.webkitSpeechRecognition;
  const start = async () => {
    stopAudio();
    setRes(null);
    setHeard(null);
    try {
      if (native) await nativeCall('askMic');
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true }),
        r = new MediaRecorder(stream),
        chunks: Blob[] = [];
      rec.current = r;
      r.ondataavailable = (e) => chunks.push(e.data);
      r.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        setSt('');
        const blob = new Blob(chunks, { type: r.mimeType }),
          ctx = new AudioContext();
        URL.revokeObjectURL(url.current);
        url.current = URL.createObjectURL(blob);
        try {
          setRes({
            mine: await envelope(blob, ctx),
            model: hasAudio(p.a) ? await envelope(await audioBlob(p.a), ctx) : null,
          });
        } catch {
          toast('Enregistrement trop court. Recommencez.');
        }
        ctx.close();
      };
      r.start();
      setSt('rec');
      setTimeout(() => r.state === 'recording' && r.stop(), 10000);
    } catch {
      setSt('');
      toast('Micro indisponible. Autorisez-le dans les réglages de l’appareil.');
    }
  };
  const recognise = async () => {
    stopAudio();
    setHeard(null);
    setSt('reco');
    try {
      const alts = native
        ? await nativeCall('listen')
        : await new Promise<string[]>((ok, no) => {
            const r = new Reco!();
            r.lang = 'ja-JP';
            r.maxAlternatives = 5;
            r.onresult = (e) => ok(Array.from(e.results[0]).map((a) => a.transcript));
            r.onerror = r.onnomatch = () => no(new Error('Rien n’a été reconnu. Parlez plus près du micro.'));
            r.onend = () => no(new Error('Rien n’a été reconnu. Parlez plus près du micro.'));
            r.start();
          });
      setHeard(best(alts, p.j));
    } catch (e) {
      toast((e as Error).message);
    }
    setSt('');
  };
  const playMine = () => {
    stopAudio();
    const a = new Audio(url.current);
    return new Promise<void>((ok) => {
      a.onended = a.onerror = () => ok();
      a.play().catch(() => ok());
    });
  };
  if (!mic && !native)
    return (
      <p className="note">
        L’enregistrement demande l’application Android ou une connexion sécurisée (voir Profil, « Installer sur un
        téléphone »).
      </p>
    );
  return (
    <section className="record">
      <div className="row two">
        <button
          className={'cta' + (st === 'rec' ? ' live' : '')}
          disabled={st === 'reco'}
          onClick={() => (st === 'rec' ? rec.current?.stop() : start())}
        >
          <Icon n="rec" />
          {st === 'rec' ? 'Arrêter' : 'Enregistrer ma voix'}
        </button>
        {(native || Reco) && (
          <button className="ghostb" disabled={!!st} onClick={recognise}>
            {st === 'reco' ? 'J’écoute…' : 'Vérifier ma phrase'}
          </button>
        )}
      </div>
      {res && (
        <div className="waves">
          {res.model && <Wave w={res.model} label="Modèle" />}
          <Wave w={res.mine} label="Vous" />
          <div className="row two">
            <button className="ghostb" onClick={playMine}>
              Me réécouter
            </button>
            <button
              className="ghostb"
              onClick={async () => {
                await play(p.a, p.j);
                await playMine();
              }}
            >
              Modèle puis moi
            </button>
          </div>
          {res.model && (
            <p className="muted">
              {res.mine.sec > res.model.sec * 1.35
                ? 'Vous êtes plus lent que le modèle. Enchaînez les syllabes sans pause.'
                : res.mine.sec < res.model.sec * 0.7
                  ? 'Vous êtes plus rapide que le modèle. Tenez bien les voyelles longues.'
                  : 'Votre rythme est proche du modèle.'}
            </p>
          )}
        </div>
      )}
      {heard && (
        <div className="heard">
          <b>
            {heard.pct >= 90
              ? 'Compris sans hésitation'
              : heard.pct >= 60
                ? 'Presque : comparez les passages différents'
                : 'Pas encore reconnu'}
          </b>
          <p lang="ja" className="jp">
            {heard.text}
          </p>
          <small>{heard.pct} % de caractères identiques à la phrase attendue</small>
        </div>
      )}
    </section>
  );
}
const norm = (s: string) => plain(s).replace(/[\s。、！？!?.,・「」]/g, '');
function best(alts: string[], target: string) {
  const full = norm(target),
    kana = norm(target.replace(/((?:[一-龯々])+)\[([^\]]+)\]/g, '$2'));
  const sim = (a: string, b: string) => {
    const d = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      let p = d[0];
      d[0] = i;
      for (let j = 1; j <= b.length; j++) {
        const t = d[j];
        d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + +(a[i - 1] !== b[j - 1]));
        p = t;
      }
    }
    return 1 - d[b.length] / Math.max(a.length, b.length, 1);
  };
  return alts
    .map((t) => ({ text: t, pct: Math.round(100 * Math.max(sim(norm(t), full), sim(norm(t), kana))) }))
    .sort((a, b) => b.pct - a.pct)[0];
}
export function Quiz({ t, close }: { t: Theme; close: () => void }) {
  const [qs] = useState(() =>
      shuffle(t.p)
        .slice(0, 8)
        .map((p) => ({
          p,
          o: shuffle([
            p,
            ...sample(
              t.p.filter((x) => x !== p),
              3,
            ),
          ]),
        })),
    ),
    [i, setI] = useState(0),
    [pick, setPick] = useState<number | null>(null),
    [ok, setOk] = useState(0),
    q = qs[i];
  if (!q)
    return (
      <div className="page lesson">
        <div className="stage arrive">
          <Bubble mood={ok === qs.length ? 'happy' : 'calm'}>
            <h2>
              {ok} sur {qs.length}
            </h2>
            <p>{ok === qs.length ? 'Tout est su.' : 'Réécoutez les phrases manquées, puis recommencez.'}</p>
          </Bubble>
        </div>
        <footer className="foot">
          <button className="cta" onClick={close}>
            Revenir aux phrases
          </button>
        </footer>
      </div>
    );
  return (
    <div className="page lesson">
      <header className="bar">
        <IconButton label="Quitter" onClick={close}>
          <Icon n="close" />
        </IconButton>
        <h1>
          {i + 1} / {qs.length}
        </h1>
      </header>
      <div className="stage" key={i}>
        <h2 className="ask">Comment dit-on « {q.p.fr.replace(/[.]$/, '')} » ?</h2>
        <Choices
          opts={q.o}
          answer={q.p}
          picked={pick}
          onPick={(j, good) => {
            setPick(j);
            setOk(ok + +good);
            play(q.p.a, q.p.j);
          }}
          jp
          render={(x) => <J t={x.j} mode="all" />}
        />
      </div>
      {pick != null && (
        <Feedback
          ok={q.o[pick] === q.p}
          onNext={() => {
            setPick(null);
            setI(i + 1);
          }}
        />
      )}
    </div>
  );
}
