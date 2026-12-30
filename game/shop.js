// What's for sale, what's owned, and when an ad may play. No DOM. The game asks makeShop(); only a provider knows
// about a store or an ad network. MONEY.md says why each number is what it is.
//
// provider: { test, products(all), buy(sku), restore(), owned(), ready(kind), rewarded(placement), interstitial(), onChange(fn) }
//   products(the list below) -> [{ sku, price }], prices as the store words them ("$3.99", "3,99 €"). buy() -> 'bought' | 'cancelled' |
//   'pending' | 'failed'. restore() and owned() -> [sku], the first after asking the store. rewarded() -> true only if the ad was watched through. ready(), rewarded()
//   and interstitial() never throw or hang: no ad is false.

// Everything is bought once and kept. No currency, nothing random, nothing that makes you drive better.
export const PRODUCTS = [
  // the same thing as immunity, at the price a new player gets for two days, once. Shown only while that's true.
  { id: 'early', gives: 'immunity', sku: 'wrongway.immunity.early', usd: 4.99, name: 'Diplomatic immunity', line: 'No ads. Every look, including new ones. Bought once, yours for good.' },
  { id: 'immunity', sku: 'wrongway.immunity', usd: 7.99, name: 'Diplomatic immunity', line: 'No ads. Every look, including new ones. Bought once, yours for good.' },
  { id: 'noads', sku: 'wrongway.noads', usd: 3.99, name: 'No ads', line: 'Nothing between drives. Keep driving, and count one twice, without watching anything.' },
]; // and one per look with a `shop` id: see lookProduct
export const LOOK_USD = 1.99;
export const lookProduct = (look) => ({ id: look.shop, sku: `wrongway.${look.shop.replace(/[^a-z0-9]+/g, '.')}`, usd: LOOK_USD, name: look.name, line: look.line, look: look.id });

export const RULES = {
  CONTINUE_MIN_S: 15,     // a run shorter than this isn't worth an offer; Again is quicker
  CONTINUE_FROM_RUN: 3,   // the first two runs end the plain way, so the game is understood first
  DOUBLE_FROM_RUN: 3,     // the first two tickets have no ad on them at all
  DOUBLE_A_DAY: 5,
  TRY_DRIVES: 3,          // drives in a look you don't own, for one watched ad
  AD_FROM_RUN: 6,         // no ad between runs before this many finished runs
  AD_EVERY: 3,            // finished runs between two of them
  AD_GAP_S: 120,          // seconds since any ad, a watched one included
  AD_A_DAY: 15,
  EARLY_FROM_RUN: 8,      // the early price starts here, on a ticket with anything new on it, and lasts
  EARLY_S: 48 * 3600,     // this long. Then it's gone from this phone for good
  NOADS_AFTER_ADS: 2,     // the No ads offer follows this ad between drives, and every fifth one after it
};
const fresh = () => ({ owned: [], day: '', ads: 0, allAds: 0, doubles: 0, lastAd: 0, runsAtAd: 0, earlyAt: 0, trying: null, tries: 0, offered: '' });

