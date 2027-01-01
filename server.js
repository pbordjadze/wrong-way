// Wrong Way at /wrong-way/. worker.js hands it every request under that path. The game is open to anyone.
// What still takes the password is what isn't the game: the
// lab page, reading the run log, and the idea/ previews. It is the Worker secret WW_PASSWORD (never in the repo). Signing
// in sets a cookie that is an HMAC of a fixed string under it, so changing the password signs everyone out.
//
// Also here: the duel rooms (one Durable Object per room, a WebSocket relay; each phone sends only its own car) and the
// run log (anonymous: a summary of the run and nothing about who played, kept in Workers KV as `run:<time>`).
//
// The lab (README, *The lab*): every idea/ branch gets its own preview, a copy of the game at its own address,
// behind the same password, labelled with its branch, with its own race rooms and its own run log. Previews of
// other branches serve no game. /wrong-way/lab on the real site draws lab/tree.js with each idea's live previews.
import INDEX from './index.html';
import LOGIN from './login.html';
import TUNE from './game/tune.js' with { type: 'text' };
import SIM from './game/sim.js' with { type: 'text' };
import CARS from './game/cars.js' with { type: 'text' };
import LETTERS from './game/letters.js' with { type: 'text' };
import LOOK from './game/look.js' with { type: 'text' };
import SOUND from './game/sound.js' with { type: 'text' };
import SAVE from './game/save.js' with { type: 'text' };
import CHARGES from './game/charges.js' with { type: 'text' };
import DRIVER from './game/driver.js' with { type: 'text' };
import COURTEOUS from './game/courteous.js' with { type: 'text' };
import LOOKS from './game/looks.js' with { type: 'text' };
import SHOP from './game/shop.js' with { type: 'text' };
import REWARDS from './game/rewards.js' with { type: 'text' };
import EXTRAS from './game/extras.js' with { type: 'text' };
import MENUS from './game/menus.js' with { type: 'text' };
import SCENES from './game/scenes.js' with { type: 'text' };
import SHAPES from './game/shapes.js' with { type: 'text' };
import LOOKKIT from './game/look-kit.js' with { type: 'text' };
import LOOKPAPER from './game/look-paper.js' with { type: 'text' };
import LOOKBEAM from './game/look-beam.js' with { type: 'text' };
import LOOKGLASS from './game/look-glass.js' with { type: 'text' };
import LOOKWASH from './game/look-wash.js' with { type: 'text' };
import LOOKPLOT from './game/look-plot.js' with { type: 'text' };
import LOOKOIL from './game/look-oil.js' with { type: 'text' };
import LOOKPIXEL from './game/look-pixel.js' with { type: 'text' };
import LOOKTOUR from './game/look-tour.js' with { type: 'text' };
import LOOKLIQUID from './game/look-liquid.js' with { type: 'text' };
import PHONE from './game/phone.js' with { type: 'text' };
import NET from './game/net.js' with { type: 'text' };
import DARE from './game/dare.js' with { type: 'text' };
import SMOOTH from './game/smooth.js' with { type: 'text' };
import WEB from './game/web.js' with { type: 'text' };
import MAIN from './game/main.js' with { type: 'text' };
import FONTS from './game/fonts.css' with { type: 'text' };
import MANIFEST from './manifest.webmanifest' with { type: 'text' };
import ICON180 from './icons/icon-180.png' with { type: 'bytes' };
import ICON192 from './icons/icon-192.png' with { type: 'bytes' };
import ICON512 from './icons/icon-512.png' with { type: 'bytes' };
import { TREE } from './lab/tree.js';

