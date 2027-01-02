// The screens you read rather than drive: garage, rap sheet, shop, and the panels that ask you something.
import { CARS } from './tune.js';
import { LOOKS, lookOf } from './looks.js';
import { save, keep, today, count, unlocked } from './save.js';
import { CHARGES } from './charges.js';
import { EXTRAS, SLOTS } from './extras.js';
import { makeShop, testProvider, nativeProvider, coinPrice, COINS } from './shop.js';
import { wanted, warrants, atLarge, rushHour, seedFrom, PAINTS, DAYS, WANTED } from './rewards.js';
import { SCENES } from './scenes.js';
import { native } from './phone.js';
import { sound } from './sound.js';
import { WEB } from './web.js';

const $ = (id) => document.getElementById(id);
// mk('b', 'text', 'class', parent, { onclick }): every string is set as text, never as HTML
export function mk(tag, text, cls, to, more) { const n = document.createElement(tag); if (text !== undefined && text !== null) n.textContent = text; if (cls) n.className = cls; Object.assign(n, tag === 'button' ? { type: 'button' } : {}, more); to?.append(n); return n; }
const press = (f) => () => { sound.start(); sound.click(); f(); };

// ---- the panel: one question at a time, over whatever is on screen ----
let closing = null;
export function panel(fill) {
  closing?.(false);
  return new Promise((ok) => { const el = $('ask'), box = $('ask-box'); box.textContent = ''; el.hidden = false; let end = () => {}; closing = (v) => { closing = null; end(); el.hidden = true; ok(v); }; end = fill(box, (v) => closing?.(v)) || end; });
}
export const closePanel = () => { if (!closing) return false; closing(false); return true; };
function ask(kind, text) { // the test shop's two panels. In the app, the store and the ad network bring their own
  if (kind === 'buy') return panel((box, done) => { mk('h2', 'Test', '', box); mk('p', text, '', box); mk('button', 'Pretend to buy', 'go', box, { onclick: press(() => done(true)) }); mk('button', 'Cancel', 'btn', box, { onclick: press(() => done(false)) }); });
  return panel((box, done) => {
    mk('h2', 'Test ad', '', box); mk('p', text, '', box); const card = mk('div', null, 'fake', box); mk('b', 'Courteous', '', card); mk('span', 'Sit back. You were never needed.', '', card); const left = mk('p', '3', 'count', box); mk('button', 'Close early', 'btn', box, { onclick: press(() => done(false)) });
    let n = 3; const t = setInterval(() => { if (--n) left.textContent = n; else done(true); }, 1000); return () => clearInterval(t);
  });
}

// ---- the shop, and what you're wearing ----
save.rewards ??= seedFrom(save.pay);
const box = (k) => ({ get: () => save[k], set: (v) => { save[k] = v; keep(); } });
export const shop = makeShop({ provider: native ? nativeProvider(native) : testProvider({ ask, box: box('testShop') }), box: box('shop'), looks: LOOKS, today });
shop.seed(Math.min(5000, save.wrecks)); // cars wrecked before there were coins
export const mayWear = (l) => WEB || (l.shop ? shop.owned(l.shop) : count() >= (l.need || 0));
export const lookNow = () => { const t = shop.trying(); if (!WEB && t && LOOKS.some((l) => l.id === t.look)) return t.look; const l = lookOf(save.look); return mayWear(l) ? l.id : LOOKS[0].id; };
export const paintNow = () => WEB ? null : PAINTS.find((p) => p.id === save.rewards.paint && save.rewards.paints.includes(p.id))?.hex || null;
export const extrasNow = () => { const w = WEB ? {} : shop.worn(); return Object.fromEntries(SLOTS.map(({ id: k }) => [k, EXTRAS.some((x) => x.id === w[k]) ? w[k] : null])); };
const num = (n) => n.toLocaleString('en-US');
const clock = (s) => (s >= 3600 ? `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min` : `${Math.max(1, Math.ceil(s / 60))} min`);