// box: where it's remembered ({ get(), set(v) }). looks: LOOKS. now: seconds. today: 'YYYY-MM-DD'.
export function makeShop({ provider, box, looks = [], now = () => Date.now() / 1000, today }) {
  const m = { ...fresh(), ...box.get() }, keep = () => box.set(m);
  const all = [...PRODUCTS, ...looks.filter((l) => l.shop).map(lookProduct)], bySku = (sku) => all.find((p) => p.sku === sku);
  let price = {}, busy = false;
  const roll = () => { const d = today(); if (m.day !== d) { m.day = d; m.ads = 0; m.doubles = 0; } };
  const own = (id) => { const g = all.find((p) => p.id === id)?.gives || id; if (!m.owned.includes(g)) { m.owned.push(g); keep(); } };
  const has = (id) => m.owned.includes(id);
  const earlyLeft = () => (has('immunity') || !m.earlyAt ? 0 : Math.max(0, m.earlyAt + RULES.EARLY_S - now()));
  const adFree = () => has('immunity') || has('noads');
  const watch = async (placement) => { // free for anyone who paid to be rid of ads
    if (adFree()) return true;
    if (busy) return false; busy = true;
    try { const ok = (await provider.rewarded(placement)) === true; if (ok) { m.lastAd = now(); keep(); } return ok; } catch { return false; } finally { busy = false; }
  };
  // what the store says is owned is added, never taken away: an empty answer may only mean no signal
  const sync = async (ask) => { const got = []; try { for (const sku of await ask()) { const p = bySku(sku); if (p) { own(p.id); got.push(p); } } } catch {} return got; };
  provider.onChange?.(() => sync(provider.owned)); // a parent's approval, or a purchase made on another phone
  const canWatch = (placement) => adFree() || (!busy && !!provider.ready('rewarded'));
  return {
    test: !!provider.test,
    // at launch, and when the shop opens: prices, and what this store account owns
    async refresh() {
      try { for (const p of await provider.products(all)) price[p.sku] = p.price; } catch {}
      await sync(provider.owned);
    },
    // price is null until the store has answered: show the row as unavailable then, never a guess
    list: () => all.filter((p) => (p.id === 'early' ? earlyLeft() > 0 : true)).map((p) => ({ ...p, price: price[p.sku] ?? null, owned: has(p.gives || p.id) || has('immunity'), ...(p.id === 'early' ? { left: earlyLeft(), usual: price['wrongway.immunity'] ?? null } : {}) })),
    owned: (id) => has(id) || has('immunity'),
    adFree,
    async buy(id) { const p = all.find((x) => x.id === id); if (!p || busy || (id === 'early' && !earlyLeft())) return 'failed'; busy = true; try { const r = await provider.buy(p.sku); if (r === 'bought') own(id); return r; } catch { return 'failed'; } finally { busy = false; } },
    restore: () => sync(provider.restore), // -> the products found, [] if none

    // Keep driving: once a run. Never on today's road or in a duel, where everyone gets the same chance.
    canContinue: (s, runs) => s.mode === 'drive' && !!s.cause && !s.finished && !s.revived && s.t >= RULES.CONTINUE_MIN_S && runs >= RULES.CONTINUE_FROM_RUN - 1 && canWatch('continue'),
    continueRun: () => watch('continue'),
    // Double this ticket's wanted progress. Not the score, not a best.
    canDouble: (runs = Infinity) => { roll(); return runs >= RULES.DOUBLE_FROM_RUN && m.doubles < RULES.DOUBLE_A_DAY && canWatch('double'); },
    async double() { roll(); if (m.doubles >= RULES.DOUBLE_A_DAY || !(await watch('double'))) return false; m.doubles++; keep(); return true; },

    // Drive a few times in a look you don't own. startTry() then runs down with tried(), once per
    // finished run, which returns the look on the drive that used up the last one.
    canTry: (look) => !!look.shop && !has(look.shop) && !has('immunity') && canWatch('try'),
    async startTry(look) { if (!(await watch('try'))) return false; m.trying = look.id; m.tries = RULES.TRY_DRIVES; keep(); return true; },
    trying: () => (m.tries > 0 ? { look: m.trying, left: m.tries } : null),
    tried() { if (!(m.tries > 0)) return null; const l = looks.find((x) => x.id === m.trying); m.tries--; if (!m.tries) m.trying = null; keep(); return !m.tries && l?.shop && !has(l.shop) && !has('immunity') ? l : null; },

    // One offer to put up as a panel after a ticket, or null. At most one a day, and only where it makes sense:
    // { kind: 'early', left } on a ticket with anything new on it (glad), never straight after an ad, or { kind: 'noads' }
    // straight after an ad between drives. The end of a try they asked for is the exception: { kind: 'look', id } always comes.
    offer(runs, { glad = false, afterAd = false, tried = null } = {}) {
      roll(); if (tried && !has(tried.shop) && !has('immunity') && price[lookProduct(tried).sku]) { m.offered = m.day; keep(); return { kind: 'look', id: tried.shop, look: tried.id }; }
      if (has('immunity') || m.offered === m.day) return null;
      const say = (o) => { m.offered = m.day; keep(); return o; };
      if (glad && !afterAd && runs >= RULES.EARLY_FROM_RUN && !m.earlyAt && price['wrongway.immunity.early'] && price['wrongway.immunity']) { m.earlyAt = now(); return say({ kind: 'early', left: RULES.EARLY_S }); }
      if (afterAd && !has('noads') && price['wrongway.noads'] && m.allAds >= RULES.NOADS_AFTER_ADS && (m.allAds - RULES.NOADS_AFTER_ADS) % 5 === 0) return say({ kind: 'noads' });
      return null;
    },
    earlyLeft, // seconds left on the early price, 0 when there is none: a true countdown, safe to show

    // Call when a player leaves a ticket. good: the run gave them something to be pleased about, so leave it alone.
    async between(runs, { good = false } = {}) {
      roll();
      if (adFree() || busy || good || runs < RULES.AD_FROM_RUN || runs - m.runsAtAd < RULES.AD_EVERY || now() - m.lastAd < RULES.AD_GAP_S || m.ads >= RULES.AD_A_DAY) return false;
      busy = true;
      try { if (!(await provider.interstitial())) return false; m.lastAd = now(); m.runsAtAd = runs; m.ads++; m.allAds++; keep(); return true; } catch { return false; } finally { busy = false; }
    },
  };
}

// The web build's provider. It charges nothing and says so. ask(kind, text) -> Promise<boolean> puts up the panel:
// 'buy' asks yes or no, 'ad' stands in for an ad and resolves true when it has run its course.
export function testProvider({ ask, box }) {
  const have = new Set(box.get() || []);
  let skus = [];
  return {
    test: true,
    products: async (all) => (skus = all).map((p) => ({ sku: p.sku, price: `$${p.usd.toFixed(2)}` })),
    async buy(sku) { const p = skus.find((x) => x.sku === sku); if (!(await ask('buy', `Test shop: ${p?.name || sku}. Nothing is charged.`))) return 'cancelled'; have.add(sku); box.set([...have]); return 'bought'; },
    restore: async () => [...have], owned: async () => [...have], ready: () => true,
    rewarded: (placement) => ask('ad', ({ continue: 'Test ad. Then you keep driving.', double: 'Test ad. Then your damages count twice.', try: 'Test ad. Then three drives in this look.' })[placement]),
    interstitial: () => ask('ad', 'Test ad. The real one goes here.'),
  };
}

// The app's provider: the wrapper puts wwNative on the page, and it talks to the App Store, Google Play and the ad network.
export const nativeProvider = ({ shop, ads }) => ({
  test: false,
  products: async (all) => (await shop.products(all.map((p) => p.sku))).map((p) => ({ sku: p.id, price: p.price })),
  buy: (sku) => shop.buy(sku), owned: () => shop.owned(), restore: () => shop.restore(), onChange: (fn) => shop.onChange?.(fn),
  ready: (kind) => ads.ready(kind), rewarded: async () => (await ads.rewarded()) === true, interstitial: async () => (await ads.interstitial()) === true,
});
