// What the phone itself can do. In the app, app/native.js puts `wwNative` on the page before the game starts; on the
// web it isn't there and the browser does what it can. The rest of the game never asks which it is.
export const native = globalThis.wwNative || null;
// how hard each thing lands: milliseconds for the web, a named knock for an app
const FELT = { shave: [6, 'light'], flinch: [12, 'light'], wreck: [18, 'medium'], glance: [25, 'medium'], ram: [20, 'medium'], kick: [25, 'medium'], bounce: [70, 'heavy'], boom: [60, 'heavy'], burn: [40, 'heavy'], strike: [[40, 30, 90], 'heavy'], vip: [60, 'heavy'], beat: [[20, 40, 20], 'success'], die: [160, 'error'], tap: [0, 'light'] };
let last = 0;
export function buzz(what, now = performance.now()) {
  const f = FELT[what]; if (!f || (now - last < 45 && f[1] !== 'error')) return; last = now; // a pileup is one long rattle, not forty orders
  try { native ? native.buzz(f[1]) : f[0] && navigator.vibrate?.(f[0]); } catch {}
}
// One reminder a day at six in the evening, for a week; today's only if today's road is still to be driven.
const NUDGES = ['Traffic is flowing smoothly. Somebody should look into that.', 'Courteous reports zero incidents today.', "Today's road is open. It would like to stay that way.", 'Your three warrants have been renewed.', 'Everyone got home on time yesterday. Everyone.', 'A car just let another car merge. Unprompted.', 'The cars have been asking about you.'];
export function remind(on, { droveToday = false, days = 0, now = new Date() } = {}) {
  if (!native?.notes) return; const list = [];
  for (let i = 0; on && list.length < 7 && i < 9; i++) { const at = new Date(now); at.setDate(at.getDate() + i); at.setHours(18, 0, 0, 0); if (at <= now || (i === 0 && droveToday)) continue; list.push({ at, text: i <= 1 && days >= 2 ? `${days} days at large. Today's road keeps it going.` : NUDGES[(at.getDate() + at.getMonth() * 3) % NUDGES.length] }); }
  native.notes.lay(list).catch(() => {});
}
export async function share(text, url) { // true when it was only copied
  if (native) { await native.share({ title: 'Wrong Way', text, url }); return false; }
  if (navigator.share) { await navigator.share({ title: 'Wrong Way', text, url }); return false; }
  await navigator.clipboard.writeText(`${text} ${url}`); return true;
}