const BASE = '/wrong-way/';
const FILES = {
  // one line each, so two branches can add a file without a clash
  'game/tune.js': TUNE,
  'game/sim.js': SIM,
  'game/cars.js': CARS,
  'game/letters.js': LETTERS,
  'game/look.js': LOOK,
  'game/sound.js': SOUND,
  'game/save.js': SAVE,
  'game/charges.js': CHARGES,
  'game/driver.js': DRIVER,
  'game/courteous.js': COURTEOUS,
  'game/looks.js': LOOKS,
  'game/net.js': NET,
  'game/phone.js': PHONE,
  'game/shop.js': SHOP,
  'game/rewards.js': REWARDS,
  'game/extras.js': EXTRAS,
  'game/menus.js': MENUS,
  'game/scenes.js': SCENES,
  'game/dare.js': DARE,
  'game/smooth.js': SMOOTH,
  'game/web.js': WEB,
  'game/main.js': MAIN,
  'game/shapes.js': SHAPES,
  'game/look-kit.js': LOOKKIT,
  'game/look-paper.js': LOOKPAPER,
  'game/look-beam.js': LOOKBEAM,
  'game/look-glass.js': LOOKGLASS,
  'game/look-wash.js': LOOKWASH,
  'game/look-plot.js': LOOKPLOT,
  'game/look-oil.js': LOOKOIL,
  'game/look-pixel.js': LOOKPIXEL,
  'game/look-tour.js': LOOKTOUR,
  'game/look-liquid.js': LOOKLIQUID,
  'game/fonts.css': FONTS,
};
const PRIVATE = { 'cache-control': 'private, no-cache', 'x-robots-tag': 'noindex, nofollow' };
const HTML = { 'content-type': 'text/html; charset=utf-8', ...PRIVATE };
// For Add to Home Screen. Open on previews too: a home-screen app fetches them without its cookie.
const OPEN = {
  'manifest.webmanifest': [MANIFEST, 'application/manifest+json'],
  'icons/icon-180.png': [ICON180, 'image/png'], 'icons/icon-192.png': [ICON192, 'image/png'], 'icons/icon-512.png': [ICON512, 'image/png'],
};
// The build's version: a short hash of every file the game is made of. The page carries it; between runs the game
// asks /wrong-way/version and reloads itself when it changed, so a deploy reaches phones without any fuss.
let built = null;
async function version() {
  if (!built) {
    const all = [INDEX, ...Object.values(FILES)].join('\0');
    const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(all)));
    built = [...d.slice(0, 4)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  return built;
}
// Which copy of the game this is: '' on paulbordjadze.com, the branch's slug on an idea/ branch's preview
// (idea/ghost-run is served at idea-ghost-run-wrong-way.<account>.workers.dev), null on any other preview,
// which serves no game. WW_TEST_HOST stands in for the address in local tests.
const ACCOUNT = '9345a762807b6a886381e46d5788eada', WORKER = 'wrong-way';
const PREVIEW_HOST = '-wrong-way.paul-bordjadze.workers.dev';
function labOf(url, env) {
  const host = env.WW_TEST_HOST || url.hostname;
  if (!host.endsWith('.workers.dev')) return '';
  const slug = host.endsWith(PREVIEW_HOST) ? host.slice(0, -PREVIEW_HOST.length) : '';
  return /^idea-[a-z0-9-]+$/.test(slug) ? slug : null;
}
// Where the app can be had, once it can: fill these in on the day and the dare page grows its store buttons.
const STORES = { ios: '', android: '' };
const darePage = (code, damage, origin) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>${damage} of damage. Do worse.</title>
<meta property="og:title" content="${damage} of damage. Do worse."><meta property="og:description" content="Same road, same cars. You're going the wrong way."><meta property="og:image" content="${origin}${BASE}icons/icon-512.png"><meta name="twitter:card" content="summary">
<style>body{margin:0;min-height:100dvh;display:grid;place-content:center;gap:14px;padding:24px;box-sizing:border-box;background:#07080c;color:#f2efe6;font:17px/1.45 system-ui,sans-serif;text-align:center}img{width:96px;border-radius:22px;margin:0 auto}h1{font-size:clamp(40px,13vw,64px);line-height:1;margin:14px 0 0;font-weight:900;letter-spacing:-.02em}p{margin:0 0 14px;color:#b9b5aa}a{display:grid;place-items:center;min-height:54px;min-width:260px;border-radius:12px;background:#e8242f;color:#fff;text-decoration:none;font-weight:800}a+a{background:#1b1d25}</style></head>
<body><img src="${BASE}icons/icon-192.png" alt=""><h1>${damage}</h1><p>of damage on one road.<br>Same road, same cars. Do worse.</p>
<a id="web" href="${BASE}">Drive it here</a><a href="wrongway://dare/${code}">Open the app</a>${STORES.ios ? `<a href="${STORES.ios}">Get it for iPhone</a>` : ''}${STORES.android ? `<a href="${STORES.android}">Get it for Android</a>` : ''}
<script>document.getElementById('web').onclick=()=>{try{localStorage.setItem('wrongway.dare',JSON.stringify({code:'${code}',at:Date.now()}))}catch{}}</script></body></html>`;
const COOKIE = 'ww';
const LONG = 400 * 24 * 3600; // browsers cap cookies at 400 days; a home-screen app keeps its own, so it signs in once

export async function wrongWay(request, env, url, { notFound }) {
  if (url.pathname === '/wrong-way') return Response.redirect(new URL(BASE, url), 301);
  const lab = labOf(url, env);
  if (lab === null || (lab && !env.WW_PASSWORD)) return notFound(env, url);
  const rest = url.pathname.slice(BASE.length), method = request.method;
  if (rest === 'version' && method === 'GET') {
    return new Response(await version(), { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
  }
  if (rest === 'support' && method === 'GET') { // the App Store listing's support address
    return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Wrong Way: help</title><style>body{max-width:640px;margin:0 auto;padding:32px 20px;background:#07080c;color:#f2efe6;font:17px/1.5 system-ui,sans-serif}a{color:#7fb0ff}h2{font-size:19px;margin:28px 0 4px}p{margin:0 0 12px}</style><h1>Wrong Way: help</h1><p>Write to <a href="mailto:support@paulbordjadze.com?subject=Wrong%20Way">support@paulbordjadze.com</a>. A person reads it.</p><h2>I bought something and it's gone</h2><p>Open Shop and tap Restore purchases at the bottom. Coins, and things bought with coins, stay on the phone they were bought on.</p><h2>I want my money back</h2><p>Apple and Google handle refunds: <a href="https://reportaproblem.apple.com">reportaproblem.apple.com</a>, or your Google Play order history.</p><h2>It flashes too much</h2><p>Settings, Less flashing.</p><h2>An ad was wrong or broken</h2><p>Write to us with what it showed and when, and a screenshot if you have one.</p><p><a href="${BASE}privacy">Privacy</a></p></html>`, { headers: { ...HTML, 'cache-control': 'public, max-age=3600' } });
  }
  if (rest === 'privacy' && method === 'GET') { // the stores ask for this address, so it's open on previews too. The words are the game's own Privacy screen
    const words = /<!--privacy-->([\s\S]*?)<!--\/privacy-->/.exec(INDEX)[1];
    return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Wrong Way: privacy</title><style>body{max-width:640px;margin:0 auto;padding:32px 20px;background:#07080c;color:#f2efe6;font:17px/1.5 system-ui,sans-serif}h3{margin:28px 0 4px}p{margin:0;color:#d5d1c6}</style><h1>Wrong Way: privacy</h1>${words}</html>`, { headers: HTML });
  }
  if (rest.startsWith('dare/') && (method === 'GET' || method === 'HEAD')) { // a dare's link (game/dare.js), open to whoever it was sent to
    const code = rest.slice(5).toLowerCase(), m = /^(?:t\d{8}|(?:d[0-4]|f)-[0-9a-z]{1,7})-([0-9a-z]{1,8})$/.exec(code); if (!m) return notFound(env, url);
    return new Response(method === 'HEAD' ? null : darePage(code, `$${parseInt(m[1], 36).toLocaleString('en-US')}`, url.origin), { headers: { ...HTML, 'cache-control': 'public, max-age=300' } });
  }
  if (Object.hasOwn(OPEN, rest) && (method === 'GET' || method === 'HEAD')) {
    const [body, type] = OPEN[rest];
    return new Response(method === 'HEAD' ? null : body, { headers: { 'content-type': type, 'cache-control': 'public, max-age=3600', 'x-robots-tag': 'noindex, nofollow' } });
  }

  const home = lab ? BASE : BASE + 'lab'; // where signing in leads: on the real site only the lab and the log ask
  if (rest === 'login' && method === 'POST' && env.WW_PASSWORD) {
    const origin = request.headers.get('origin');
    if (origin && origin !== url.origin) return new Response('Forbidden', { status: 403 });
    const form = await request.formData();
    const given = String(form.get('password') || '').trim().toLowerCase();
    if (!(await same(given, env.WW_PASSWORD.trim().toLowerCase()))) {
      await new Promise((r) => setTimeout(r, 700)); // slows guessing
      return Response.redirect(new URL(home + '?wrong', url), 303);
    }
    return new Response(null, { status: 303, headers: {
      location: home, 'set-cookie': cookie(await token(env)),
    } });
  }

  // The lab page's links carry the sign-in, so a preview (another address, so another cookie) needs no typing.
  if (lab && rest === '' && method === 'GET' && url.searchParams.has('k')) {
    const ok = await same(url.searchParams.get('k'), await token(env));
    return new Response(null, { status: 303, headers: { location: BASE, ...(ok ? { 'set-cookie': cookie(await token(env)) } : {}) } });
  }

  const known = await signedIn(request, env), behind = lab || rest === 'lab' || (rest === 'runs' && method !== 'POST');
  if (behind && !known) {
    if (env.WW_PASSWORD && rest === (lab ? '' : 'lab') && (method === 'GET' || method === 'HEAD')) {
      const page = labelled(lab, LOGIN).replace('<!--wrong-->', url.searchParams.has('wrong') ? '<p class="wrong">Not that one.</p>' : '');
      return new Response(method === 'HEAD' ? null : page, { status: 401, headers: { ...HTML, 'cache-control': 'no-store' } });
    }
    return notFound(env, url);
  }

  if (rest.startsWith('race/') && known) { // no page offers a duel for now (the website is the plain copy), so the rooms aren't open to everyone
    const name = rest.slice(5);
    if (!/^[a-z0-9-]{1,24}$/.test(name) || request.headers.get('upgrade') !== 'websocket' || !env.WW_ROOM) return new Response('Expected a WebSocket', { status: 426 });
    return env.WW_ROOM.get(env.WW_ROOM.idFromName(name)).fetch(request);
  }
  if (rest === 'runs') return runs(request, env, lab);
  if (rest === 'lab' && !lab && method === 'GET') return new Response(await labPage(env, await token(env)), { headers: { ...HTML, 'cache-control': 'no-store' } });
  if (method !== 'GET' && method !== 'HEAD') return new Response(null, { status: 405 });
  if (rest === '' || rest === 'index.html') {
    // The real game's home screen links to the lab (inside a home-screen app too) for someone signed in; a preview's doesn't.
    const page = labelled(lab, INDEX).replace('<body>', '<body class="web">').replace('<!--lab-link-->', lab || !known ? '' : '<a class="btn" href="lab" style="text-decoration:none;color:inherit;display:grid;place-items:center;margin-top:12px">Lab</a>').replace('<!--version-->', `<meta name="ww-version" content="${await version()}">`);
    return new Response(method === 'HEAD' ? null : page, { headers: HTML });
  }
  if (Object.hasOwn(FILES, rest)) {
    return new Response(method === 'HEAD' ? null : FILES[rest], { headers: { 'content-type': `text/${rest.endsWith('.css') ? 'css' : 'javascript'}; charset=utf-8`, ...PRIVATE } });
  }
  return notFound(env, url);
}

