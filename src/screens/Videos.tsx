import { D } from '../lib/data.ts';
import { formById, lessonOf } from '../lib/guide.ts';
import { leave, useReturn } from '../lib/scroll.ts';
import { wordDeck } from '../lib/series.ts';
import { CHANNEL, COURSE, TERMS, type Video } from '../lib/videos.ts';
import { Bar, Bubble, Icon, J, Seal } from '../ui/parts.tsx';
import { Out, VideoRow } from '../ui/Watch.tsx';

/** Where the app covers the same point as a video. */
function here({ on: [x] }: Video): string | undefined {
  if (!x) return;
  if (x === 'alike') return '#/confondre/hiragana';
  if (D.rules.some((r) => r.id === x)) return '#/regle/' + x;
  if (wordDeck(x)) return '#/mots/' + x;
  if (x === 'groupes') return '#/verbes/' + x;
  return formById(x as never) ? '#/forme/' + x : lessonOf(x);
}
export function Videos() {
  useReturn('videos');
  return (
    <div className="page">
      <Bar title="Cours en vidéo" />
      <Bubble>
        <p>
          Julien Fontanier enseigne le japonais en français, gratuitement, sur sa chaîne « Cours de japonais ! ». Ses
          vidéos s’ouvrent dans YouTube et demandent Internet.
        </p>
      </Bubble>
      {COURSE.map((c) => (
        <section key={c.t} className="flex flex-col gap-2.5">
          <div className="flex items-center gap-3 pt-2">
            <Seal c={c.seal} />
            <div>
              <h2 className="m-0!">{c.t}</h2>
              <p className="text-base leading-tight text-muted">{c.x}</p>
            </div>
          </div>
          {c.seal === '動' && (
            <dl className="panel flex flex-col gap-2 px-4 py-3 leading-snug">
              <dt className="font-hd text-lg leading-tight font-bold">Ses mots et ceux de l’application</dt>
              {TERMS.map(([name, base, text]) => (
                <dd key={name}>
                  <b>{name}</b>, <J t={base} mode="all" /> : <J t={text} mode="all" mix />
                </dd>
              ))}
            </dl>
          )}
          <ul className="panel divide-y-2 divide-dashed divide-rule">
            {c.v.map((v) => {
              const to = here(v);
              return (
                <VideoRow key={v.id} v={v}>
                  {to && (
                    <button
                      className="flex min-h-11 flex-none items-center gap-0.5 rounded-xl bg-soft py-1 pr-1.5 pl-3 text-base font-bold"
                      aria-label={'Leçon de l’application : ' + v.t}
                      onClick={() => leave('videos', to)}
                    >
                      Leçon
                      <Icon n="next" s={18} />
                    </button>
                  )}
                </VideoRow>
              );
            })}
          </ul>
        </section>
      ))}
      <Out href={CHANNEL} className="ghostb text-center">
        Voir sa chaîne YouTube
      </Out>
    </div>
  );
}
