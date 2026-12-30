// Films the launch ads from the real game. Nothing here is mocked up: each shot is a seeded run, replayed one frame at a
// time, and the sound is the game's own, played again from the same run.
//   node ads/record.mjs <spot|all> [--look film]  (default: the look each ad names in spots.mjs) [--out dist/ads] [--draft]     --draft: half size, 30 fps, for checking
//   node ads/record.mjs <spot> --still 3.2     one frame, as a picture
// Needs ffmpeg, and python3 with numpy and soundfile for the mix. The spoken lines are the files in ads/voice (voice.py).
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { cpus } from 'node:os';
const { chromium } = createRequire(import.meta.url)('playwright');
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? d : process.argv[i + 1]; };
const draft = process.argv.includes('--draft'), LOOK = arg('look', 'own'), OUT = resolve(arg('out', 'dist/ads')), FPS = draft ? 30 : 60, STILL = arg('still');
const HTML = resolve('dist/ads-game.html');

export function build() { // the game's own one-file build, with the sound handed to us and the car a little higher up the screen, clear of an app's caption
  execFileSync('node', ['tools/build.mjs', HTML]); let h = readFileSync(HTML, 'utf8');
  const was = h; h = h.replace('window.__ww = {', 'window.__ww = { sound,'); if (h === was) throw new Error('the ?stage hook has moved');
  h = h.replace(/H \* 0\.25\)/g, 'H * 0.335)'); writeFileSync(HTML, h);
}
export const open = async (browser, { car = 'hatch', charges: had, w = 432, h = 768, scale = 1, look = 'film' } = {}) => {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: scale }), page = await ctx.newPage();
  page.on('pageerror', (e) => { console.error('page:', e.message); process.exitCode = 1; });
  const charges = had || Object.fromEntries([...readFileSync('game/charges.js', 'utf8').matchAll(/^\s+\['(\w+)'/gm)].map((m) => [m[1], 1]));
  await page.addInitScript((save) => { localStorage.setItem('wrongway.v2', save); }, JSON.stringify({ lesson: false, wall: false, place: 4, car, charges, runs: 41, look, settings: { sound: true } }));
  page.on('console', (m) => { if (m.type() === 'error') console.error('page:', m.text()); });
  await page.addInitScript({ path: 'ads/page.js' });
  await page.goto(`file://${HTML}?stage&look=${look}`);
  await page.addStyleTag({ content: `#bar,#end .btn{display:none!important} body>div[style*="safe-area"]{height:${70}px!important} *{animation-duration:0s!important}` });
  await page.evaluate(() => Promise.all(['900 40px Overpass', '700 40px Overpass', '400 40px Overpass', "700 40px 'Overpass Mono'", "400 40px 'Overpass Mono'"].map((f) => document.fonts.load(f))));
  return page;
};

async function film(browser, spot, i, base, dir, only) { // one shot, into numbered pictures; hands back what it sounded like
  const shot = spot.shots[i], w = draft ? 540 : 1080, h = spot.h ? Math.round(spot.h * w / 1080) : w * 16 / 9;
  const page = await open(browser, { look: arg('look') || shot.look || spot.look || 'paper', car: shot.car, charges: shot.charges, h: spot.h ? spot.h / 2.5 : 768, scale: w / 432 });
  const n = Math.round(shot.dur * FPS), pre = Math.min(shot.start || 0, 1.5);
  await page.evaluate(([sh, src, pre]) => { AD.t = -1; AD.draw = null; AD.begin(sh); AD.skip(Math.round(((sh.start || 0) - pre) * 60)); for (let k = 0; k < Math.round(pre * 60); k++) AD.step(1); AD.log = []; AD.draw = src ? new Function('O', 't', 's', 'AD', `return (${src})(O, t, s, AD)`) : null; AD.rate = sh.rate ? new Function('t', `return (${sh.rate})(t)`) : () => 1; },
    [{ ...shot, draw: 0, charges: 0, rate: shot.rate?.toString(), hand: shot.hand?.toString() }, shot.draw?.toString(), pre]);
  const per = 60 / FPS; await page.screenshot({ type: 'jpeg' }); // one to throw away: the first can come before the canvas is up
  for (let f = 0; f < n; f++) {
    await page.evaluate(([t, per]) => { for (let k = 0; k < per; k++) { AD.t = t + k / 60; const r = AD.rate(AD.t); AD.step(r); AD.all = k ? [...AD.all, ...AD.events] : AD.events; } AD.events = AD.all; AD.paint(t); }, [f / FPS, per]);
    if (only !== undefined && f !== only) continue;
    await page.screenshot({ path: `${dir}/${String(base + f).padStart(6, '0')}.jpg`, type: 'jpeg', quality: 95 });
    if (only !== undefined) break;
  }
  const log = await page.evaluate(() => AD.log); await page.context().close(); return log;
}
async function listen(browser, spot, logs, file) { // the game's sound, played again into a file
  const dur = spot.shots.reduce((a, s) => a + s.dur, 0), page = await open(browser);
  const all = []; let at = 0; spot.shots.forEach((s, i) => { for (const e of logs[i]) all.push([e[0], at + e[1], e[2], e[3], i]); at += s.dur; });
  const b64 = await page.evaluate(async ([log, dur, music]) => {
    const SR = 48000, ac = new OfflineAudioContext(2, Math.ceil(dur * SR), SR), snd = window.__ww.sound, bed = music && new Function('t', `return (${music})(t)`);
    window.AudioContext = function () { return ac; }; snd.on = true; snd.start();
    const sfx = { card: () => { snd.event({ chain: 0 }, { type: 'strike' }); }, tick: () => snd.click(), stamp: () => { snd.event({ chain: 0 }, { type: 'glance', side: 0 }); snd.click(); } }; const by = new Map(); for (const l of log) { const k = Math.max(0, Math.round(l[1] * 60)); (by.get(k) || by.set(k, []).get(k)).push(l); }
    const run = (k) => { for (const l of by.get(k) || []) if (l[0] === 'e') snd.event(l[2], l[3]); else if (l[0] === 'x') sfx[l[2]](); const f = (by.get(k) || []).filter((l) => l[0] === 'f').pop(); const st = f ? { ...f[2] } : { running: false, place: 'expressway', v: 330, chain: 0, burn: 0, lead: 1 }; Object.assign(st, bed ? bed(k / 60) : {}); snd.frame(st); };
    for (let k = 1; k < dur * 60 - 1; k++) ac.suspend(k / 60).then(() => { run(k); ac.resume(); });
    run(0); const b = await ac.startRendering(), L = b.getChannelData(0), R = b.getChannelData(1), o = new Float32Array(L.length * 2); for (let i = 0; i < L.length; i++) { o[i * 2] = L[i]; o[i * 2 + 1] = R[i]; }
    const u = new Uint8Array(o.buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s);
  }, [all, dur, spot.music?.toString()]);
  writeFileSync(file, Buffer.from(b64, 'base64')); await page.context().close();
}

