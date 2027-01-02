// The shop's promises and the return loop's arithmetic. node test/money.mjs
import { makeShop, testProvider, nativeProvider, PRODUCTS, RULES, PACKS, COINS, LOOK_USD, coinPrice, lookProduct } from '../game/shop.js';
import { LOOKS, LIQUID, lookOf } from '../game/looks.js';
import { settle, again, wanted, warrantsFor, warrants, atLarge, soClose, rushHour, WANTED, PAINTS, DAYS, FRESH, seedFrom } from '../game/rewards.js';
import { newRun, step, seeded } from '../game/sim.js';
import { thumb } from '../game/driver.js';
const fails = [], check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) fails.push(what); };
const box = (v) => ({ v, get() { return this.v; }, set(x) { this.v = structuredClone(x); } });
const looks = [{ id: 'film', name: 'Film', line: '' }, { id: 'ink', name: 'Ink', line: '', shop: 'look.ink' }];
function rig({ yes = true, b = box(), pb = box() } = {}) {
  const w = { t: 1e6, day: '2027-01-04', yes, asked: [] };
  const p = testProvider({ box: pb, ask: async (k) => { w.asked.push(k); return w.yes; } });
  return Object.assign(w, { p, b, pb, shop: makeShop({ provider: p, box: b, looks, now: () => w.t, today: () => w.day }) });
}
const dead = (o = {}) => ({ mode: 'drive', cause: 'pod', t: 40, finished: false, ...o });

