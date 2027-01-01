// Plays the served page in headless Chromium against `wrangler dev` (or any URL): what's open and what isn't, a run and its
// log, the version check, the sound's comings and goings, and a duel between two phones. The parts run side by side.
//   npx wrangler dev   (with WW_PASSWORD in .dev.vars)   then   node test/page.mjs [base-url]
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright'); // the preinstalled one, found through NODE_PATH
const BASE = (process.argv[2] || 'http://127.0.0.1:8787').replace(/\/$/, '') + '/wrong-way/';
const PASSWORD = process.env.WW_PASSWORD || (() => { try { return readFileSync(new URL('../.dev.vars', import.meta.url), 'utf8').match(/^WW_PASSWORD=(.*)$/m)[1].trim(); } catch { return ''; } })();
if (!PASSWORD) { console.error('Set WW_PASSWORD (or put WW_PASSWORD=... in .dev.vars)'); process.exit(2); }
const phone = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true };
const fails = [], check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) fails.push(what); }, wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch();
async function open(save = {}, init) {
  const ctx = await browser.newContext(phone), page = await ctx.newPage(), errors = [];
  if (init) await page.addInitScript(init);
  await page.goto(BASE);
  page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.evaluate((p) => localStorage.setItem('wrongway.v2', JSON.stringify(p)), { settings: { sound: false, share: true }, lesson: false, ...save });
  await page.goto(`${BASE}?stage`); await page.waitForFunction(() => window.__ww); return { page, ctx, errors };
}
const signIn = async (page) => { await page.goto(`${BASE}lab`); await page.fill('input[name=password]', PASSWORD); await Promise.all([page.waitForNavigation(), page.click('button[type=submit]')]); };
async function gate() {
  const ctx = await browser.newContext(phone), page = await ctx.newPage(), r = await page.goto(BASE), on = { origin: new URL(BASE).origin };
  check(r.status() === 200 && await page.locator('#drive').isVisible(), 'anyone: straight into the game, no password');
  check((await page.request.get(`${BASE}runs`)).status() === 404, 'signed out: the run log can\'t be read');
  check((await page.request.get(`${BASE}runs`, { headers: { cookie: `ww=${'0'.repeat(64)}` } })).status() === 404, 'a made-up cookie: nor then');
  check((await page.request.post(`${BASE}runs`, { data: {}, headers: { origin: 'https://example.com' } })).status() === 403, 'another site can\'t add to the log');
  check((await page.request.post(`${BASE}runs`, { data: 'x', headers: on })).status() === 400, 'nor can nonsense');
  check((await page.locator('a[href=lab]').count()) === 0, 'signed out: no link to the lab');
  check((await page.goto(`${BASE}lab`)).status() === 401, 'signed out: the lab asks for the password');
  await page.fill('input[name=password]', 'wrong-guess'); await Promise.all([page.waitForNavigation(), page.click('button[type=submit]')]);
  check(await page.locator('.wrong').isVisible(), 'wrong password says so');
  await signIn(page); check(/The lab/.test(await page.textContent('body')), 'the right one opens the lab');
}
async function dare() { // a link sent to someone
  const page = await (await browser.newContext(phone)).newPage(); check((await page.request.get(`${BASE}dare/nope`)).status() === 404, 'dare: a broken link is a 404');
  await page.goto(`${BASE}dare/d3-zijy69-6p36`); check((await page.textContent('h1')) === '$312,450', 'dare: its page says the damage');
  await page.click('#web'); await page.waitForSelector('#ask:not([hidden])'); check(/312,450/.test(await page.textContent('#ask')), 'dare: and it is waiting in the game');
}
async function run() {
  const { page, errors } = await open();
  await page.click('#drive'); await page.waitForSelector('#end:not([hidden])', { timeout: 110000 });
  check(/^\$[\d,]+/.test(await page.locator('.total').textContent()), 'a run ends with its score');
  check((await page.evaluate(() => JSON.parse(localStorage.getItem('wrongway.v2')).runs)) === 1, 'the run is kept on the phone');
  await wait(600); const other = await page.context().newPage(); await signIn(other); const runs = await other.evaluate(() => fetch('runs').then((r) => r.json())); await other.close();
  check(runs[0]?.release >= 17 && runs[0].mode === 'drive' && typeof runs[0].pay === 'number' && !('who' in runs[0]), 'the run is in the log, anonymous');
  await page.click('#to-home'); check(/^version \d+ · [0-9a-f]{8}$/.test(await page.locator('#version').textContent()), 'the version shows');
  await page.route('**/wrong-way/version', (r) => r.fulfill({ body: 'deadbeef', contentType: 'text/plain' }));
  const again = page.waitForEvent('load', { timeout: 8000 }).then(() => true).catch(() => false);
  await page.click('#open-settings'); await page.click('#settings [data-back]'); check(await again, 'a new deploy: the home screen reloads into it');
  check(!errors.length, `a run: no page errors ${errors.join(' | ')}`);
}
async function sounds() {
  const { page, errors } = await open({ settings: { sound: true, share: false } }, () => {
    const AC = window.AudioContext; window.AudioContext = class extends AC { constructor() { super(); window.testAc = this; } };
    let hidden = false; Object.defineProperty(document, 'hidden', { get: () => hidden }); window.setHidden = (h) => { hidden = h; document.dispatchEvent(new Event('visibilitychange')); };
  });
  const moving = async () => { const t = await page.evaluate(() => window.testAc.currentTime); await wait(400); return (await page.evaluate(() => window.testAc.currentTime)) > t; };
  await page.click('#drive'); await wait(900); check(await moving(), 'sound: plays in a run');
  await page.evaluate(() => window.setHidden(true)); await wait(300); check(!(await moving()), 'sound: silent once the browser is left');
  check(await page.locator('#pause').isVisible(), 'leaving pauses the run');
  await page.evaluate(() => window.setHidden(false)); await wait(1200); check(await moving(), 'sound: back on return');
  await page.click('#quit'); await page.click('#open-settings'); await page.click('#set-sound'); await wait(300); check(!(await moving()), 'sound: off is off');
  check(!errors.length, `sound: no page errors ${errors.join(' | ')}`);
}
async function plain() { // the website's copy: driving, the score and the looks, and no more words than that
  const { page, errors } = await open({ runs: 40, best: 1284300, place: 2, finished: 1, pay: 9e6, car: 'racer' }), words = (id) => page.evaluate((i) => document.getElementById(i).innerText.replace(/\s+/g, ' ').trim(), id), shot = (n) => process.env.SHOTS && page.screenshot({ path: `${process.env.SHOTS}/web-${n}.png` });
  check(/^WRONG WAY Drive from .* › Looks Settings$/.test(await words('home')), `plain: the home screen (${await words('home')})`); await wait(1500); await shot('home');
  await page.click('#open-garage'); check((await page.locator('#cars .car').count()) >= 9 && await page.locator('#cars .car:disabled').count() === 0, 'plain: every look is there to pick'); await wait(300); await shot('looks');
  await page.click('#cars .car:nth-child(4)'); check(await page.evaluate(() => window.__ww.look.id) === 'beam', 'plain: a tap wears it'); await page.click('#garage [data-back]');
  await page.click('#open-settings'); await shot('settings'); await page.click('#settings [data-back]');
  await page.click('#drive'); await page.waitForFunction(() => window.__ww.s.cars.length > 0); check(await page.evaluate(() => window.__ww.s.car.id) === 'hatch', 'plain: one car'); await wait(5000); await shot('drive');
  await page.keyboard.press('Escape'); if (await page.locator('#pause').isVisible()) { check((await words('pause')) === 'Paused Keep going Quit', 'plain: paused'); await page.click('#resume'); }
  await page.evaluate(() => { const s = window.__ww.s; s.t = 30; s.pay = 900000; s.lead = 0; }); await page.waitForSelector('#end:not([hidden]), #more:not([hidden])', { timeout: 40000 });
  check(/^\$[\d,]+ (Best \$[\d,]+|New best) Again Home$/.test(await words('end')), `plain: the end (${await words('end')})`); await wait(300); await shot('end');
  await page.click('#again'); check(await page.evaluate(() => window.__ww.screen) === 'play', 'plain: again is one tap'); check(!errors.length, `plain: no page errors ${errors.join(' | ')}`);
}
async function duel() {
  // no page offers it for now, so: signed in, and its button pressed from here
  const [a, b] = await Promise.all([open(), open()]); await Promise.all([a, b].map(async ({ page }) => { await signIn(page); await page.goto(`${BASE}?stage`); await page.waitForFunction(() => window.__ww); await page.evaluate(() => document.getElementById('duel').click()); })); a.errors.length = b.errors.length = 0; // the sign-in page is a 401, which Chromium calls an error
  await a.page.waitForFunction(() => !document.getElementById('lobby-go').disabled, null, { timeout: 15000 }); check(true, 'duel: both phones in the room');
  await a.page.click('#lobby-go'); await b.page.waitForFunction(() => window.__ww.screen === 'play', null, { timeout: 5000 }); check(true, 'duel: the other phone starts too');
  await b.page.evaluate(() => window.__ww.setBot({ react: 0.1, jit: 3 })); await wait(12000);
  const [sa, sb] = await Promise.all([a, b].map(({ page }) => page.evaluate(() => ({ seed: window.__ww.s.seed, t: window.__ww.s.t, over: window.__ww.s.over, pay: window.__ww.s.pay }))));
  check(sa.seed === sb.seed && !sa.over && sa.t > 4, 'duel: same road, and a crash doesn\'t end it');
  await Promise.all([a, b].map(({ page }) => page.evaluate(() => { window.__ww.s.t = 74; })));
  await Promise.all([a, b].map(({ page }) => page.waitForSelector('#end:not([hidden])', { timeout: 15000 }))); await wait(500);
  const [ta, tb] = await Promise.all([a, b].map(async ({ page }) => ({ stamp: await page.locator('.stamp').textContent(), note: await page.locator('.one').textContent(), pay: await page.evaluate(() => window.__ww.s.pay) })));
  check(new Set([ta.stamp, tb.stamp]).size === 2 || ta.pay === tb.pay, `duel: one wins, one loses (${ta.stamp}, ${tb.stamp})`);
  check(ta.note.includes(tb.pay.toLocaleString('en-US')), 'duel: each sees the other\'s total');
  await b.page.click('#again'); await a.page.waitForFunction(() => window.__ww.screen === 'play', null, { timeout: 5000 }); check(true, 'duel: either can start the rematch');
  check(!a.errors.length && !b.errors.length, `duel: no page errors ${a.errors.concat(b.errors).join(' | ')}`);
}
const only = process.argv[3]?.split(','); // some parts by name: node test/page.mjs http://127.0.0.1:8787 run,gate
await Promise.all([gate, dare, run, sounds, plain, duel].filter((f) => !only || only.includes(f.name)).map((f) => f().catch((e) => check(false, `${f.name}: ${e.message.split('\n')[0]}`))));
await browser.close(); console.log(fails.length ? `${fails.length} failed` : 'all passed'); process.exit(fails.length ? 1 : 0);
