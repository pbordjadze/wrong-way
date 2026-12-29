// Plays the real page in headless Chromium against `wrangler dev` (or any URL): the password gate, an Endless run,
// a race against the voice, and an online race between two phones in one room.
//   npx wrangler dev   (with WW_PASSWORD in .dev.vars)   then   node test/page.mjs [base-url] [screenshot-dir]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'); // the preinstalled one, found through NODE_PATH

const BASE = (process.argv[2] || 'http://127.0.0.1:8787').replace(/\/$/, '') + '/wrong-way/';
const SHOTS = process.argv[3] || null;
import { readFileSync } from 'node:fs';
// the password: WW_PASSWORD in the environment, or the one wrangler dev uses from .dev.vars (git-ignored)
const PASSWORD = process.env.WW_PASSWORD || (() => { try { return readFileSync('.dev.vars', 'utf8').match(/^WW_PASSWORD=(.*)$/m)[1].trim(); } catch { return ''; } })();
if (!PASSWORD) { console.error('Set WW_PASSWORD (or put WW_PASSWORD=... in .dev.vars)'); process.exit(2); }
const phone = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true };
const fails = [];
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) fails.push(what); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch();
async function phonePage(who) {
  const ctx = await browser.newContext(phone);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(BASE);
  await page.fill('input[name=password]', PASSWORD);
  await Promise.all([page.waitForNavigation(), page.click('button[type=submit]')]);
  await page.evaluate((w) => { const k = 'wrongway.v1'; const p = JSON.parse(localStorage.getItem(k) || '{}'); p.settings = { ...(p.settings || {}), who: w, sound: false }; localStorage.setItem(k, JSON.stringify(p)); }, who);
  await page.reload();
  errors.length = 0; // the password page's own 401 isn't an error
  return { page, errors, ctx };
}
// steer like a nervous thumb: sweep side to side
async function wiggle(page, ms) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const x = 60 + Math.abs(Math.sin((Date.now() - t0) / 700)) * 270;
    await page.mouse.move(x, 700); await wait(50);
  }
}

// the gate
{
  const ctx = await browser.newContext(phone), page = await ctx.newPage();
  const r = await page.goto(BASE);
  check(r.status() === 401 && (await page.locator('input[name=password]').count()) === 1, 'signed out: the password page (401)');
  const js = await page.request.get(BASE + 'game/main.js');
  check(js.status() === 404, 'signed out: game files are a 404');
  await page.fill('input[name=password]', 'wrong-guess');
  await Promise.all([page.waitForNavigation(), page.click('button[type=submit]')]);
  check(await page.locator('.wrong').isVisible(), 'wrong password says so');
  await ctx.close();
}

// endless
{
  const { page, errors } = await phonePage('paul');
  check(await page.locator('#home').isVisible(), 'signed in: home screen');
  await page.click('[data-mode=endless]');
  await page.mouse.move(195, 700);
  await wiggle(page, 9000);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/endless.png` });
  await page.waitForSelector('#end:not([hidden])', { timeout: 120000 }).catch(() => {});
  check(await page.locator('#end').isVisible(), 'endless: a run ends with the end screen');
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/end.png` });
  const best = await page.evaluate(() => JSON.parse(localStorage.getItem('wrongway.v1')).best);
  check(best > 0, `endless: best saved on the phone (${best} m)`);
  // share on: one run lands in the log
  await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('wrongway.v1')); p.settings.share = true; localStorage.setItem('wrongway.v1', JSON.stringify(p)); });
  await page.reload(); await page.click('[data-mode=endless]'); await page.mouse.move(10, 700);
  await page.waitForSelector('#end:not([hidden])', { timeout: 120000 });
  await wait(500);
  const runs = await page.evaluate(() => fetch('runs').then((r) => r.json()));
  check(Array.isArray(runs) && runs.length > 0 && !('who' in runs[0]), `run log: ${runs.length} anonymous run(s) stored`);
  check(errors.length === 0, 'endless: no page errors ' + errors.join(' | '));
}

