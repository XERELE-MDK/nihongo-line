import { useEffect, useState, type FormEvent } from 'react';
import qrcode from 'qrcode-generator';
import { D, LINES, parts } from '../lib/data.ts';
import { native, nativeCall } from '../lib/native.ts';
import {
  cards,
  days,
  done,
  pending,
  Refused,
  cutOff,
  request,
  S,
  set,
  signIn,
  signOut,
  streak,
  sync,
  useStore,
  type Settings,
} from '../lib/store.ts';
import { applyTheme } from '../lib/theme.ts';
import { go, pl, toast } from '../lib/util.ts';
import { Badge, Bar, Icon, Kippu } from '../ui/parts.tsx';
import { Palettes } from '../ui/Palettes.tsx';

const local = !native && ['localhost', '127.0.0.1'].includes(location.hostname);
const ago = (t: number) => {
  const m = Math.round((Date.now() - t) / 6e4);
  return m < 1
    ? 'à l’instant'
    : m < 60
      ? `il y a ${m} min`
      : m < 1440
        ? `il y a ${Math.round(m / 60)} h`
        : `le ${new Date(t).toLocaleDateString('fr')}`;
};
/** One setting with a few possible values. */
function Seg<K extends keyof Settings>({ k, o }: { k: K; o: [Settings[K], string][] }) {
  return (
    <div className="seg" role="radiogroup">
      {o.map(([v, l]) => (
        <button
          key={l}
          role="radio"
          aria-checked={S[k] === v}
          onClick={() => {
            set({ [k]: v });
            applyTheme();
          }}
        >
          {l}
        </button>
      ))}
    </div>
  );
}
export function Profile() {
  useStore();
  const [busy, setBusy] = useState(false),
    p = pending();
  const doSync = async () => {
    setBusy(true);
    try {
      await sync();
      toast('Progression synchronisée.');
    } catch (e) {
      toast(
        e instanceof Refused
          ? e.message
          : 'PC injoignable. Votre progression reste sur l’appareil et partira plus tard.',
      );
    }
    setBusy(false);
  };
  return (
    <div className="page">
      <Bar title="Profil" />
      <section className="paper">
        {S.token ? (
          <>
            <div className="row">
              <div>
                <h2>{S.user}</h2>
                <p>
                  {p
                    ? `${pl(p, 'activité')} à envoyer au PC.`
                    : S.lastSync
                      ? `Synchronisé ${ago(S.lastSync)}.`
                      : 'Jamais synchronisé.'}
                </p>
              </div>
              <Kippu mood="happy" s={76} />
            </div>
            <div className="row two">
              <button className="cta" disabled={busy} onClick={doSync}>
                <Icon n="sync" s={20} />
                {busy ? 'Envoi…' : 'Synchroniser'}
              </button>
              <button
                className="ghostb"
                onClick={async () => {
                  try {
                    await signOut();
                  } catch {
                    toast(
                      'Rapprochez-vous du PC avant de changer de profil : une partie de la progression n’est pas envoyée.',
                    );
                  }
                }}
              >
                Changer de profil
              </button>
            </div>
          </>
        ) : (
          <>
            <h2>{cutOff() ? 'Reconnectez cet appareil' : 'Relier cet appareil'}</h2>
            <p>
              {cutOff()
                ? `Le PC ne reconnaît plus cet appareil. Votre progression est toujours ici. Reconnectez-vous au profil ${S.user}, ou créez-le de nouveau s’il n’existe plus : elle sera renvoyée au PC.`
                : 'Un profil garde la même progression sur le PC et sur vos téléphones. Sans profil, tout reste sur cet appareil.'}
            </p>
            <button className="cta" onClick={() => go('#/connexion')}>
              {cutOff() ? 'Se reconnecter' : 'Relier à un profil'}
            </button>
          </>
        )}
      </section>
      <h2>Progression</h2>
      <div className="stats">
        <div>
          <b>{streak()}</b>
          <small>{streak() > 1 ? 'jours d’affilée' : 'jour d’affilée'}</small>
        </div>
        <div>
          <b>{cards.size}</b>
          <small>{cards.size > 1 ? 'cartes apprises' : 'carte apprise'}</small>
        </div>
        <div>
          <b>{days.size}</b>
          <small>{days.size > 1 ? 'jours étudiés' : 'jour étudié'}</small>
        </div>
      </div>
      <ul className="by">
        {LINES.map((l) => {
          const L = D.lines[l],
            n = L.reduce((a, s) => a + parts(s).length, 0),
            k = L.reduce((a, s) => a + parts(s).filter((q) => done.has(`${s.id}/${q}`)).length, 0);
          return (
            <li key={l} className={'l-' + l}>
              <span>
                <Badge line={l} sm />
              </span>
              <i>
                <u className="lc" style={{ width: (k / n) * 100 + '%' }} />
              </i>
              <span>{Math.round((k / n) * 100)} %</span>
            </li>
          );
        })}
      </ul>
      <h2>Réglages</h2>
      <div className="sets paper">
        <label>
          <span>Date de votre examen</span>
          <input type="date" value={S.examDate} onChange={(e) => set({ examDate: e.target.value })} />
        </label>
        <div>
          <span>Furigana, la lecture au-dessus des kanji</span>
          <Seg
            k="furi"
            o={[
              ['all', 'Toujours'],
              ['smart', 'Selon le niveau'],
              ['tap', 'Au toucher'],
              ['none', 'Jamais'],
            ]}
          />
        </div>
        <div>
          <span>Romaji</span>
          <Seg
            k="romaji"
            o={[
              [true, 'Afficher'],
              [false, 'Masquer'],
            ]}
          />
        </div>
        <div>
          <span>Cartes de révision</span>
          <Seg
            k="cards"
            o={[
              ['read', 'Lire'],
              ['mix', 'Mélange'],
              ['listen', 'Écouter'],
            ]}
          />
        </div>
        <div>
          <span>Exercices de lecture</span>
          <Seg
            k="typing"
            o={[
              [true, 'Écrire en romaji'],
              [false, 'Choisir'],
            ]}
          />
        </div>
        <div>
          <span>Vitesse de la voix</span>
          <Seg
            k="rate"
            o={[
              [0.8, 'Lente'],
              [1, 'Normale'],
              [1.2, 'Rapide'],
            ]}
          />
        </div>
        <div>
          <span>Clair ou sombre</span>
          <Seg
            k="theme"
            o={[
              ['auto', 'Auto'],
              ['light', 'Claire'],
              ['dark', 'Sombre'],
            ]}
          />
        </div>
        <div>
          <span>Thème de couleur</span>
          <Palettes />
        </div>
      </div>
      {!native && (
        <>
          <Offline />
          <h2>Installer sur un téléphone</h2>
          <Connect />
        </>
      )}
      {native && (
        <>
          <h2>Sur ce téléphone</h2>
          <p>
            Leçons, examens et voix N5 à N3 sont dans l’application. Les mots N2 et N1 utilisent la voix japonaise
            d’Android.
          </p>
          <button className="ghostb" onClick={() => native?.openVoiceSettings()}>
            Régler la voix d’Android
          </button>
        </>
      )}
      <h2>Sources</h2>
      <p className="muted">
        Dictionnaires JMdict et KANJIDIC2 (EDRDG, CC BY-SA 4.0), tracés KanjiVG (CC BY-SA 3.0), listes de mots
        open-anki-jlpt-decks (MIT), polices Nunito, Baloo 2 et Zen Kaku Gothic New (OFL). Le JLPT ne publie pas de liste
        officielle : les niveaux sont indicatifs.
      </p>
    </div>
  );
}
function Offline() {
  const [n, setN] = useState<number | null>(null),
    [run, setRun] = useState(false),
    can = 'serviceWorker' in navigator && window.isSecureContext,
    all = [...D.audio].map((a) => `audio/${a}.mp3`);
  const count = async () => setN((await (await caches.open('jap-voix')).keys()).length);
  useEffect(() => {
    if (can) count();
  }, []);
  if (!can)
    return (
      <>
        <h2>Hors ligne</h2>
        <p>
          Cette page est ouverte sans connexion sécurisée, le navigateur interdit donc le mode hors ligne. Installez
          l’application Android ou suivez l’étape iPhone.
        </p>
      </>
    );
  const dl = async () => {
    setRun(true);
    const c = await caches.open('jap-voix'),
      have = new Set((await c.keys()).map((r) => r.url)),
      todo = all.filter((u) => !have.has(new URL(u, location.href).href));
    let bad = 0;
    const work = async () => {
      for (let u: string | undefined; (u = todo.pop());) {
        try {
          const r = await fetch(u);
          if (r.ok) await c.put(u, r);
          else bad++;
        } catch {
          bad++;
        }
        if (todo.length % 25 === 0) count();
      }
    };
    await Promise.all(Array.from({ length: 6 }, work));
    await count();
    setRun(false);
    toast(bad ? `${bad} voix non téléchargées. Relancez près du PC.` : 'Toutes les voix sont sur l’appareil.');
  };
  return (
    <>
      <h2>Hors ligne</h2>
      <p>
        Les leçons sont déjà sur cet appareil.{' '}
        {(n ?? 0) >= all.length ? 'Les voix aussi.' : `Voix : ${n ?? 0} sur ${all.length}.`}
      </p>
      {n != null && n < all.length && (
        <button className="ghostb" disabled={run} onClick={dl}>
          {run ? 'Téléchargement…' : 'Télécharger les voix'}
        </button>
      )}
    </>
  );
}
function Connect() {
  const [i, setI] = useState<{ addresses: string[]; port: number } | null>(null),
    [bad, setBad] = useState(false);
  useEffect(() => {
    request<{ addresses: string[]; port: number }>('/api/info')
      .then(setI)
      .catch(() => setBad(true));
  }, []);
  if (bad) return <p>Le serveur ne répond pas. Relancez-le sur le PC avec npm start.</p>;
  if (!i) return <p className="muted">Recherche de l’adresse du PC…</p>;
  if (!i.addresses.length)
    return <p>Ce PC n’est relié à aucun réseau. Connectez-le au Wi-Fi, ou au partage de connexion du téléphone.</p>;
  const url = `http://${local ? i.addresses[0] : location.hostname}:${i.port}/install`,
    q = qrcode(0, 'M');
  q.addData(url);
  q.make();
  return (
    <div className="connect">
      <div className="qr" dangerouslySetInnerHTML={{ __html: q.createSvgTag({ scalable: true, margin: 2 }) }} />
      <div>
        <p>Scannez ce code avec l’appareil photo du téléphone, sur le même Wi-Fi que le PC.</p>
        <p className="url">{url}</p>
        {i.addresses.length > 1 && <p className="muted">Autres adresses : {i.addresses.slice(1).join(', ')}</p>}
      </div>
    </div>
  );
}
export function SignIn() {
  const [mode, setMode] = useState<'register' | 'login'>('register'),
    [name, setName] = useState(''),
    [pin, setPin] = useState(''),
    [srv, setSrv] = useState(S.server),
    [err, setErr] = useState(''),
    [busy, setBusy] = useState(''),
    [found, setFound] = useState(!native || !!S.server);
  const search = async () => {
    setBusy('find');
    setErr('');
    try {
      const u = await nativeCall('discover');
      setSrv(u);
      setFound(true);
    } catch {
      setErr(
        'PC introuvable. Vérifiez que le serveur est lancé et que le téléphone est sur le même Wi-Fi, ou saisissez l’adresse affichée sur le PC.',
      );
    }
    setBusy('');
  };
  useEffect(() => {
    if (native && !S.server) search();
  }, []);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy('go');
    setErr('');
    let u = srv.trim().replace(/\/+$/, '');
    if (native) {
      if (!/^https?:\/\//.test(u)) u = 'http://' + u;
      if (!/:\d+$/.test(u)) u += ':5858';
    }
    try {
      await signIn(mode, name, pin, native ? u : undefined);
      toast('Appareil relié.');
      set({ welcomed: true });
      location.replace('#/profil');
    } catch (x) {
      setErr((x as Error).message);
    }
    setBusy('');
  };
  return (
    <div className="page">
      <Bar title="Relier à un profil" />
      <div className="seg wide" role="radiogroup">
        <button role="radio" aria-checked={mode === 'register'} onClick={() => setMode('register')}>
          Nouveau profil
        </button>
        <button role="radio" aria-checked={mode === 'login'} onClick={() => setMode('login')}>
          J’ai déjà un profil
        </button>
      </div>
      <form onSubmit={submit} className="sets">
        {native && (
          <>
            <label>
              <span>Adresse du PC</span>
              <input
                value={srv}
                placeholder="192.168.1.20:5858"
                inputMode="url"
                autoCapitalize="off"
                required
                onChange={(e) => setSrv(e.target.value)}
              />
            </label>
            <button type="button" className="ghostb" disabled={!!busy} onClick={search}>
              {busy === 'find'
                ? 'Recherche du PC…'
                : found && srv
                  ? 'PC trouvé. Chercher à nouveau'
                  : 'Chercher le PC sur le réseau'}
            </button>
          </>
        )}
        <label>
          <span>Nom</span>
          <input
            value={name}
            minLength={2}
            maxLength={24}
            required
            autoComplete="username"
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label>
          <span>Code (4 à 8 chiffres)</span>
          <input
            type="password"
            value={pin}
            inputMode="numeric"
            pattern="[0-9]{4,8}"
            required
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            onChange={(e) => setPin(e.target.value)}
          />
        </label>
        {err && (
          <p className="err" role="alert">
            {err}
          </p>
        )}
        <button className="cta" disabled={!!busy}>
          {busy === 'go' ? 'Connexion…' : mode === 'login' ? 'Se connecter' : 'Créer le profil'}
        </button>
      </form>
    </div>
  );
}