const cookie = (value) => `${COOKIE}=${value}; Path=${BASE}; Max-Age=${LONG}; HttpOnly; Secure; SameSite=Lax`;

// On a preview, the tab's title and a tag in the corner name the branch, so nobody mistakes it for the real game.
function labelled(lab, page) {
  if (!lab) return page;
  const name = lab.replace('-', '/');
  return page.replace('<title>Wrong Way</title>', `<title>${name} · Wrong Way</title><meta name="ww-lab" content="${lab}">`).replace('</body>',
    `<div style="position:fixed;z-index:9;left:max(10px,env(safe-area-inset-left));top:calc(env(safe-area-inset-top,0px) + 10px);pointer-events:none;`
    + `padding:4px 8px;border-radius:6px;background:#ff8a1a;color:#07080c;font:900 11px ui-monospace,Menlo,monospace;letter-spacing:.06em">`
    + `LAB · ${name}</div>\n</body>`);
}

// The Set-Cookie of someone signed in, or null while there is no password (worker.js, Door)
export async function signInCookie(env) {
  return env.WW_PASSWORD ? cookie(await token(env)) : null;
}

async function token(env) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.WW_PASSWORD.trim().toLowerCase()), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode('wrong-way session v1'));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
async function signedIn(request, env) {
  if (!env.WW_PASSWORD) return false;
  const m = (request.headers.get('cookie') || '').match(/(?:^|;\s*)ww=([0-9a-f]{64})(?:;|$)/);
  return !!m && (await same(m[1], await token(env)));
}
// constant-time comparison of two strings (by their SHA-256, so lengths don't leak either)
async function same(a, b) {
  const enc = (s) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  const [x, y] = await Promise.all([enc(a), enc(b)]);
  return crypto.subtle.timingSafeEqual(x, y);
}