// an app on the phone: manifest and icons load signed out, the version shows, a new deploy reloads the page between runs
{
  const { page, ctx } = await phonePage('paul');
  const m = await page.evaluate(() => fetch(document.querySelector('link[rel=manifest]').href).then((r) => r.json()));
  check(m.display === 'fullscreen' && m.start_url === '/wrong-way/' && m.icons.length >= 2, 'home screen: manifest says full screen, starts at /wrong-way/');
  const signedOut = await browser.newContext();
  const icon = await signedOut.request.get(BASE + 'icons/icon-180.png');
  check(icon.status() === 200 && icon.headers()['content-type'] === 'image/png', 'home screen: icon loads without the password');
  await signedOut.close();
  const shown = await page.locator('#version').textContent();
  check(/^version \d+ · [0-9a-f]{8}$/.test(shown), `version on the home screen: "${shown}"`);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/home.png` });
  await page.route('**/wrong-way/version', (r) => r.fulfill({ body: 'deadbeef', contentType: 'text/plain' }));
  const reloaded = page.waitForEvent('load', { timeout: 10000 }).then(() => true).catch(() => false);
  await page.click('#open-settings'); await page.click('#close-settings'); // back on home: it checks for a new version
  check(await reloaded, 'a new deploy: the home screen reloads into it');
  await ctx.close();
}

// leaving the browser silences the game; coming back brings the sound back, unless it's switched off
{
  const { page, errors, ctx } = await phonePage('paul');
  await page.addInitScript(() => {
    const AC = window.AudioContext; window.AudioContext = class extends AC { constructor() { super(); window.testAc = this; } };
    let hidden = false; Object.defineProperty(document, 'hidden', { get: () => hidden });
    window.setHidden = (h) => { hidden = h; document.dispatchEvent(new Event('visibilitychange')); };
  });
  await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('wrongway.v1')); p.settings.sound = true; localStorage.setItem('wrongway.v1', JSON.stringify(p)); });
  await page.reload();
  const moving = async () => { const t = await page.evaluate(() => window.testAc.currentTime); await wait(400); return (await page.evaluate(() => window.testAc.currentTime)) > t; };
  await page.click('[data-mode=endless]'); await wait(800);
  check(await moving(), 'sound: plays in a run');
  await page.evaluate(() => window.setHidden(true)); await wait(300);
  check(!(await moving()), 'sound: silent once the browser is left');
  await page.evaluate(() => window.setHidden(false)); await wait(1200);
  check(await moving(), 'sound: back on return');
  await page.evaluate(() => { window.setHidden(true); window.setHidden(false); window.setHidden(true); }); await wait(1200);
  check(!(await moving()), 'sound: a quick peek and away again stays silent');
  await page.evaluate(() => { window.setHidden(false); }); await wait(1200);
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide'))); await wait(300);
  check(!(await moving()), 'sound: silent when the page is closed');
  await page.evaluate(() => document.getElementById('set-sound').click()); // off
  await page.evaluate(() => { window.setHidden(true); window.setHidden(false); }); await wait(1200);
  check(!(await moving()), 'sound: switched off stays off on return');
  check(errors.length === 0, 'sound: no page errors ' + errors.join(' | '));
  await ctx.close();
}

// race the voice
{
  const { page, errors } = await phonePage('paul');
  await page.click('[data-mode=cpu]');
  await wait(3500);
  await wiggle(page, 6000);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/cpu.png` });
  check(errors.length === 0, 'race the voice: no page errors ' + errors.join(' | '));
}

// race a friend: two phones, one room
{
  const a = await phonePage('paul'), b = await phonePage('wicked');
  await a.page.click('[data-mode=online]'); await b.page.click('[data-mode=online]');
  await a.page.waitForFunction(() => !document.getElementById('lobby-go').disabled, null, { timeout: 15000 }).catch(() => {});
  check(!(await a.page.locator('#lobby-go').isDisabled()), 'online: both phones in the room');
  await a.page.click('#lobby-go');
  await wait(3800);
  check(await b.page.locator('#quit').isVisible(), 'online: the friend\'s phone started too');
  await Promise.all([wiggle(a.page, 5000), wiggle(b.page, 5000)]);
  if (SHOTS) { await a.page.screenshot({ path: `${SHOTS}/online-paul.png` }); await b.page.screenshot({ path: `${SHOTS}/online-wicked.png` }); }
  check(a.errors.length === 0 && b.errors.length === 0, 'online: no page errors ' + a.errors.concat(b.errors).join(' | '));
}

await browser.close();
console.log(fails.length ? `${fails.length} failed` : 'all passed');
process.exit(fails.length ? 1 : 0);
