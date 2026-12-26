/** Bridge to the Android shell. Absent in a browser. */
interface Shell {
  stopSpeak(): void;
  /** Colours of the status bar, the navigation bar and the page behind, as #rrggbb. */
  setColors(dark: boolean, sky: string, paper: string, page: string): void;
  /** Opens a YouTube address outside the app. */
  openVideo(url: string): void;
  openVoiceSettings(): void;
  http(id: string, method: string, url: string, headers: string, body: string): void;
  discover(id: string): void;
  speak(id: string, text: string, rate: number): void;
  askMic(id: string): void;
  listen(id: string): void;
}
interface Replies {
  http: { status: number; text: string };
  discover: string;
  speak: boolean;
  askMic: boolean;
  listen: string[];
}
declare global {
  interface Window {
    JapNative?: Shell;
    __jap: (id: string, ok: boolean, payload: string) => void;
  }
}

export const native = window.JapNative ?? null;
const waiting = new Map<string, [(v: never) => void, (e: Error) => void]>();
let n = 0;
window.__jap = (id, ok, payload) => {
  const w = waiting.get(id);
  if (!w) return;
  waiting.delete(id);
  if (ok) w[0](JSON.parse(payload) as never);
  else w[1](new Error(payload));
};
export const nativeCall = <M extends keyof Replies>(method: M, ...args: (string | number)[]) =>
  new Promise<Replies[M]>((ok, no) => {
    const id = 'c' + ++n;
    waiting.set(id, [ok as (v: never) => void, no]);
    (native as unknown as Record<string, (...a: (string | number)[]) => void>)[method](id, ...args);
  });