// ---- ads ----
{ const w = rig(); let shown = 0, at = [];
  for (let i = 1; i <= 60; i++) { w.t += 60; if (await w.shop.between(i)) { shown++; at.push(i); } }
  check(at[0] >= RULES.AD_FROM_RUN, `no ad between drives before drive ${RULES.AD_FROM_RUN} (first at ${at[0]})`);
  check(at.every((x, i) => !i || x - at[i - 1] >= RULES.AD_EVERY), 'at least three drives apart'); check(shown === RULES.AD_A_DAY, `and at most ${RULES.AD_A_DAY} a day (${shown})`);
  w.day = '2027-01-05'; w.t += 1e4; check(await w.shop.between(80), 'a new day starts the count again'); }
{ const w = rig(); check(!(await w.shop.between(20, { good: true })), 'never after a record or an unlock'); check(await w.shop.between(21), 'the next plain one may'); w.t += 60; check(!(await w.shop.between(30)), 'never within two minutes of the last'); }
{ const w = rig(); await w.shop.continueRun(); w.t += 60; check(!(await w.shop.between(20)), 'choosing to watch one also buys two quiet minutes'); }
{ const w = rig(); const s = w.shop; check(s.canContinue(dead(), 5), 'keep driving is offered after a crash');
  check(![dead({ mode: 'daily' }), dead({ mode: 'duel' }), dead({ revived: 1 }), dead({ t: 8 }), dead({ finished: true }), dead({ cause: null })].some((x) => s.canContinue(x, 5)) && !s.canContinue(dead(), 0), "not twice, not on today's road or a duel, not in the first drives, not for a short run");
  w.yes = false; check(!(await s.continueRun()), 'an ad closed early gives nothing'); }
{ const w = rig(); for (let i = 0; i < RULES.DOUBLE_A_DAY; i++) await w.shop.double(); check(!w.shop.canDouble() && !(await w.shop.double()), 'doubling: five a day'); }
{ const w = rig(); w.p.rewarded = async () => { throw 1; }; w.p.interstitial = async () => { throw 1; }; w.p.ready = () => false; check(!w.shop.canContinue(dead(), 5) && !(await w.shop.continueRun()) && !(await w.shop.between(20)), 'no signal: no offer, no ad, no error'); }
// ---- buying ----
{ const w = rig(); await w.shop.refresh(); check(w.shop.list().every((p) => /^\$\d+\.99$/.test(p.price) && !p.owned), 'every row has a price');
  w.yes = false; check((await w.shop.buy('noads')) === 'cancelled' && !w.shop.adFree(), 'backing out buys nothing'); w.yes = true;
  await w.shop.buy('noads'); w.asked = []; check(w.shop.adFree() && !(await w.shop.between(50)) && (await w.shop.continueRun()) && !w.asked.length, 'No ads: none between drives, and keep driving without watching'); check(!w.shop.owned('look.ink'), 'and no looks');
  await w.shop.buy('immunity'); check(w.shop.owned('look.ink') && w.shop.owned('look.not-made-yet'), 'Diplomatic immunity: every look, and ones not made yet');
  const again = rig({ pb: w.pb }); check(!again.shop.adFree(), 'a new phone starts with nothing'); const got = await again.shop.restore(); check(again.shop.adFree() && got.length === 2, 'and Restore brings it back');
  const kept = rig({ b: w.b }); check(kept.shop.owned('immunity'), 'owned survives a restart with no signal'); }
{ const w = rig(); check(w.shop.list().every((p) => p.price === null), 'no price is shown before the store gives one'); }
{ const l = { id: 'fancy', name: 'Fancy', line: '', shop: 'look.fancy', usd: 4.99, coins: 60000 }; check(lookProduct(l).usd === 4.99 && coinPrice(l) === PACKS[2].coins && PACKS[2].usd === 4.99, 'a premium look costs the same in coins as in money'); check(!LOOKS.some((x) => x.id === LIQUID.id) && lookOf('liquid').id === 'tour', 'Liquid is not for sale where it cannot run'); }
{ const u = (id) => PRODUCTS.find((x) => x.id === id).usd; check(u('noads') + LOOK_USD * 3 > u('immunity'), 'immunity really is cheaper than No ads and three looks'); }
{ const w = rig(); const s = w.shop; await s.refresh(); check(!s.list().some((p) => p.id === 'early') && (await s.buy('early')) === 'failed', "the early price isn't there until it's offered");
  check(!s.offer(7, { glad: true }) && !s.offer(9) && !s.offer(9, { glad: true, afterAd: true }) && s.offer(9, { glad: true })?.kind === 'early', 'it comes once, on a good ticket from drive 8'); const e = s.list().find((p) => p.id === 'early'); check(e.price === '$5.99' && e.usual === '$9.99' && e.left === RULES.EARLY_S, 'with the usual price beside it, which is what it costs after');
  w.t += RULES.EARLY_S - 60; check(s.earlyLeft() === 60, 'the countdown is the real one'); w.t += 61; w.day = '2027-01-06'; check(s.earlyLeft() === 0 && !s.list().some((p) => p.id === 'early') && (await s.buy('early')) === 'failed' && !s.offer(40, { glad: true }), 'and when it ends it is over'); }
{ const w = rig(); await w.shop.refresh(); w.shop.offer(9, { glad: true }); await w.shop.buy('early'); check(w.shop.owned('immunity') && w.shop.owned('look.ink') && !w.shop.earlyLeft(), 'the early price buys the same thing'); }
{ const w = rig(); await w.shop.refresh(); const o = []; for (let i = 6; i < 60; i += 3) { w.t += 200; if (await w.shop.between(i)) o.push(w.shop.offer(i, { afterAd: true })?.kind); } check(o[0] === undefined && o[1] === 'noads' && o.filter(Boolean).length === 1, 'No ads is offered after the second ad, and one offer a day is the most there is'); }
{ const w = rig(); const s = w.shop; check(!s.canTry(looks[0]) && s.canTry(looks[1]) && (await s.startTry(looks[1])) && s.trying().look === 'ink', 'a look for sale can be tried'); check(!s.tried() && !s.tried(), 'quiet while it lasts'); const l = s.tried(); check(s.trying() === null && l?.id === 'ink', 'for three drives'); await s.refresh(); check(s.offer(5, { tried: l })?.kind === 'look' && s.offer(5, { tried: l })?.id === 'look.ink', 'then asks if you want to keep it, even if today had its offer'); await s.buy('look.ink'); check(!s.offer(5, { tried: l }), 'but not once you own it'); check(!s.canDouble(2) && s.canDouble(3), 'no ad on the first two tickets'); }

{ let owns = [], change; const calls = [], n = { shop: { products: async (ids) => ids.map((id) => ({ id, price: '3,99 €' })), buy: async (id) => { calls.push(id); return 'pending'; }, owned: async () => owns, restore: async () => { throw 1; }, onChange: (f) => { change = f; } }, ads: { ready: () => false, rewarded: async () => false, interstitial: async () => true } };
  const s = makeShop({ provider: nativeProvider(n), box: box(), looks, today: () => '2027-01-04' }); await s.refresh();
  check(s.list()[0].price === '3,99 €' && !s.test, "in the app: the store's own price text"); check((await s.buy('noads')) === 'pending' && !s.adFree() && calls[0] === 'wrongway.noads', 'waiting for a parent is not bought yet'); owns = ['wrongway.noads']; await change(); check(s.adFree(), 'and is, once they say yes');
  owns = []; await s.refresh(); check(s.adFree() && (await s.restore()).length === 0, 'an empty answer or an error never takes a purchase away'); }

