import { D, plain } from './data.ts';
import { native, nativeCall } from './native.ts';
import { S } from './store.ts';
import { toast } from './util.ts';

const el = new Audio();
let token = 0,
  url: string | undefined;
export const hasAudio = (a?: string): a is string => !!a && D.audio.has(a);
export function stopAudio() {
  token++;
  el.pause();
  native?.stopSpeak();
  window.speechSynthesis?.cancel();
}
export const audioBlob = async (a: string) => {
  const r = await fetch(`/audio/${a}.mp3`);
  if (!r.ok) throw new Error('Voix absente');
  return r.blob();
};
const systemVoice = () => window.speechSynthesis?.getVoices().find((x) => x.lang.replace('_', '-').startsWith('ja'));
/** Whether a voice can be started without being asked for: nobody wants an error at each card. */
export const canSay = (a?: string) => hasAudio(a) || !!native || !!systemVoice();
/** Plays the recorded voice, or the phone's Japanese voice when there is no recording. Resolves when finished. */
export async function play(a: string | undefined, text: string, rate = S.rate): Promise<void> {
  stopAudio();
  const me = token;
  if (hasAudio(a)) {
    try {
      const b = await audioBlob(a);
      if (me !== token) return;
      if (url) URL.revokeObjectURL(url);
      el.src = url = URL.createObjectURL(b);
      el.playbackRate = rate;
      el.preservesPitch = true;
      await el.play();
      return await new Promise((ok) => {
        el.onended = el.onpause = () => ok();
      });
    } catch (e) {
      if (me !== token || ['NotAllowedError', 'AbortError'].includes((e as Error).name)) return;
    }
  }
  if (!text) return toast('Cette voix n’est pas encore sur l’appareil. Téléchargez les voix dans Profil.');
  text = plain(text);
  if (native) {
    await nativeCall('speak', text, rate).catch((e: Error) => toast(e.message));
    return;
  }
  const v = systemVoice();
  if (!v) return toast('Aucune voix japonaise sur cet appareil.');
  const u = new SpeechSynthesisUtterance(text);
  u.voice = v;
  u.lang = 'ja-JP';
  u.rate = rate * 0.9;
  return new Promise((ok) => {
    u.onend = u.onerror = () => ok();
    speechSynthesis.speak(u);
  });
}
window.speechSynthesis?.getVoices();
