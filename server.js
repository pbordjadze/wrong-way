// Wrong Way at /wrong-way/, behind one shared password (Paul, 2026-11-25). terra.js hands it every request under
// that path. The password is the Worker secret WW_PASSWORD (never in the repo); until it is set, the path is the
// site's 404. Signing in sets a cookie that is an HMAC of a fixed string under the password, so changing the
// password signs everyone out. It lasts 400 days, so a phone signs in once.
//
// Behind the password: the game's files (bundled into the Worker), the race rooms (one Durable Object per room,
// a WebSocket relay; each phone sends only its own car) and the run log (opt-in in the game, anonymous: a
// summary of the run and nothing about who played, kept in Workers KV as `run:<time>`).
import INDEX from './index.html';
import LOGIN from './login.html';
import CONFIG from './game/config.js' with { type: 'text' };
import SIM from './game/sim.js' with { type: 'text' };
import DRAW from './game/draw.js' with { type: 'text' };
import AUDIO from './game/audio.js' with { type: 'text' };
import VOICE from './game/voice.js' with { type: 'text' };
import PROFILE from './game/profile.js' with { type: 'text' };
import NET from './game/net.js' with { type: 'text' };
import TRASH from './game/trash-talk.js' with { type: 'text' };
import MAIN from './game/main.js' with { type: 'text' };
import MANIFEST from './manifest.webmanifest' with { type: 'text' };
import ICON180 from './icons/icon-180.png' with { type: 'bytes' };
import ICON192 from './icons/icon-192.png' with { type: 'bytes' };
import ICON512 from './icons/icon-512.png' with { type: 'bytes' };

const BASE = '/wrong-way/';
const FILES = {
  'game/config.js': CONFIG, 'game/sim.js': SIM, 'game/draw.js': DRAW, 'game/audio.js': AUDIO, 'game/voice.js': VOICE,
  'game/profile.js': PROFILE, 'game/net.js': NET, 'game/trash-talk.js': TRASH, 'game/main.js': MAIN,
};
const PRIVATE = { 'cache-control': 'private, no-cache', 'x-robots-tag': 'noindex, nofollow' };
const HTML = { 'content-type': 'text/html; charset=utf-8', ...PRIVATE };
// For Add to Home Screen. Served without the password: a home-screen app fetches them without its cookie,
// and they say nothing but the game's name and icon.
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
const COOKIE = 'ww';
const LONG = 400 * 24 * 3600; // browsers cap cookies at 400 days; a home-screen app keeps its own, so it signs in once

export async function wrongWay(request, env, url, { notFound }) {
  if (url.pathname === '/wrong-way') return Response.redirect(new URL(BASE, url), 301);
  if (!env.WW_PASSWORD) return notFound(env, url);
  const rest = url.pathname.slice(BASE.length), method = request.method;
  if (rest === 'version' && method === 'GET') {
    return new Response(await version(), { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
  }
  if (Object.hasOwn(OPEN, rest) && (method === 'GET' || method === 'HEAD')) {
    const [body, type] = OPEN[rest];
    return new Response(method === 'HEAD' ? null : body, { headers: { 'content-type': type, 'cache-control': 'public, max-age=3600', 'x-robots-tag': 'noindex, nofollow' } });
  }

  if (rest === 'login' && method === 'POST') {
    const origin = request.headers.get('origin');
    if (origin && origin !== url.origin) return new Response('Forbidden', { status: 403 });
    const form = await request.formData();
    const given = String(form.get('password') || '').trim().toLowerCase();
    if (!(await same(given, env.WW_PASSWORD.trim().toLowerCase()))) {
      await new Promise((r) => setTimeout(r, 700)); // slows guessing
      return Response.redirect(new URL(BASE + '?wrong', url), 303);
    }
    return new Response(null, { status: 303, headers: {
      location: BASE, 'set-cookie': `${COOKIE}=${await token(env)}; Path=${BASE}; Max-Age=${LONG}; HttpOnly; Secure; SameSite=Lax`,
    } });
  }

  if (!(await signedIn(request, env))) {
    if (rest === '' && (method === 'GET' || method === 'HEAD')) {
      const page = LOGIN.replace('<!--wrong-->', url.searchParams.has('wrong') ? '<p class="wrong">Not that one.</p>' : '');
      // 401, so a signed-out probe (everything/check.py --live) sees it as private
      return new Response(method === 'HEAD' ? null : page, { status: 401, headers: { ...HTML, 'cache-control': 'no-store' } });
    }
    return notFound(env, url);
  }

  if (rest.startsWith('race/')) {
    const name = rest.slice(5);
    if (!/^[a-z0-9-]{1,24}$/.test(name) || request.headers.get('upgrade') !== 'websocket' || !env.WW_ROOM) return new Response('Expected a WebSocket', { status: 426 });
    return env.WW_ROOM.get(env.WW_ROOM.idFromName(name)).fetch(request);
  }
  if (rest === 'runs') return runs(request, env);
  if (method !== 'GET' && method !== 'HEAD') return new Response(null, { status: 405 });
  if (rest === '' || rest === 'index.html') {
    const page = INDEX.replace('<!--version-->', `<meta name="ww-version" content="${await version()}">`);
    return new Response(method === 'HEAD' ? null : page, { headers: HTML });
  }
  if (Object.hasOwn(FILES, rest)) {
    return new Response(method === 'HEAD' ? null : FILES[rest], { headers: { 'content-type': 'text/javascript; charset=utf-8', ...PRIVATE } });
  }
  return notFound(env, url);
}

async function token(env) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.WW_PASSWORD.trim().toLowerCase()), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode('wrong-way session v1'));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
async function signedIn(request, env) {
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
  crashes: 'number', tension: 'number', panic: 'number', dial: 'number', winner: 'string' };
async function runs(request, env) {
  if (!env.WW_KV) return new Response(null, { status: 503 });
  if (request.method === 'POST') {
    const text = await request.text();
    if (text.length > 2000) return new Response(null, { status: 413 });
    let body;
    try { body = JSON.parse(text); } catch { return new Response(null, { status: 400 }); }
    const run = {};
    for (const [k, type] of Object.entries(FIELDS)) {
      const v = body[k];
      if (typeof v === type && (type === 'number' ? Number.isFinite(v) : v.length <= 24)) run[k] = v;
    }
    const r = body.rage;
    if (r && typeof r === 'object') run.rage = { attacks: +r.attacks || 0, survived: +r.survived || 0, kind: typeof r.kind === 'string' ? r.kind.slice(0, 12) : null };
    run.at = new Date().toISOString();
    await env.WW_KV.put(`run:${run.at}:${crypto.randomUUID().slice(0, 6)}`, JSON.stringify(run), { expirationTtl: 400 * 24 * 3600 });
    return new Response(null, { status: 204 });
  }
  if (request.method !== 'GET') return new Response(null, { status: 405 });
  const list = await env.WW_KV.list({ prefix: 'run:', limit: 1000 });
  const keys = list.keys.map((k) => k.name).sort().reverse().slice(0, 300);
  const all = await Promise.all(keys.map((k) => env.WW_KV.get(k, 'json')));
  return new Response(JSON.stringify(all.filter(Boolean), null, 1), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'private, no-store' } });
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