// The run log: POST one summary (the game does this only when "Send run stats" is on); GET the latest.
const FIELDS = { mode: 'string', seconds: 'number', metres: 'number', cause: 'string', closeCalls: 'number', bestStreak: 'number',
  crashes: 'number', tension: 'number', panic: 'number', dial: 'number', winner: 'string', release: 'number',
  runNo: 'number', // runNo: this phone's run count, so a new player's first runs show as 1, 2, 3 (no id, no name)
  pay: 'number', flinches: 'number', wrecks: 'number', pile: 'number', burns: 'number', place: 'number', from: 'number', car: 'string', // release 17: pileups
  retryS: 'number', margin: 'number', leadChanges: 'number', sleep: 'string', lockTries: 'number', woke: 'number' };
// Nested numbers some runs carry: the safe grain, and Race the road's show-offs and all-out pushes with how you drove after.
const NESTED = { grain: ['onShare', 'tests', 'passes', 'probes', 'trustShare', 'saves', 'denied'],
  road: ['shows', 'tries', 'leadChanges', 'afterShow', 'afterTry', 'kinds'] };
function numbersOnly(v, keys, depth = 0) {
  if (!v || typeof v !== 'object' || depth > 2) return undefined;
  const out = {};
  for (const k of keys || Object.keys(v).slice(0, 8)) {
    if (!/^[a-zA-Z]{1,16}$/.test(k)) continue;
    const x = v[k];
    if (typeof x === 'number' && Number.isFinite(x)) out[k] = x;
    else if (x && typeof x === 'object') { const o = numbersOnly(x, null, depth + 1); if (o) out[k] = o; }
  }
  return out;
}
// A lab build's run also carries `extra` (flat values its idea adds to the summary), `events` (the run's key
// moments, each { t, type, ...a few small fields }) and `samples` (every 2 s: [t, metres, speed, mood, x, ...]).
// Only numbers and short strings survive, so nothing but the run itself can be in it.
function labDetail(body) {
  const small = (v) => (typeof v === 'number' && Number.isFinite(v)) || typeof v === 'boolean' || (typeof v === 'string' && v.length <= 200);
  const flat = (o, n) => Object.fromEntries(Object.entries(o && typeof o === 'object' && !Array.isArray(o) ? o : {})
    .filter(([k, v]) => /^[a-zA-Z0-9_]{1,24}$/.test(k) && small(v)).slice(0, n));
  const out = { extra: flat(body.extra, 40) };
  if (Array.isArray(body.events)) out.events = body.events.slice(0, 400).map((e) => flat(e, 8)).filter((e) => typeof e.type === 'string');
  if (Array.isArray(body.samples)) out.samples = body.samples.slice(0, 600).filter(Array.isArray).map((a) => a.slice(0, 16).filter((v) => typeof v === 'number' && Number.isFinite(v)));
  const t = body.trace;
  if (t && typeof t === 'object' && typeof t.input === 'string' && /^[0-9a-z:,-]{0,350000}$/.test(t.input)) out.trace = { ...flat(t, 12), input: t.input };
  return out;
}

