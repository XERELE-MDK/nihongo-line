import { CirclePlay } from 'lucide-react';
import type { ReactNode } from 'react';
import { native } from '../lib/native.ts';
import { videosOn, watchUrl, type Video } from '../lib/videos.ts';
import { toast } from '../lib/util.ts';

/** A link that leaves the app. The Android shell hands it to YouTube or to the browser. */
export const Out = ({ href, className, children }: { href: string; className?: string; children: ReactNode }) => (
  <a
    href={href}
    target="_blank"
    rel="noopener noreferrer"
    className={className}
    onClick={(e) => {
      if (!navigator.onLine) {
        e.preventDefault();
        toast('Les vidéos sont sur YouTube : il faut Internet pour les voir.');
      } else if (native) {
        e.preventDefault();
        native.openVideo(href);
      }
    }}
  >
    {children}
  </a>
);
export const VideoRow = ({ v, children }: { v: Video; children?: ReactNode }) => (
  <li className="flex items-center gap-2 pr-2">
    <Out
      href={watchUrl(v)}
      className="flex min-h-[60px] min-w-0 flex-1 items-center gap-3 px-3.5 py-2.5 leading-tight no-underline"
    >
      <CirclePlay size={30} strokeWidth={2} className="flex-none text-cta" aria-hidden />
      <span className="min-w-0">
        <b className="block">{v.t}</b>
        <small className="text-[15px] text-muted">{Math.round(v.s / 60)} min, sur YouTube</small>
      </span>
    </Out>
    {children}
  </li>
);
/** The videos that go with a lesson, if there are any. */
export function Watch({ on }: { on: string }) {
  const list = videosOn(on);
  if (!list.length) return null;
  return (
    <section className="flex flex-col gap-2 text-left">
      <h2>En vidéo, avec Julien Fontanier</h2>
      <ul className="panel divide-y-2 divide-dashed divide-rule">
        {list.map((v) => (
          <VideoRow key={v.id} v={v} />
        ))}
      </ul>
    </section>
  );
}
