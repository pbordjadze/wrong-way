// Dares: a link carries a whole drive, the page it opens says what's being dared, and driving it is the same road.
// The quiet resolution step is checked here too. node tools/build.mjs && node test/dare.mjs [dir]
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { pack, unpack, linkTo } from '../game/dare.js';
import { makeSmooth, even } from '../game/smooth.js';
const DIR = process.argv[2] || 'shots'; mkdirSync(DIR, { recursive: true }); let bad = 0; const ok = (v, what) => { console.log(`${v ? 'ok  ' : 'FAIL'} ${what}`); if (!v) bad++; };
const a = { mode: 'drive', place: 3, seed: 2147480001, pay: 312450 }, back = unpack(pack(a)); ok(back.seed === a.seed && back.place === 3 && back.pay === a.pay && back.mode === 'drive', `a drive survives being a link (${linkTo(pack(a))})`);
ok(unpack(pack({ mode: 'daily', day: '2026-12-30', pay: 9 })).day === '2026-12-30' && unpack(pack({ mode: 'forever', seed: 5, pay: 9 })).mode === 'forever', "so do today's road and no way home"); ok(!unpack('d9-1-1') && !unpack('<script>') && !unpack(''), 'nonsense is turned away');
// frames: [ms, how many], and what a phone does with fewer dots
const run = (cost, n = 1200) => { let q = 1; const s = makeSmooth({ set: (v) => { q = v; } }); for (let i = 0; i < n; i++) s.frame(cost(q, i), true); return s; };
ok(run(() => 16.7).step === 0, 'a phone that keeps up keeps every dot'); ok(run((q) => (q > 0.7 ? 33 : 17)).quality === 0.65, 'one that can not draws fewer, and stops when it is smooth'); ok(run(() => 33.4).step === 0, 'a phone saving its battery at 30 a second is left alone'); ok(run((q, i) => (i % 90 ? 16.7 : 60)).step === 0, 'a stray slow frame changes nothing');
const DT = 1 / 120; let acc = 0; const steps = new Set(); for (let i = 0; i < 600; i++) { acc += even((i % 3 ? 17 : 16) / 1000, DT); let n = 0; while (acc >= DT - 1e-6) { acc -= DT; n++; } steps.add(n); } ok(steps.size === 1 && steps.has(2), 'every frame moves the road the same distance');
const { chromium } = createRequire(import.meta.url)('playwright'), web = createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end(readFileSync('dist/index.html')); }).listen(0, '127.0.0.1'); await new Promise((r) => web.once('listening', r));
const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })).newPage(); p.on('pageerror', (e) => ok(false, String(e)));
await p.addInitScript(() => localStorage.setItem('wrongway.v2', JSON.stringify({ lesson: false, wall: false, runs: 9, best: 100, settings: { sound: false, share: false } }))); const at = `http://127.0.0.1:${web.address().port}/`;
await p.goto(`${at}?stage#dare=${pack(a)}`); await p.waitForSelector('#ask:not([hidden])'); ok(/\$312,450/.test(await p.textContent('#ask')), 'a link opens on the number to beat'); await p.screenshot({ path: `${DIR}/dare-ask.png` });
await p.click('#ask .go'); await p.waitForFunction(() => window.__ww.screen === 'play'); ok(await p.evaluate(() => window.__ww.s.seed === 2147480001 && window.__ww.s.startPlace === 3 && window.__ww.s.best === 312450), 'the same road, from the same place');
const die = (pay) => p.evaluate((v) => { const s = window.__ww.s; s.t = 30; s.pay = v; s.over = true; s.me.dead = true; s.cause = 'crash'; }, pay); const end = async () => { await p.waitForSelector('#end:not([hidden])', { timeout: 8000 }); await p.waitForTimeout(900); return p.textContent('#ticket'); };
await die(200000); const lose = await end(); ok(/YOU LOSE/.test(lose) && /312,450 to beat/.test(lose), 'falling short says what to beat'); await p.screenshot({ path: `${DIR}/dare-lose.png` });
await p.evaluate(() => { document.getElementById('again').click(); }); await p.waitForTimeout(500); if (await p.isVisible('#ask')) await p.click('#ask .btn >> nth=-1'); await p.waitForFunction(() => window.__ww.screen === 'play', null, { timeout: 9000 }); ok(await p.evaluate(() => window.__ww.s.seed === 2147480001), 'again is the same road'); await die(400000); ok(/YOU WIN/.test(await end()), 'beating it says so'); await p.screenshot({ path: `${DIR}/dare-win.png` });
await p.evaluate(() => { navigator.share = undefined; Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => { window.__copied = t; } } }); }); await p.click('#share'); await p.waitForFunction(() => window.__copied); const t = await p.evaluate(() => window.__copied); ok(/\$400,000/.test(t) && unpack(t.split('/').pop())?.pay === 400000 && unpack(t.split('/').pop())?.seed === 2147480001, `sending it back: ${t}`);
ok((await p.evaluate(() => JSON.parse(localStorage.getItem('wrongway.v2')).place || 0)) < 4, "a dare on a far road doesn't unlock it");
await b.close(); web.close(); console.log(bad ? `${bad} FAILED` : 'ok   all'); process.exit(bad ? 1 : 0);