// ctx: { look(), wear(id), show(name) }
export function makeMenus(ctx) {
  const picture = (to, L, car, paint, extras = extrasNow()) => { const cv = mk('canvas', null, '', to, { width: 186, height: 240 }); cv.draw = () => { if (!cv.isConnected) return; try { L.portrait(cv.getContext('2d'), car, 186, 240, paint, extras); } catch (e) { console.warn(e); } }; soon(cv); return cv; };
  const scene = (to, id) => mk('img', null, 'scene', to, { src: SCENES[id] || SCENES.tour, alt: '' });
  // an extra's picture: drawn once, when it first scrolls into view, and kept until you change look, car or paint
  let shots = {}, shotsOf = ''; 
  const line = []; // pictures wait their turn: only what a frame can spare, so an old phone stays smooth
  const some = () => { const t = performance.now(); while (line.length && performance.now() - t < 5) line.shift().draw(); if (line.length) requestAnimationFrame(some); };
  const soon = (cv) => { if (line.push(cv) === 1) requestAnimationFrame(some); };
  const eye = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { eye.unobserve(e.target); soon(e.target); } }, { rootMargin: '120px' });
  function shot(to, x) {
    const L = ctx.look(), car = save.car, paint = paintNow(), of = `${L.id} ${car} ${paint}`; if (of !== shotsOf) { shotsOf = of; shots = {}; }
    let cv = shots[x.id]; if (!cv) { cv = shots[x.id] = mk('canvas', null, '', null, { width: 252, height: 312 }); cv.draw = () => { if (shots[x.id] !== cv) return; try { const g = cv.getContext('2d'); const up = { trail: -46, lights: 40 }[x.slot]; if (up) g.transform(0.84, 0, 0, 0.84, 20, 25 + up); /* room for what's behind or ahead */ L.portrait(g, car, 252, 312, paint, { [x.slot]: x.id }); } catch (e) { console.warn(e); } }; eye.observe(cv); }
    to.append(cv);
  }
  let tab = 'cars', slot = SLOTS[0].id; // what the garage is open at

  async function buy(id, after) {
    const r = await shop.buy(id);
    if (r === 'bought') { const l = LOOKS.find((x) => x.shop === id); if (l) { save.look = l.id; keep(); } ctx.wear(lookNow()); }
    if (r === 'bought' && (id === 'immunity' || id === 'early')) await panel((b, done) => { mk('h2', "You're immune", '', b); mk('p', 'No more ads, every full look is yours, and every drive pays double coins. Pick a look in the Garage, under Looks.', '', b); mk('button', 'OK', 'go', b, { onclick: press(() => done(true)) }); });
    if (r === 'pending' || r === 'failed') await told(r);
    after?.(r);
  }
  const told = (r) => panel((b, done) => { mk('h2', r === 'pending' ? 'Waiting for a yes' : "That didn't go through", '', b); mk('p', r === 'pending' ? "It turns up here as soon as it's approved." : "You haven't been charged. Try again in a moment.", '', b); mk('button', 'OK', 'btn', b, { onclick: press(() => done(true)) }); });

  const wallet = () => { for (const e of document.querySelectorAll('[data-coins]')) e.textContent = num(shop.coins()); };
  // pay with coins: always asks, always says what's left, and says how far off you are when it's short
  async function pay(x, after) {
    const n = coinPrice(x), have = shop.coins(), short = n - have, p = short > 0 && shop.packs().find((q) => q.coins >= short && q.price), pic = (b) => (x.slot ? shot(b, x) : scene(b, x.id));
    const yes = await panel((b, done) => {
      mk('h2', x.name, '', b); pic(b); mk('p', short > 0 ? `${num(short)} coins to go. Every car you wreck is one.` : x.slot ? `${x.line} ${num(n)} coins, and you'd have ${num(have - n)} left.` : `${num(n)} coins. You'd have ${num(have - n)} left.`, '', b);
      if (short <= 0) mk('button', 'Get it', 'go', b, { onclick: press(() => done(true)) }); else if (short <= COINS.ad && shop.coinAds()) mk('button', shop.adFree() ? `Take ${COINS.ad} coins` : `Watch an ad for ${COINS.ad} coins`, 'btn', b, { onclick: press(() => done('ad')) }); else if (p) mk('button', `${num(p.coins)} coins for ${p.price}`, 'btn', b, { onclick: press(() => done(p.id)) });
      mk('button', 'Not now', 'btn', b, { onclick: press(() => done(false)) });
    });
    if (yes === true && shop.spend(x)) { if (!x.slot) { save.look = x.id; keep(); ctx.wear(x.id); } after(); } else if (yes) { if (yes === 'ad') await shop.watchForCoins(); else await pack(yes); after(); if (shop.coins() >= n) return pay(x, after); } else after(); // the panel borrowed the card's picture
  }
  async function pack(id) { const r = await shop.buyPack(id); wallet(); if (r === 'pending' || r === 'failed') await told(r); }

  function looks() { // the website's whole garage: every look, a tap to wear it
    const list = $('cars'); list.textContent = ''; list.className = 'list grow scroll looks';
    for (const l of LOOKS) { const on = lookNow() === l.id, b = mk('button', null, `car look${on ? ' on' : ''}`, list, { onclick: press(() => { save.look = l.id; keep(); ctx.wear(l.id); for (const x of list.children) { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); } }) }); b.setAttribute('aria-pressed', on); scene(b, l.id); mk('b', l.name, '', b); }
  }
  function garage() {
    if (WEB) return looks(); wallet();
    for (const b of document.querySelectorAll('[data-tab]')) b.setAttribute('aria-pressed', b.dataset.tab === tab);
    const list = $('cars'); list.textContent = ''; list.className = `list grow scroll${tab === 'paint' ? ' paints' : tab === 'extras' ? ' paints extras' : ''}`; const kinds = $('slots'); kinds.hidden = tab !== 'extras'; const L = ctx.look(), paint = paintNow();
    const row = (on, ok, pic, name, line, onclick) => { const b = mk('button', null, `car${on ? ' on' : ''}${ok ? '' : ' no'}`, list, { onclick: press(onclick), disabled: !ok }); pic(b); const t = mk('div', null, '', b); mk('b', name, '', t); mk('span', line, '', t); return b; };
    if (tab === 'cars') for (const c of CARS) { const ok = unlocked(c), n = c.need - count(); row(save.car === c.id, ok, (b) => picture(b, L, c.id, ok ? paint : null), c.name, ok ? c.line : `${n} more charge${n === 1 ? '' : 's'} on your rap sheet`, () => { save.car = c.id; keep(); garage(); }); }
    if (tab === 'paint') {
      const r = save.rewards, how = (p) => { const d = DAYS.find(([, id]) => id === p.id); if (d) return `${d[0]} days at large`; const at = PAINT_LEVEL[p.id]; return at ? `Wanted level ${at}` : ''; };
      for (const p of PAINTS) { const ok = r.paints.includes(p.id); const b = row(r.paint === p.id, ok, (x) => picture(x, L, save.car, p.hex), p.name, ok ? '' : how(p), () => { r.paint = p.id; keep(); garage(); }); b.classList.add('paint'); }
    }
    if (tab === 'extras') {
      const w = extrasNow();
      if (!kinds.firstChild) for (const k of SLOTS) mk('button', k.short, '', kinds, { ariaLabel: k.name, onclick: press(() => { slot = k.id; garage(); list.scrollTop = 0; }) });
      SLOTS.forEach((k, i) => kinds.children[i].setAttribute('aria-pressed', k.id === slot));
      for (const x of EXTRAS.filter((e) => e.slot === slot).sort((a, b) => a.tier - b.tier)) {
        const own = shop.has(x), on = w[slot] === x.id, b = mk('button', null, `car paint${on ? ' on' : ''}`, list, { onclick: press(() => { if (own) { shop.wear(x); garage(); } else pay(x, garage); }) });
        shot(b, x); mk('b', x.name, '', b); if (own) mk('span', on ? 'On' : 'Yours', '', b); else mk('span', num(coinPrice(x)), `coin${shop.coins() < coinPrice(x) ? ' short' : ''}`, b);
      }
    }
    if (tab === 'looks') for (const l of LOOKS) {
      const ok = mayWear(l), t = shop.trying(), trying = t?.look === l.id, on = lookNow() === l.id, d = mk('div', null, `car look${on ? ' on' : ''}`, list);
      scene(d, l.id); const x = mk('div', null, '', d); mk('b', l.name, '', x); mk('span', trying ? `Trying it. ${t.left} more drive${t.left === 1 ? '' : 's'}.` : l.line, '', x); const acts = mk('div', null, 'acts', x);
      if (ok && !on) mk('button', 'Use', 'btn', acts, { onclick: press(() => { save.look = l.id; keep(); ctx.wear(l.id); garage(); }) });
      if (!ok && l.need) { const n = l.need - count(); mk('small', `${n} more charge${n === 1 ? '' : 's'} on your rap sheet`, '', acts); }
      if (!ok && l.shop) {
        const p = shop.list().find((q) => q.id === l.shop); mk('button', p?.price || 'Not available', 'btn buy', acts, { disabled: !p?.price, onclick: press(() => buy(l.shop, garage)) }); mk('span', num(coinPrice(l)), 'coin', mk('button', null, 'btn', acts, { onclick: press(() => pay(l, garage)) }));
        if (!trying && shop.canTry(l)) mk('button', shop.adFree() ? 'Try it' : 'Try it: watch an ad', 'btn', acts, { onclick: press(async () => { if (await shop.startTry(l)) ctx.wear(l.id); garage(); }) });
      }
    }
  }
  for (const b of document.querySelectorAll('[data-tab]')) b.onclick = press(() => { tab = b.dataset.tab; garage(); $('cars').scrollTop = 0; }); $('garage-coins').onclick = press(() => ctx.show('shop'));

  function sheet() {
    const r = save.rewards, w = wanted(r.total), day = today(), a = atLarge(r, day), list = $('charges'); list.textContent = '';
    const top = mk('section', null, 'wanted', list); mk('small', `Wanted level ${w.n}`, '', top); mk('h3', w.name, '', top); bar(top, w.k); mk('p', w.next ? `$${w.left.toLocaleString('en-US')} of damage to go. Next: ${w.next.name}${w.next.paint ? ', and a new paint' : ''}.` : 'There is nothing left to be wanted for.', '', top);
    if (rushHour(day)) mk('p', 'Rush hour: this weekend, all damage counts twice towards it.', 'gold', top);
    const t = mk('section', null, '', list); mk('h3', "Today's warrants", '', t);
    for (const x of warrants(r, day)) { const d = mk('div', null, `warrant${x.done ? ' done' : ''}`, t); mk('b', x.text, '', d); if (x.done) mk('span', `+${COINS.warrant} coins`, '', d); else bar(d, x.have / x.need); }
    const g = mk('section', null, '', list); mk('h3', `${a.days} day${a.days === 1 ? '' : 's'} at large`, '', g); mk('p', a.alive === 'today' ? `Safe until tomorrow.${a.next ? ` ${a.next[0] - a.days} more for a new paint.` : ''}` : a.days ? "Drive today's road to keep it going." : "Drive today's road, day after day. Paints at 3, 7, 14 and 30.", '', g);
    const c = mk('section', null, '', list); mk('h3', `${count()} of ${CHARGES.length} charges`, '', c); mk('p', `Charges unlock cars. ${save.wrecks.toLocaleString('en-US')} car${save.wrecks === 1 ? '' : 's'} wrecked so far.`, '', c);
    for (const q of [...CHARGES].sort((x, y) => !!save.charges[y.id] - !!save.charges[x.id])) { const has = save.charges[q.id], d = mk('div', null, `charge${has ? '' : ' no'}`, c); mk('i', has ? '×' : '', '', d); const u = mk('div', null, '', d); mk('b', q.name, '', u); mk('span', q.how, '', u); }
  }

  let ticking = null;
  function store() {
    const list = $('goods'); list.textContent = ''; clearInterval(ticking); const all = shop.list(), early = all.find((p) => p.id === 'early');
    $('shop-note').textContent = shop.test ? 'Test shop. Nothing is charged.' : ''; $('shop-note').hidden = !shop.test;
    wallet();
    for (const p of all) {
      if (p.id === 'immunity' && early || p.look) continue; // a look sells from its big picture in the garage; // the same thing, at the early price, is on show instead
      const big = (p.gives || p.id) === 'immunity', d = mk('div', null, `good${big ? ' big' : ''}`, list);
      if (big) scene(d, 'tour');
      const x = mk('div', null, '', d); mk('b', p.name, '', x); mk('span', p.line, '', x);
      if (p.id === 'early' && !p.owned) { const y = mk('p', null, 'gold', x); const say = () => { const s = shop.earlyLeft(); if (!s) return store(); y.textContent = `Early price, ${clock(s)} left. Then it's ${p.usual}.`; }; if (p.usual) { say(); ticking = setInterval(() => ($('shop').hidden ? clearInterval(ticking) : say()), 15e3); } }
      if (p.owned) mk('small', 'Yours', 'own', x); else mk('button', p.price || 'Not available', big ? 'go' : 'btn buy', x, { disabled: !p.price, onclick: press(() => buy(p.id, store)) });
      if (!big) continue; // coins come right under it
      const c = mk('div', null, 'good', list), ads = shop.coinAds(); mk('b', 'Coins', '', c); mk('span', 'Every car you wreck is one. They buy extras and looks, and stay on this phone.', '', c); const g = mk('div', null, 'packs', c);
      for (const q of shop.packs()) { const b = mk('button', null, '', g, { disabled: !q.price, onclick: press(async () => { await pack(q.id); store(); }) }); mk('span', num(q.coins), 'coin', b); mk('b', q.price || 'Not available', '', b); }
      if (ads) mk('button', shop.adFree() ? `Take ${COINS.ad} coins` : `Watch an ad for ${COINS.ad} coins`, 'btn', c, { onclick: press(async () => { await shop.watchForCoins(); store(); }) });
    }
    const foot = mk('div', null, 'col', list); mk('button', 'Restore purchases', 'btn', foot, { onclick: press(async () => { const got = await shop.restore(); ctx.wear(lookNow()); store(); await panel((b, done) => { mk('h2', got.length ? 'Restored' : 'Nothing to restore', '', b); mk('p', got.length ? got.map((g) => g.name).join(', ') : 'No purchases were found on this store account.', '', b); mk('button', 'OK', 'btn', b, { onclick: press(() => done(true)) }); }); }) });
  }

  // an offer after a ticket: says what it is, what it costs and for how long, and goes away with one tap
  async function offer(o) {
    const p = shop.list().find((x) => x.id === (o.id || o.kind)), l = LOOKS.find((x) => x.id === o.look); if (!p?.price) return;
    const yes = await panel((b, done) => {
      mk('h2', l ? `Keep ${l.name}?` : o.kind === 'early' ? 'You seem to be enjoying this' : 'Had enough of ads?', '', b);
      if (l || o.kind === 'early') scene(b, l?.id || 'tour');
      mk('p', l ? 'That was your last drive in it. Bought once, yours for good.' : o.kind === 'early' ? `${p.name}. ${p.line}` : p.line, '', b); if (o.kind === 'early') mk('p', `${p.price} for the next 48 hours, then ${p.usual}.`, 'gold', b);
      mk('button', p.price, 'go', b, { onclick: press(() => done(true)) }); mk('button', 'No thanks', 'btn', b, { onclick: press(() => done(false)) });
    });
    if (yes) await buy(p.id);
  }
  // asked once, after a second day on today's road: by then there's something to remind them of
  const nudge = () => panel((b, done) => { mk('h2', 'Two days at large', '', b); mk('p', "Want one reminder a day, so you don't lose it? You can turn it off in Settings.", '', b); mk('button', 'Remind me', 'go', b, { onclick: press(() => done(true)) }); mk('button', 'No thanks', 'btn', b, { onclick: press(() => done(false)) }); });
  // the ticket's last resort for a line of news: this drive put something new within reach
  const canGet = (n) => { const have = shop.coins(), x = [...EXTRAS.filter((e) => !shop.has(e)), ...LOOKS.filter((l) => l.shop && !shop.has(l))].filter((e) => coinPrice(e) <= have && coinPrice(e) > have - n).sort((a, b) => coinPrice(b) - coinPrice(a))[0]; return x ? `You can afford: ${x.name}` : ''; };
  return { garage, sheet, store, offer, nudge, canGet };
}
export function bar(to, k, cls = '') { const b = mk('div', null, `bar ${cls}`, to), i = mk('i', null, '', b); i.style.width = `${Math.round(Math.max(0.01, Math.min(1, k)) * 100)}%`; return i; }
const PAINT_LEVEL = Object.fromEntries(WANTED.filter((l) => l.paint).map((l) => [l.paint, l.n]));