async function runs(request, env, lab) {
  const prefix = lab ? `run:${lab}:` : 'run:'; // the lab's runs share one namespace, apart from main's
  if (!env.WW_KV) return new Response(null, { status: 503 });
  if (request.method === 'POST') {
    // open to anyone playing, so: only from the game's own page, and only as often as someone could finish a run
    if (request.headers.get('origin') !== new URL(request.url).origin) return new Response(null, { status: 403 });
    if (env.WW_RUNS_RATE && !(await env.WW_RUNS_RATE.limit({ key: request.headers.get('cf-connecting-ip') || '' })).success) return new Response(null, { status: 429 });
    const text = await request.text();
    if (text.length > (lab ? 400000 : 2000)) return new Response(null, { status: 413 });
    let body;
    try { body = JSON.parse(text); } catch { return new Response(null, { status: 400 }); }
    const run = {};
    for (const [k, type] of Object.entries(FIELDS)) {
      const v = body[k];
      if (typeof v === type && (type === 'number' ? Number.isFinite(v) : v.length <= 24)) run[k] = v;
    }
    const r = body.rage;
    if (r && typeof r === 'object') run.rage = { attacks: +r.attacks || 0, survived: +r.survived || 0, kind: typeof r.kind === 'string' ? r.kind.slice(0, 12) : null };
    for (const [k, keys] of Object.entries(NESTED)) { const o = numbersOnly(body[k], keys); if (o) run[k] = o; }
    if (lab) Object.assign(run, labDetail(body)); // lab builds log generously: what happened, not who
    run.at = new Date().toISOString();
    await env.WW_KV.put(`${prefix}${run.at}:${crypto.randomUUID().slice(0, 6)}`, JSON.stringify(run), { expirationTtl: 400 * 24 * 3600 });
    return new Response(null, { status: 204 });
  }
  if (request.method !== 'GET') return new Response(null, { status: 405 });
  const list = await env.WW_KV.list({ prefix, limit: 1000 });
  const keys = list.keys.map((k) => k.name).filter((k) => lab || /^run:\d/.test(k)).sort().reverse().slice(0, 300);
  const all = await Promise.all(keys.map((k) => env.WW_KV.get(k, 'json')));
  return new Response(JSON.stringify(all.filter(Boolean), null, 1), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'private, no-store' } });
}

