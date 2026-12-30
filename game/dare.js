// A dare: one drive, small enough to be a link. Same road (its seed), same start, and the damage to beat. Nothing is
// kept on a server: the link is the whole message. server.js reads the same code to say what's being dared.
//   d0-1z141z-5k3a   from the first place · seed · damage      f-…  no way home      t20261230-5k3a  that day's road
export function pack({ mode, place = 0, seed = 0, pay, day = '' }) {
  const p = Math.max(1, Math.round(pay)).toString(36); if (mode === 'daily') return `t${day.replace(/-/g, '')}-${p}`;
  return `${mode === 'forever' ? 'f' : `d${place}`}-${(seed >>> 0).toString(36)}-${p}`;
}
export function unpack(code) {
  const c = String(code || '').toLowerCase(), t = /^t(\d{4})(\d\d)(\d\d)-([0-9a-z]{1,8})$/.exec(c), m = /^(?:d([0-4])|f)-([0-9a-z]{1,7})-([0-9a-z]{1,8})$/.exec(c);
  if (t) return { mode: 'daily', day: `${t[1]}-${t[2]}-${t[3]}`, place: 0, pay: parseInt(t[4], 36), code: c };
  if (!m || parseInt(m[2], 36) > 0xffffffff) return null;
  return { mode: m[1] === undefined ? 'forever' : 'drive', place: +(m[1] || 0), seed: parseInt(m[2], 36), pay: parseInt(m[3], 36), code: c };
}
export function linkTo(code, here = globalThis.location) { // the same copy of the game when it's on the web, the real one from the app
  const web = here && /^https?:$/.test(here.protocol) && here.pathname.startsWith('/wrong-way/'); return `${web ? here.origin : 'https://paulbordjadze.com'}/wrong-way/dare/${code}`;
}
