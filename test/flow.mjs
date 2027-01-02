// The money and the reasons to come back, clicked through on the real page with the test shop: keep driving, the
// ticket, counting twice, an ad between drives, trying and buying a look, paint, restore, start over.
// node tools/build.mjs && node test/flow.mjs [dir]
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const DIR = resolve(process.argv[2] || 'shots'); mkdirSync(DIR, { recursive: true });
// over http: a file: page can forget what it stored a moment before a reload, which the last check depends on
const web = createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end(readFileSync('dist/index.html')); }).listen(0, '127.0.0.1'); await new Promise((r) => web.once('listening', r));
const URL_ = `http://127.0.0.1:${web.address().port}/?stage`, wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch(), errors = []; let n = 0;
const ok = (v, what) => { n++; console.log(`${v ? 'ok  ' : 'FAIL'} ${what}`); if (!v) errors.push(what); };
async function open(save, view = { width: 390, height: 844 }) {
  const ctx = await browser.newContext({ viewport: view, hasTouch: true, isMobile: true }), p = await ctx.newPage(); p.setDefaultTimeout(15000);
  p.on('pageerror', (e) => { errors.push(String(e)); console.log('FAIL', String(e)); });
  await p.addInitScript(() => { const D = Date, late = new D(); while (late.getDay() % 6 === 0) late.setDate(late.getDate() + 1); const by = late - new D(); if (by > 1000) globalThis.Date = class extends D { constructor(...a) { super(...(a.length ? a : [D.now() + by])); } static now() { return D.now() + by; } }; }); // never a weekend: rush hour doubles what the sums here expect
  await p.addInitScript((v) => { if (!localStorage.getItem('wrongway.v2')) localStorage.setItem('wrongway.v2', JSON.stringify(v)); }, { lesson: false, wall: false, settings: { sound: false, calm: false, share: false }, ...save });
  await p.goto(URL_); await p.waitForFunction(() => window.__ww); return p;
}
const saved = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('wrongway.v2')));
// a drive that has gone on for `t` seconds and done `pay`, about to hit something
const crash = (p, t = 20, pay = 900000) => p.evaluate(([a, b]) => { const s = window.__ww.s; s.t = a; s.pay = b; s.v = 300; s.burn = 0; s.me.inv = 0; s.cars = [{ ...s.cars[0], id: 1, kind: 'lorry', x: s.me.x, z: 130, y: 0, w: 43, h: 132, own: -115, vx: 0, va: 0, rot: 0, state: 'drive', fear: 0 }]; const go = () => { if (!window.__ww.s.over) { window.__ww.s.me.tx = window.__ww.s.cars[0]?.x ?? 215; requestAnimationFrame(go); } }; go(); }, [t, pay]);
const drive = async (p) => { await p.waitForFunction(() => window.__ww.screen === 'play' && window.__ww.s.cars.length > 0); };
const WANTED = { total: 60e6, day: '', got: [0, 0, 0], done: [false, false, false], days: 0, bestDays: 0, lastDay: '', pardoned: '', paints: ['plain'], paint: 'plain' };
async function first() { // keep driving, then the ticket, then twice
  const p = await open({ runs: 4, best: 1500000, pay: 4400000 }); await p.screenshot({ path: `${DIR}/f-home.png` });
  await p.click('#drive'); await drive(p); await crash(p); await p.waitForSelector('#more:not([hidden])'); await wait(700); await p.screenshot({ path: `${DIR}/f-more.png` });
  await p.click('#more-yes'); await wait(500); await p.screenshot({ path: `${DIR}/f-ad.png` }); await p.waitForFunction(() => window.__ww.screen === 'play', null, { timeout: 9000 });
  ok(await p.evaluate(() => window.__ww.s.revived === 1 && !window.__ww.s.over && window.__ww.s.pay >= 900000), 'keep driving puts you back on the same drive'); await wait(3400); await drive(p); await crash(p, 40, 1400000); await p.waitForSelector('#end:not([hidden])'); await wait(1200);
  ok(true, 'the second crash goes straight to the ticket'); await p.screenshot({ path: `${DIR}/f-ticket.png` });
  const a = await saved(p); ok(a.runs === 5 && a.rewards.total > 5e6, 'one drive booked, wanted level moved');
  await p.click('#double'); await p.waitForSelector('#ask', { state: 'hidden', timeout: 9000 }); await wait(300); const b = await saved(p); ok(b.rewards.total >= a.rewards.total + 1.3e6 && b.best === a.best, 'counted twice towards wanted, not towards the best'); ok(await p.isHidden('#double'), 'and only once');
  await wait(1000); await p.screenshot({ path: `${DIR}/f-twice.png` }); await p.click('#details'); await wait(200); await p.screenshot({ path: `${DIR}/f-details.png` }); await p.click('#again'); await p.waitForFunction(() => window.__ww.screen === 'play'); ok(true, 'again drives again');
}
async function second() { // letting the clock run out, an ad between drives, closing one early
  const p = await open({ runs: 7, best: 9e9, charges: { wrongway: 1, menacing: 1, runs10: 1, d100: 1 }, rewards: WANTED }); await p.click('#drive'); await drive(p); await crash(p); await p.waitForSelector('#more:not([hidden])'); await p.waitForSelector('#end:not([hidden])', { timeout: 9000 }); ok(true, 'no answer in six seconds is a no');
  await p.click('#again'); await p.waitForSelector('#ask:not([hidden])'); ok(/Test ad/.test(await p.textContent('#ask')), 'an ad between drives, marked as a test'); await p.waitForFunction(() => window.__ww.screen === 'play', null, { timeout: 9000 }); ok((await saved(p)).shop.ads === 1, 'and it is counted');
  await drive(p); await crash(p); await p.waitForSelector('#more:not([hidden])'); await p.click('#more-yes'); await p.click('#ask .btn'); await p.waitForSelector('#end:not([hidden])'); ok(await p.evaluate(() => !window.__ww.s.revived), 'closing the ad early gives nothing');
}
async function third() { // the early price, buying, restoring, starting over
  const p = await open({ runs: 9, best: 500000, pay: 9e6, finished: 0 }); await p.click('#drive'); await drive(p); await crash(p, 12, 800000); await p.waitForSelector('#end:not([hidden])'); await p.click('#to-home'); await p.waitForSelector('#ask:not([hidden])'); await wait(300); await p.screenshot({ path: `${DIR}/f-offer.png` });
  ok(/\$5\.99 for the next 48 hours, then \$9\.99/.test(await p.textContent('#ask')), 'the early price says what it is and what comes after'); await p.click('#ask .btn'); await p.waitForSelector('#home:not([hidden])');
  await p.click('#open-shop'); await wait(400); await p.screenshot({ path: `${DIR}/f-shop.png` }); ok(/h \d+ min left/.test(await p.textContent('#goods')), 'the shop counts it down');
  await p.click('#shop [data-back]'); await p.click('#open-garage'); await p.click('[data-tab=paint]'); await wait(200); await p.screenshot({ path: `${DIR}/f-paint.png` }); await p.click('.paint:nth-child(2)'); ok((await saved(p)).rewards.paint === 'mint', 'a paint you have goes on');
  await p.click('[data-tab=looks]'); await wait(300); await p.screenshot({ path: `${DIR}/f-looks.png` }); const tryIt = p.locator('.look button', { hasText: 'Try it' }).first();
  if (await tryIt.count()) { await tryIt.click(); await p.waitForSelector('#ask', { state: 'hidden', timeout: 9000 }); await wait(300); ok((await saved(p)).shop.tries === 3, 'trying a look lasts three drives'); await p.screenshot({ path: `${DIR}/f-trying.png` }); }
  const buy = p.locator('.look .buy').first(); await buy.click(); await p.click('#ask .go'); await wait(400); ok((await saved(p)).shop.owned.length === 1, 'a look can be bought'); ok((await saved(p)).look !== 'film', 'and it goes on');
  await p.click('#garage [data-back]'); await p.click('#open-sheet'); await wait(300); await p.screenshot({ path: `${DIR}/f-sheet.png` }); await p.click('#sheet [data-back]'); await p.click('#open-settings'); await p.click('#open-privacy'); await p.screenshot({ path: `${DIR}/f-privacy.png` }); await p.click('#privacy [data-back]'); await p.click('#open-settings');
  await p.click('#set-wipe'); await p.click('#set-wipe'); await wait(900); const z = await saved(p); if (!z.shop) console.log('after wiping:', JSON.stringify(z).slice(0, 300)); ok(z.shop?.owned.length === 1 && !z.runs, 'starting over keeps what was bought');
}
async function fourth() { // a try running out asks once, instead of an ad; the first tickets carry none
  const p = await open({ runs: 11, best: 9e9, charges: { wrongway: 1, menacing: 1, runs10: 1, d100: 1 }, rewards: WANTED, shop: { trying: 'paper', tries: 1 } }); await p.click('#drive'); await drive(p); await crash(p, 12, 1000); await p.waitForSelector('#end:not([hidden])'); await p.click('#again'); await p.waitForSelector('#ask:not([hidden])'); await wait(300); await p.screenshot({ path: `${DIR}/f-keep.png` });
  ok(/Keep Cut Paper\?/.test(await p.textContent('#ask')), 'the last drive of a try asks if you want to keep it'); await p.click('#ask .go'); await p.click('#ask .go'); await p.waitForFunction(() => window.__ww.screen === 'play'); ok(await p.evaluate(() => window.__ww.look.id === 'paper') && (await saved(p)).shop.owned[0] === 'look.paper', 'and yes keeps it on');
  const q = await open({ runs: 0 }); await q.click('#drive'); await drive(q); await crash(q, 12, 1000); await q.waitForSelector('#end:not([hidden])'); ok(await q.isHidden('#double'), 'no ad button on the first ticket');
}
async function coins() { // earning, buying an extra, falling short, a pack, a look for coins, start over
  const p = await open({ runs: 5, best: 9e9, wrecks: 1450, rewards: WANTED }); await p.click('#open-garage'); ok((await p.textContent('#garage-coins')) === '1,450', 'wrecks from before count as coins'); await p.click('[data-tab=extras]'); await wait(300); await p.screenshot({ path: `${DIR}/f-extras.png` });
  const first = p.locator('.paint').first(); await first.click(); ok(/50 coins to go/.test(await p.textContent('#ask')), 'short of coins: says how many'); await wait(200); await p.screenshot({ path: `${DIR}/f-short.png` }); ok(/Watch an ad for 500/.test(await p.textContent('#ask')), 'nearly there: one ad covers it'); await p.click('#ask .btn >> nth=-1'); await p.click('#garage [data-back]');
  await p.click('#drive'); await drive(p); await p.evaluate(() => { window.__ww.s.wrecks = 200; }); await crash(p, 12, 1000); await p.waitForSelector('#end:not([hidden])'); await wait(900); const a = await saved(p); ok(a.shop.coins >= 1650 && /You can afford|Warrant|charge|Now wanted/.test(await p.textContent('#ticket')), 'a drive pays a coin a wreck'); await p.screenshot({ path: `${DIR}/f-afford.png` }); await p.click('#to-home');
  if (await p.isVisible('#ask')) await p.click('#ask .btn'); await p.waitForSelector('#home:not([hidden])'); await p.click('#open-garage'); await p.click('[data-tab=extras]'); await first.click(); await p.click('#ask .go'); await wait(200); const b = await saved(p); ok(b.shop.extras.length === 1 && b.shop.coins === a.shop.coins - 1500, 'an extra costs what it says'); await p.screenshot({ path: `${DIR}/f-worn.png` });
  await p.click('#garage-coins'); await wait(200); await p.screenshot({ path: `${DIR}/f-shop-coins.png` }); await p.click('.packs button >> nth=1'); await p.click('#ask .go'); await wait(300); ok((await saved(p)).shop.coins === b.shop.coins + 35000, 'a pack puts its coins in');
  await p.click('#shop [data-back]'); await p.click('#open-garage'); await p.click('[data-tab=looks]'); await p.locator('.look .btn', { hasText: '35,000' }).first().click(); await wait(200); await p.screenshot({ path: `${DIR}/f-look-coins.png` }); await p.click('#ask .go'); await wait(500); const c = await saved(p); ok(c.shop.owned.includes('look.paper') && c.shop.coins === b.shop.coins && (await p.evaluate(() => window.__ww.look.id)) === 'paper', 'a look for coins, and on it goes');
  await p.click('#garage [data-back]'); await p.click('#drive'); await drive(p); ok(await p.evaluate(() => Object.values(window.__ww.s.extras).filter(Boolean).length === 1), 'the drive knows what you wear');
}
async function small() { const p = await open({ runs: 4, best: 1000, pay: 4e6 }, { width: 360, height: 640 }); await p.screenshot({ path: `${DIR}/f-small-home.png` }); await p.click('#drive'); await drive(p); await crash(p, 12); await p.waitForSelector('#end:not([hidden])'); await wait(1000); await p.screenshot({ path: `${DIR}/f-small-ticket.png` }); ok(await p.evaluate(() => { const r = document.getElementById('ticket').getBoundingClientRect(), q = document.getElementById('share').getBoundingClientRect(); return r.top >= 0 && q.bottom <= innerHeight; }), 'a full ticket fits a small phone'); }
const only = process.argv[3]?.split(',');
await Promise.all([first, second, third, fourth, coins, small].filter((f) => !only || only.includes(f.name)).map((f) => f().catch((e) => { errors.push(`${f.name}: ${e.stack.split('\n').slice(0, 3).join(' ')}`); })));
await browser.close(); console.log(errors.length ? `FAIL\n${errors.join('\n')}` : `ok   ${n} checks`); process.exit(errors.length ? 1 : 0);
