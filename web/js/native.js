// Bridge to the Android shell. Absent in a browser.
export const native = window.JapNative || null;
const waiting = new Map(); let n = 0;
window.__jap = (id, ok, payload) => { const w = waiting.get(id); if (!w) return; waiting.delete(id); ok ? w[0](JSON.parse(payload)) : w[1](new Error(payload)); };
export const nativeCall = (method, ...args) => new Promise((ok, no) => { const id = 'c' + ++n; waiting.set(id, [ok, no]); native[method](id, ...args); });