function speech(spot, logs) { // what was said, when, and where it was cut short
  const V = []; let at = 0; spot.shots.forEach((s, i) => { for (const l of logs[i]) { if (l[0] === 'v') V.push({ t: at + l[1], id: l[2], pan: l[3], vol: l[4], file: resolve(`ads/voice/${l[2]}.wav`) }); if (l[0] === 'c') { const v = V.findLast((x) => x.id === l[2]); if (v) v.stop = at + l[1]; } } at += s.dur; }); return V;
}
async function make(browser, name) {
  const spot = SPOTS[name], dir = resolve(`dist/tmp/${LOOK}-${name}`); rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true }); mkdirSync(OUT, { recursive: true });
  const bases = []; let at = 0; for (const s of spot.shots) { bases.push(at); at += Math.round(s.dur * FPS); }
  if (STILL !== undefined) { const f = Math.round(+STILL * FPS), i = bases.findLastIndex((b) => b <= f); await film(browser, spot, i, bases[i], dir, f - bases[i]); execFileSync('cp', [`${dir}/${String(f).padStart(6, '0')}.jpg`, `${OUT}/${name}-${STILL}.jpg`]); return; }
  const logs = [], todo = spot.shots.map((_, i) => i), t0 = Date.now();
  await Promise.all(Array.from({ length: Math.min(+arg('jobs', cpus().length), todo.length) }, async () => { while (todo.length) { const i = todo.shift(); logs[i] = await film(browser, spot, i, bases[i], dir); } }));
  await listen(browser, spot, logs, `${dir}/game.f32`);
  writeFileSync(`${dir}/plan.json`, JSON.stringify({ dur: at / FPS, voice: speech(spot, logs), game: spot.game ?? 1, cues: spot.cues || [] }));
  execFileSync('python3', ['ads/mix.py', dir], { stdio: 'inherit' });
  const file = `${OUT}/${name}${LOOK === 'own' ? '' : `-${LOOK}`}${draft ? '-draft' : ''}.mp4`;
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', FPS, '-i', `${dir}/%06d.jpg`, '-i', `${dir}/mix.wav`, '-c:v', 'libx264', '-preset', draft ? 'veryfast' : 'slow', '-crf', draft ? 24 : 17, '-maxrate', '22M', '-bufsize', '40M', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-vf', 'scale=in_range=pc:out_range=tv:out_color_matrix=bt709', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', '-shortest', file], { stdio: 'inherit' });
  if (r.status) throw new Error('ffmpeg'); if (!process.argv.includes('--keep')) rmSync(dir, { recursive: true, force: true });
  console.log(`${file}  ${(at / FPS).toFixed(1)} s, made in ${Math.round((Date.now() - t0) / 1000)} s`);
}
let SPOTS;
async function main() {
  ({ SPOTS } = await import('./spots.mjs')); if (!process.argv.includes('--built')) build();
  const browser = await chromium.launch(), which = process.argv[2] === 'all' ? Object.keys(SPOTS) : process.argv[2].split(',');
  for (const n of which) { if (!SPOTS[n]) throw new Error(`no spot called ${n}: ${Object.keys(SPOTS)}`); await make(browser, n); }
  await browser.close();
}
if (process.argv[1]?.endsWith('record.mjs')) main(); // not awaited here: spots.mjs, through takes.mjs, imports this file