// ---- coins ----
{ const w = rig(), s = w.shop, duck = { id: 'topper.duck', slot: 'topper', tier: 1 }, hat = { id: 'topper.hat', slot: 'topper', tier: 2 }; await s.refresh(); s.seed(400); s.seed(9000); check(s.coins() === 400, 'a phone from before coins is given some, once');
  check(!s.spend(duck) && s.coins() === 400, "you can't spend what you haven't got"); check(s.earn({ wrecks: 900, warrants: 1 }) === 900 + COINS.warrant && s.coins() === 1600, 'a coin a wreck, and a warrant pays'); check(s.spend(duck) && s.coins() === 1600 - COINS.tier[1] && s.worn().topper === duck.id && !s.spend(duck) && s.coins() === 100, 'buying takes the price once and puts it on');
  s.wear(hat); check(s.worn().topper === duck.id, "you can't wear what you don't own"); s.wear(duck); check(!s.worn().topper, 'a second tap takes it off');
  for (let i = 0; i < COINS.ADS_A_DAY; i++) await s.watchForCoins(); check(s.coins() === 100 + COINS.ad * COINS.ADS_A_DAY && !(await s.watchForCoins()) && s.coinAds() === 0, 'ads for coins: five a day'); w.yes = false; w.day = '2027-01-06'; const h = s.coins(); check(!(await s.watchForCoins()) && s.coins() === h, 'closed early pays nothing'); w.yes = true;
  await s.buyPack('coins.35000'); check(s.coins() === h + 35000, 'a pack puts in exactly what it says'); await s.buyPack('coins.35000'); check(s.coins() === h + 70000, 'and can be bought again'); check(s.spend(looks[1]) && s.owned('look.ink') && s.coins() === h + 70000 - COINS.look, 'a full look can be bought with coins'); await s.buy('immunity'); check(s.earn({ wrecks: 10 }) === 20 && !s.has(hat) && !s.owned('coins.10000'), 'immunity: double coins, and extras still to collect'); }
{ // the app dies between paying and the coins going in, or the store forgets it was told
  let left = [{ sku: PACKS[0].sku, tx: 'a' }], tell = false; const b = box(), p = { ready: () => false, products: async () => [], owned: async () => [], restore: async () => [], buy: async () => 'bought', collect: async () => left, finish: async (tx) => { if (!tell) throw 1; left = left.filter((x) => x.tx !== tx); } }, make = () => makeShop({ provider: p, box: b, looks, today: () => '2027-01-04' });
  let s = make(); await s.refresh(); check(s.coins() === 10000, 'paid for but never handed over: there at the next launch'); await s.refresh(); s = make(); await s.refresh(); check(s.coins() === 10000 && left.length === 1, 'and only once, however often the store asks'); tell = true; await Promise.all([s.refresh(), s.refresh()]); check(s.coins() === 10000 && !left.length, 'until the store has heard'); }
check(PACKS.every((p, i) => !i || p.coins / p.usd > PACKS[i - 1].coins / PACKS[i - 1].usd) && COINS.look / PACKS[1].coins * PACKS[1].usd === LOOK_USD, 'bigger packs never cost more a coin, and a look costs the same either way');

