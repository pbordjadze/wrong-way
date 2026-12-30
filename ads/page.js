// Runs inside the game's page, before the game does. It swaps the browser's clock for one we turn by hand, so a run can
// be filmed one frame at a time and come out the same every time; it notes every sound the game asks for (record.mjs
// plays them again into a file); and it holds the few things an ad draws on top of the real picture.
(() => {
  let now = 0, q = [], seed = 1;
  window.requestAnimationFrame = (f) => { q.push(f); return q.length; };
  window.cancelAnimationFrame = () => {};
  performance.now = () => now;
  Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  window.AudioContext = undefined; window.webkitAudioContext = undefined; // silent while filming; listen() hands the game a recorder instead
  const AD = window.AD = { log: [], t: 0, events: [], mem: {} };
  AD.tick = (dt) => { now += Math.round(dt * 256000) / 256; /* whole 256ths, so every step is exactly alike and a run never drifts */ const r = q; q = []; for (const f of r) f(now); };

  // ---- a thumb: the game's own bot, moved the way a hand moves ----
  AD.begin = (shot) => {
    const w = window.__ww; seed = 4242; AD.shot = shot; AD.mem = {}; AD.fi = 0; AD.over = 0;
    w.from(shot.from ?? 0);
    const snd = w.sound || {};
    if (!AD.wrapped) { AD.wrapped = true; const ev = snd.event, fr = snd.frame;
      snd.event = (s, e) => { AD.events.push(e); AD.log.push(['e', AD.t, { chain: s.chain }, e]); ev && ev(s, e); };
      snd.frame = (st) => { AD.log.push(['f', AD.t, { ...st }]); fr && fr(st); }; }
    AD.vars = shot.vars || {}; AD.ghost = 0;
    if (!w.look.__g) { w.look.__g = 1; const l = w.look, fr = l.frame, ev = l.event; l.event = (s, e) => { const q = AD.vars.clean; if (e.type === 'update' && AD.vars.noScore || q && (e.type === 'pay' || e.type === 'sign')) return; ev(s, q === 1 && e.type === 'wreck' ? { ...e, n: 1 } : e); }; l.frame = (s, dt, ui) => { if (AD.vars.bare) ui = { ...ui, bare: true }; if (AD.vars.noScore) ui = { ...ui, safeTop: 9e3 }; if (!AD.ghost || !s) return fr(s, dt, ui); const x = s.me.x; s.me.x = x - AD.ghost * 330; fr(s, dt, ui); s.me.x = x; }; }
    // everything drawn ahead of time first, or the game waits at the start line and the run comes out late
    if (AD.blind) w.look.prepare = null; else if (w.look.prepare) { w.look.quality = 1; w.play(shot.mode || 'drive', shot.seed); for (let i = 0; i < 400 && !w.look.prepared; i++) w.look.prepare(w.s, 50); if (!w.look.prepared) console.error('the look never got ready'); }
    w.play(shot.mode || 'drive', shot.seed); w.look.title(''); if (shot.updAt) w.s.updAt = shot.updAt;
    let r = (shot.rseed || 7) * 9301 + 11; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
    AD.bot = window.__wwbot.thumb({ react: 0.12, jit: 4, ...(shot.bot || {}), rnd });
    AD.goal = w.s.me.x; AD.hand = shot.hand ? new Function('s', 't', 'AD', `return (${shot.hand})(s, t, AD)`) : null;
  };
  AD.step = (rate = 1) => { // one 60th of a second of the game
    const w = window.__ww, s = w.s, dt = rate / 60; AD.events = [];
    if (s && !s.over) { const tx = s.me.tx; AD.bot(s); AD.goal = s.me.tx; s.me.tx = tx;
      if (AD.hand) { const g = AD.hand(s, AD.fi / 60, AD); if (g !== undefined && g !== null) AD.goal = g; }
      if (AD.shot.aimAt !== undefined && AD.fi / 60 >= AD.shot.aimFrom - 1e-6) AD.goal = AD.shot.aimAt;
      s.me.tx += (AD.goal - s.me.tx) * (1 - Math.exp(-dt * (AD.shot.grip || 24))); }
    AD.tick(dt); AD.fi++; if (w.screen === 'more') w.finish(); // straight to the ticket, no offer to carry on
  };
  AD.voice = (id, pan = 0, vol = 1) => AD.log.push(['v', AD.t, id, pan, vol]); AD.cut = (id) => AD.log.push(['c', AD.t, id]); AD.sfx = (id) => AD.log.push(['x', AD.t, id]);
  AD.skip = (n) => { // get to a moment without drawing it
    const l = window.__ww.look, f = l.frame, e = l.event; l.frame = l.event = () => {}; for (let i = 0; i < n; i++) AD.step(1); l.frame = f; l.event = e; }; // events too: nothing painted on the road would scroll away

  // ---- the ad's own drawing ----
  const c = AD.canvas = document.createElement('canvas'), g = AD.g = c.getContext('2d');
  c.id = 'ad'; c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:99;pointer-events:none';
  addEventListener('DOMContentLoaded', () => { c.width = Math.round(innerWidth * devicePixelRatio); c.height = Math.round(innerHeight * devicePixelRatio); document.body.append(c); });
  const INK = '#f2efe6', RED = '#e8242f', BLUE = '#3d8bff', GOLD = '#ffc83c', BLACK = '#07080c';
  const O = AD.O = { g, INK, RED, BLUE, GOLD, BLACK, W: 1080, H: 1920 };
  O.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  O.ease = (k) => { k = O.clamp(k, 0, 1); return 1 - (1 - k) ** 3; };
  O.back = (k) => { k = O.clamp(k, 0, 1); const q = 1.9; return 1 + (q + 1) * (k - 1) ** 3 + q * (k - 1) ** 2; };
  O.at = (x, z) => { const l = window.__ww.look, sc = innerWidth / 430 < innerHeight / 740 ? innerWidth / 430 : innerHeight / 740, ox = (innerWidth / sc - 430) / 2; const u = 1080 / innerWidth; return [(x + ox) * sc * u, (l.youY - z) * sc * u, sc * u]; };
  O.font = (px, w = 900, mono) => `${w} ${px}px ${mono ? "'Overpass Mono', monospace" : 'Overpass'}`;
  O.wrap = (text, max) => { const out = []; for (const para of text.split('\n')) { let line = ''; for (const word of para.split(' ')) { const t = line ? `${line} ${word}` : word; if (g.measureText(t).width > max && line) { out.push(line); line = word; } else line = t; } out.push(line); } return out; };
  // words over the picture: white, thick dark edge, readable on anything
  O.say = (text, y, { size = 84, col = INK, k = 1, max = 860, x = 540, w = 900, align = 'center', edge = 0.2, lead = 1.06, pop = true, box = false } = {}) => {
    if (k <= 0) return; g.save(); g.font = O.font(size, w); g.textAlign = align; g.textBaseline = 'alphabetic'; g.lineJoin = 'round';
    const L = O.wrap(text, max), z = pop ? 0.86 + 0.14 * O.back(k) : 1; g.globalAlpha = Math.min(1, k * 2.5);
    g.translate(x, y); g.scale(z, z);
    if (box) { const bw = Math.max(...L.map((l) => g.measureText(l).width)) + size * 0.8, bh = L.length * size * lead + size * 0.42; g.fillStyle = 'rgba(7,8,12,.84)'; g.beginPath(); g.roundRect(-bw / 2, -bh / 2, bw, bh, size * 0.28); g.fill(); edge = 0; }
    L.forEach((l, i) => { const yy = (i - (L.length - 1) / 2) * size * lead + size * 0.36; if (edge) { g.strokeStyle = 'rgba(5,6,9,.92)'; g.lineWidth = size * edge; g.strokeText(l, 0, yy); } g.fillStyle = col; g.fillText(l, 0, yy); });
    g.restore(); };
  // a caption that comes and goes: t is the shot's time
  O.cap = (t, a, b, text, y, o = {}) => { if (t < a || t > b) return; O.say(text, y, { box: true, ...o, k: Math.min((t - a) / 0.16, (b - t) / 0.1, 1) }); };
  // what a car says
  O.bubble = (px, py, text, k, { size = 46, fill = '#fff', ink = '#14161c', max = 520, up = 120 } = {}) => {
    if (k <= 0) return; g.save(); g.font = O.font(size, 700); const L = O.wrap(text, max), w = Math.max(...L.map((l) => g.measureText(l).width)) + size * 1.1, h = L.length * size * 1.14 + size * 0.72;
    const cx = O.clamp(px, w / 2 + 44, 1080 - w / 2 - 44), cy = O.clamp(py - up - h / 2, 400 + h / 2, 1500), z = 0.6 + 0.4 * O.back(k); g.globalAlpha = Math.min(1, k * 3);
    g.translate(cx, cy + h / 2); g.scale(z, z); g.translate(0, -h / 2); const r = size * 0.55, tx = O.clamp(px - cx, -w / 2 + r * 2, w / 2 - r * 2);
    g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 24; g.shadowOffsetY = 6; g.fillStyle = fill; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, r); g.fill();
    g.beginPath(); g.moveTo(tx - 20, h / 2 - 2); g.lineTo(tx + 20, h / 2 - 2); g.lineTo(tx + O.clamp(px - cx - tx, -30, 30), h / 2 + 34); g.fill(); g.shadowColor = 'transparent';
    g.fillStyle = ink; g.textAlign = 'center'; L.forEach((l, i) => g.fillText(l, 0, -h / 2 + size * 1.18 + i * size * 1.14)); g.restore(); };
  // The Sign. m: 0 a plain no-entry bar, 1 the smirk
  O.sign = (x, y, r, m = 1, rot = 0) => { g.save(); g.translate(x, y); g.rotate(rot); const u = r / 44; g.scale(u, u); g.translate(-50, -50); g.beginPath(); g.arc(50, 50, 44, 0, 7); g.fillStyle = RED; g.fill(); g.strokeStyle = INK; g.lineWidth = 2.5; g.stroke();
    g.lineWidth = 9; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(27, 50); g.lineTo(58, 50); g.quadraticCurveTo(68, 50, 73 - m, 50 - 10 * m); g.stroke(); g.restore(); };
  O.panel = (text, y, size) => { g.save(); g.font = O.font(size); const w = g.measureText(text).width + size * 0.72, h = size * 1.24; g.translate(540, y); g.fillStyle = RED; g.beginPath(); g.roundRect(-w / 2 - 10, -h / 2 - 10, w + 20, h + 20, 14); g.fill(); g.strokeStyle = INK; g.lineWidth = 6; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 8); g.stroke(); g.fillStyle = INK; g.textAlign = 'center'; g.fillText(text, 0, size * 0.36); g.restore(); };
  // the last card, over whatever the game is showing. line: what to do next
  O.end = (t, { tag = 'They blink first.', line = '', dark = 0.92 } = {}) => { if (t < 0) return;
    g.fillStyle = `rgba(7,8,12,${dark * Math.min(1, t * 8)})`; g.fillRect(0, 0, 1080, 1920);
    const a = O.back(t / 0.28); g.save(); g.translate(540, 640); g.scale(a, a); g.translate(-540, -640); O.sign(540, 640, 170, O.ease((t - 0.55) / 0.22)); g.restore();
    if (t > 0.18) { const b = O.ease((t - 0.18) / 0.2); g.save(); g.translate(540, 930); g.scale(b, b); g.translate(-540, -930); O.panel('WRONG WAY', 930, 132); g.restore(); }
    O.say(tag, 1096, { size: 62, k: (t - 0.75) / 0.2, edge: 0 }); if (line) O.say(line, 1196, { size: 46, w: 700, col: GOLD, k: (t - 1.05) / 0.2, edge: 0 }); };
  O.tag = (x, y, l, k) => { if (k <= 0) return; g.save(); g.translate(x, y); g.scale(Math.min(k, 1.2), Math.min(k, 1.2)); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 20; g.fillStyle = GOLD; g.beginPath(); g.arc(0, 0, 66, 0, 7); g.fill(); g.shadowColor = 'transparent'; g.fillStyle = BLACK; g.font = O.font(88); g.textAlign = 'center'; g.fillText(l, 0, 32); g.restore(); };
  // the newest charge, stamped
  O.list = (L, t, y) => { const l = L.at(-1); if (!l) return; const k = O.clamp((t - l.t) / 0.14, 0, 1), z = 1.6 - 0.6 * O.ease(k); g.save(); let px = 92; g.font = O.font(px); while (g.measureText(l.name).width > 800) g.font = O.font(px -= 4); const w = g.measureText(l.name).width + 64; g.globalAlpha = k; g.translate(540, y); g.scale(z, z); g.rotate((L.length % 2 ? -1 : 1) * 0.018); g.fillStyle = 'rgba(12,8,9,.86)'; g.strokeStyle = RED; g.lineWidth = 9; g.beginPath(); g.roundRect(-w / 2, -66, w, 132, 16); g.fill(); g.stroke(); g.fillStyle = INK; g.textAlign = 'center'; g.fillText(l.name, 0, px * 0.36); g.restore(); };
  // release notes: [label, words], one after another
  O.notes = (N, t, y0) => { N.forEach(([a, b], i) => { const k = O.back((t - i * 0.75) / 0.18); if (t < i * 0.75) return; g.save(); g.translate(540, y0 + 40 + i * 116); g.scale(k, k); g.font = O.font(60, 800); const wa = g.measureText(a + ': ').width; g.font = O.font(60); const wb = g.measureText(b).width, w = wa + wb + 72; g.fillStyle = '#f7f6f2'; g.beginPath(); g.roundRect(-w / 2, -50, w, 100, 26); g.fill(); g.textAlign = 'left'; g.fillStyle = '#5b5e66'; g.font = O.font(60, 800); g.fillText(a + ': ', -w / 2 + 36, 21); g.fillStyle = i === N.length - 1 ? '#c41a25' : '#16181d'; g.font = O.font(60); g.fillText(b, -w / 2 + 36 + wa, 21); g.restore(); }); };
  O.finger = (s) => { const [x] = O.at(s.me.tx, 0), y = 1700; g.save(); g.beginPath(); g.arc(x, y, 50, 0, 7); g.fillStyle = 'rgba(242,239,230,.34)'; g.fill(); g.strokeStyle = 'rgba(7,8,12,.6)'; g.lineWidth = 11; g.stroke(); g.strokeStyle = 'rgba(242,239,230,.95)'; g.lineWidth = 5; g.stroke(); g.restore(); };
  AD.paint = (t) => { g.setTransform(c.width / 1080, 0, 0, c.width / 1080, 0, 0); g.clearRect(0, 0, 2000, 4000); if (AD.draw) AD.draw(O, t, window.__ww.s, AD); };
})();
