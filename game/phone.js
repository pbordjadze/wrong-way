// What the phone itself can do. In the app, app/native.js puts `wwNative` on the page before the game starts; on the
// web it isn't there and the browser does what it can. The rest of the game never asks which it is.
export const native = globalThis.wwNative || null;
// how hard each thing lands: milliseconds for the web, a named knock for an app
const FELT = { shave: [6, 'light'], flinch: [12, 'light'], wreck: [18, 'medium'], glance: [25, 'medium'], ram: [20, 'medium'], bounce: [70, 'heavy'], boom: [60, 'heavy'], burn: [40, 'heavy'], strike: [[40, 30, 90], 'heavy'], vip: [60, 'heavy'], beat: [[20, 40, 20], 'success'], die: [160, 'error'], tap: [0, 'light'] };
let last = 0;
export function buzz(what, now = performance.now()) {
  const f = FELT[what]; if (!f || (now - last < 45 && f[1] !== 'error')) return; last = now; // a pileup is one long rattle, not forty orders
  try { native ? native.buzz(f[1]) : f[0] && navigator.vibrate?.(f[0]); } catch {}
}
export async function share(text) { // true when it was only copied
  if (native) { await native.share({ title: 'Wrong Way', text }); return false; }
  if (navigator.share) { await navigator.share({ title: 'Wrong Way', text }); return false; }
  await navigator.clipboard.writeText(text); return true;
}