// ---- the return loop ----
const run = (o = {}) => ({ mode: 'drive', pay: 0, wrecks: 0, flinches: 0, shaves: 0, bestPile: 0, bestChain: 0, burns: 0, wallsDown: 0, t: 1, byKind: {}, ...o });
const fresh = () => structuredClone(FRESH), day = (i) => new Date(Date.UTC(2027, 0, 4 + i)).toISOString().slice(0, 10);
check(WANTED.every((l, i) => !i || l.at > WANTED[i - 1].at) && WANTED.every((l) => !l.paint || PAINTS.some((p) => p.id === l.paint)) && DAYS.every(([, p]) => PAINTS.some((x) => x.id === p)), 'levels rise, and every paint named exists');
{ const seen = new Set(); let ok = true, prev = []; for (let i = 0; i < 56; i++) { const w = warrantsFor(day(i)).map((x) => x.id); if (w.some((x) => prev.includes(x))) ok = false; w.forEach((x) => seen.add(x)); prev = w; } check(ok && seen.size === 24, `warrants: no repeats two days running, all ${seen.size} come round`); }
{ const r = fresh(), o = settle(r, run({ pay: 8.4e6 }), day(0)); check(o.to.n >= 4 && o.levels.length === o.to.n - 1 && r.paints.includes('mint') && r.paints.includes('violet'), 'one big run can pass several levels and gets every paint on the way'); const t = r.total; again(r, run({ pay: 6e6 }), day(0)); check(r.total === t + 6e6, 'double adds exactly the run'); }
{ const r = fresh(); for (let i = 0; i < 3; i++) settle(r, run({ mode: 'daily' }), day(i)); check(r.days === 3 && r.paints.includes('day3'), 'three days at large brings a paint'); settle(r, run({ mode: 'daily' }), day(2)); check(r.days === 3, 'a second go the same day counts once');
  check(atLarge(r, day(4)).alive === 'yes', 'one missed day is forgiven'); const o = settle(r, run({ mode: 'daily' }), day(4)); check(r.days === 4 && o.pardoned, 'and says so'); check(atLarge(r, day(6)).alive === 'no', 'a second in the same week is not'); settle(r, run({ mode: 'daily' }), day(7)); check(r.days === 1 && r.bestDays === 4 && r.paints.includes('day3'), 'the count starts over, the paint stays'); settle(r, run({ mode: 'daily' }), day(3)); check(r.days === 1 && r.lastDay === day(7), 'a clock set back changes nothing'); }
{ const book = (pay, best, charges = {}) => { const save = { best, charges, rewards: fresh() }, s = run({ pay }); settle(save.rewards, s, day(0)); return soClose(s, save); };
  check(book(9e5, 1e6) === '$100,000 short of your worst', 'so close: the true number'); check(book(1e5, 1e6) === null, 'and silence when nothing was close'); check(book(1e5, 1e6, { wrongway: 1, menacing: 1, pile3: 1 }) === 'One more charge: The Ice Cream Van', 'one charge from a car'); }
{ const r = fresh(), sat = day(5); settle(r, run({ pay: 1e6 }), sat); check(rushHour(sat) && rushHour(day(6)) && !rushHour(day(4)) && r.total === 2e6, 'rush hour: Saturday and Sunday count twice'); }
check(seedFrom(12e6).paints.length === 3, 'someone who has played already keeps what it was worth');

// ---- does it pace? bots play ten drives a day (one of them today's road) for five weeks ----
for (const [name, o, lo, hi] of [['casual', { react: 0.3, jit: 13 }, 18, 60], ['good', { react: 0.18, jit: 7 }, 8, 40]]) {
  const pool = []; for (let i = 0; i < 80; i++) { const s = newRun({ seed: 31 + i * 97 }), b = thumb({ ...o, rnd: seeded(i + 1) }); while (!s.over && !s.home && s.t < 400) { b(s); step(s, 1 / 120); s.events.length = 0; } pool.push(s); }
  const r = fresh(), rnd = seeded(5), at = {}; let done = 0, first = 0, near = 0, runs = 0;
  for (let d = 0; d < 70; d++) for (let i = 0; i < 10; i++) { const s = { ...pool[Math.floor(rnd() * pool.length)], mode: i ? 'drive' : 'daily' }, x = settle(r, s, day(d)); runs++; done += x.warrants.length; near += !!soClose(s, { best: Math.max(...pool.map((p) => p.pay)), charges: {}, rewards: r }); if (d === 0) first = x.to.n; at[x.to.n] ??= d + 1; }
  const top = at[WANTED.length]; console.log(`     ${name}: level ${first} after day one, top on day ${top}, ${(done / 70).toFixed(1)} warrants a day, a "so close" on ${Math.round(near / runs * 100)}% of tickets`);
  check(top >= lo && top <= hi, `${name}: the last level takes ${lo} to ${hi} days`); check(done / 70 > 1 && first >= 4, `${name}: something every day`);
}
process.exit(fails.length ? 1 : 0);
