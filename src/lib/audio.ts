import { D, plain } from './data.ts';
import { S } from './store.ts';
import { toast } from './util.ts';

const el = new Audio();
let token = 0,
  url: string | undefined;
export const hasAudio = (a?: string): a is string => !!a && D.audio.has(a);
export function stopAudio() {
  token++;
  el.pause();
  window.speechSynthesis?.cancel();
}
export const audioBlob = async (a: string) => {
  const r = await fetch(`/audio/${a}.mp3`);
  if (!r.ok) throw new Error('Voix absente');
  return r.blob();
};
const systemVoice = () => window.speechSynthesis?.getVoices().find((x) => x.lang.replace('_', '-').startsWith('ja'));
/** Whether a voice can be started without being asked for: nobody wants an error at each card. */
export const canSay = (a?: string) => hasAudio(a) || !!systemVoice();
/**
 * Plays the recorded voice, or the device's Japanese voice when there is no recording.
 * Resolves with true once heard to the end, with false when something stopped it.
 */
export async function play(a: string | undefined, text: string, rate = S.rate): Promise<boolean> {
  stopAudio();
  const me = token;
  if (hasAudio(a)) {
    try {
      const b = await audioBlob(a);
      if (me !== token) return false;
      if (url) URL.revokeObjectURL(url);
      el.src = url = URL.createObjectURL(b);
      el.playbackRate = rate;
      el.preservesPitch = true;
      await el.play();
      return await new Promise((ok) => {
        el.onended = el.onpause = () => ok(me === token && el.ended);
      });
    } catch (e) {
      if (me !== token || ['NotAllowedError', 'AbortError'].includes((e as Error).name)) return false;
    }
  }
  if (!text) {
    toast('Cette voix n’est pas encore sur l’appareil. Téléchargez les voix dans Profil.');
    return false;
  }
  text = plain(text);
  const v = systemVoice();
  if (!v) {
    toast('Aucune voix japonaise sur cet appareil.');
    return false;
  }
  const u = new SpeechSynthesisUtterance(text);
  u.voice = v;
  u.lang = 'ja-JP';
  u.rate = rate * 0.9;
  return new Promise((ok) => {
    u.onend = u.onerror = () => ok(me === token);
    speechSynthesis.speak(u);
  });
}
window.speechSynthesis?.getVoices();