// /wrong-way/lab: lab/tree.js as a tree, with each idea/ branch's preview under its node. The live previews come from
// the Cloudflare API, read with WW_CF_TOKEN (a Worker secret that can only read this account's Workers).
async function livePreviews(env) {
  const api = async (path) => {
    const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${ACCOUNT}/workers/workers/${WORKER}/${path}`,
      { headers: { authorization: `Bearer ${env.WW_CF_TOKEN}` } });
    if (!r.ok) throw new Error(`Cloudflare API ${r.status}`);
    return (await r.json()).result;
  };
  const ideas = (await api('previews?per_page=100')).filter((p) => p.name.startsWith('idea/'));
  return Promise.all(ideas.map(async (p) => {
    let message = '';
    try { message = (await api(`previews/${p.id}/deployments?per_page=1`))[0]?.annotations?.['workers/message'] || ''; } catch {}
    return { name: p.name, url: p.urls?.[0], at: p.deployed_on || p.updated_on, line: message.split('\n')[0] };
  }));
}
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const et = (iso) => iso ? new Date(iso).toLocaleString('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' ET' : '';

async function labPage(env, tok) {
  let live = null, problem = '';
  if (!env.WW_CF_TOKEN) problem = 'The Worker secret WW_CF_TOKEN isn\'t set, so live branches can\'t be listed.';
  else try { live = await livePreviews(env); } catch (e) { problem = `Couldn't list the branches (${esc(e.message)}).`; }
  const byName = new Map((live || []).map((b) => [b.name, b]));
  const ids = new Set(TREE.map((n) => n.id)), placed = new Set();
  const branch = (name) => {
    const b = byName.get(name);
    placed.add(name);
    if (!b) return `<li class="gone">${esc(name)} <small>${live ? 'gone: drop it from tree.js' : ''}</small></li>`;
    return `<li><a href="${esc(b.url)}/wrong-way/?k=${tok}">${esc(b.name)}</a><small>${esc(b.line)}</small><small>${esc(et(b.at))}</small></li>`;
  };
  const node = (n, seen) => {
    if (seen.has(n.id)) return '';
    seen.add(n.id);
    const kids = TREE.filter((k) => k.parent === n.id).map((k) => node(k, seen)).join('');
    const own = (n.branches || []).map(branch).join('');
    const home = n.id === 'main' ? `<li><a href="./">paulbordjadze.com/wrong-way</a><small>the real game</small></li>` : '';
    return `<li class="node"><b>${esc(n.name)}</b><small>${esc(n.line)}</small>`
      + (home || own ? `<ul class="branches">${home}${own}</ul>` : '') + (kids ? `<ul>${kids}</ul>` : '') + '</li>';
  };
  const seen = new Set();
  const roots = TREE.filter((n) => !n.parent || !ids.has(n.parent)).map((n) => node(n, seen)).join('');
  const unsorted = (live || []).filter((b) => !placed.has(b.name)).sort((a, b) => (b.at || '').localeCompare(a.at || '')).map((b) => branch(b.name)).join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="robots" content="noindex, nofollow">
<title>Lab · Wrong Way</title><style>
:root { color-scheme: dark; } body { margin: 0; background: #07080c; color: #f2efe6; font: 15px/1.4 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  padding: max(20px, env(safe-area-inset-top)) 16px 40px; max-width: 640px; margin: 0 auto; }
h1 { font-size: 34px; font-style: italic; margin: 0 0 4px; text-shadow: -2px 0 0 #3d9bff, 2px 0 0 #ff8a1a; }
ul { list-style: none; margin: 6px 0 0; padding-left: 16px; border-left: 1px solid rgba(255,255,255,.15); }
body > ul { padding-left: 0; border: 0; } li { margin: 10px 0; } small { display: block; color: #8a8f9c; font-size: 12px; }
.branches li { margin: 6px 0; } .branches { border-left-color: #3d9bff; }
a { color: #3d9bff; font-weight: 700; } .gone { color: #8a8f9c; text-decoration: line-through; } .gone small { text-decoration: none; }
.note { color: #ff8a1a; } footer { margin-top: 32px; color: #8a8f9c; font-size: 12px; } footer p { margin: 6px 0; }
</style></head><body>
<p style="margin:0 0 14px"><a href="./">&larr; Back to the game</a></p>
<h1>The lab</h1><small>Every idea/ branch, under the idea it belongs to.</small>
${problem ? `<p class="note">${problem}</p>` : ''}
<ul>${roots}</ul>
${unsorted ? `<h2 style="font-size:16px;margin-top:28px">Unsorted</h2><small>Live idea/ branches that lab/tree.js doesn't place yet.</small><ul class="branches">${unsorted}</ul>` : ''}
<footer><p>Start an idea: a branch named idea/&lt;something&gt;. Its preview shows up here a minute or two after it's pushed.</p>
<p>Prune: delete the branch, and its preview goes with it. Arrange the tree: edit lab/tree.js on main.</p></footer>
</body></html>`;
}

// A race room: relays each message to the other phone(s) and tells everyone how many others are there.
export class WrongWayRoom {
  constructor(ctx) { this.ctx = ctx; }
  async fetch(request) {
    if (request.headers.get('upgrade') !== 'websocket') return new Response(null, { status: 426 });
    if (this.ctx.getWebSockets().length >= 4) return new Response('Room full', { status: 409 });
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    this.peers();
    return new Response(null, { status: 101, webSocket: client });
  }
  webSocketMessage(ws, msg) {
    if (typeof msg !== 'string' || msg.length > 2048) return;
    for (const other of this.ctx.getWebSockets()) if (other !== ws) { try { other.send(msg); } catch {} }
  }
  webSocketClose(ws) { try { ws.close(); } catch {} this.peers(ws); }
  webSocketError(ws) { this.peers(ws); }
  peers(gone) {
    const all = this.ctx.getWebSockets().filter((w) => w !== gone);
    for (const w of all) { try { w.send(JSON.stringify({ peers: all.length - 1 })); } catch {} }
  }
}
