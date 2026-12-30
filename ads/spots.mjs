// The ads. Each is a list of shots; a shot is a take (takes.mjs), how long it lasts, and what's drawn over it.
//   draw(O, t, s, AD): O is the drawing kit in page.js, t the shot's own clock, s the run, AD.events what just happened,
//   AD.mem this shot's memory, AD.voice(id, pan) speaks a line from ads/voice/lines.json at this moment.
//   look: which of the game's looks to film it in (an ad can name one for all its shots; Cut Paper if none does)
//   vars: noScore hides the running total, clean: 1 also the sums and pileup counts (2: only the sums), bare everything
//   rate(t): 1 is the game's own speed (its slow motion included), 0 holds the frame.
// Words stay between y 250 and y 1250, where TikTok, Reels and Shorts put nothing of their own.
import { load, HANDS } from './takes.mjs';
const T = load();
const take = (name, i = 0, o = {}) => { const { score, hand, ...t } = T[name][i]; return { ...t, hand: hand && HANDS[hand], ...o }; };
// What the last card says to do. `node ads/record.mjs all --card store` for after the app is live.
export const CARDS = { soon: 'Coming to iPhone. Free.', store: 'Free on the App Store', none: '' };
const i = process.argv.indexOf('--card'), LINE = CARDS[i < 0 ? 'soon' : process.argv[i + 1]];
const end = (seed, o = {}, draw) => ({ ...take('pileup'), dur: 2.6, rate: () => 0.25, vars: { LINE, bare: 1, ...o }, draw: draw || ((O, t, s, AD) => { if (!AD.mem.hit) { AD.mem.hit = 1; AD.sfx('card'); } O.end(t + 0.05, { line: AD.vars.LINE, tag: AD.vars.tag }); }) });

// the quiz's answers, in the order they're shown: the dull one, the fatal one, the best
const rank = (p) => (p.died ? 1 : p.w === Math.max(...q.pick.map((x) => (x.died ? 0 : x.w))) ? 2 : 0);
const agree = take('agree'), wall = take('wall'), q = T.quiz[0], court = take('courteous'), crimes = take('charges');

export const SPOTS = {
  // 1. Every car agrees with you. The lorry would like to.
  'youre-right': {
    shots: [
      { ...agree, dur: agree.die + 1.15, vars: { die: agree.die, noScore: 1, clean: 1 }, rate: (t) => 1,
        draw: (O, t, s, AD) => {
          const L = [['right1', "You're absolutely right!"], ['question', 'Great question!'], ['catch', 'Good catch!'], ['sorry', 'I apologize for the confusion.'], ['right2', "You're absolutely right!"], ['happy', 'Happy to help!'], ['perspective', 'I see your perspective.'], ['right3', "You're absolutely right."], ['rethink', 'Let me rethink that.'], ['right1', "You're absolutely right!"], ['right2', "You're absolutely right!"], ['right3', "You're absolutely right!"]];
          const m = AD.mem; m.b ||= []; m.n ||= 0;
          for (const e of AD.events) if (e.type === 'flinch' && m.n < L.length && !m.said) { const l = L[m.n++]; m.b.push({ id: e.id, text: l[1], t }); m.b = m.b.filter((b) => { const k = s.cars.find((c) => c.id === b.id); return b.id === e.id || (k && Math.abs(k.z - e.z) > 150); }).slice(-2); AD.voice(l[0], (e.x - 215) / 300); }
          const lorry = s.cars.find((c) => c.kind === 'lorry' && c === m.l);
          if (!m.said && m.l && m.l.z < 760) { m.said = t; AD.voice('lorry', 0, 1.25); }
          O.finger(s);
          for (const b of m.b) { const c = s.cars.find((k) => k.id === b.id); if (!c || c.z < -30 || t - b.t > 1.25 || m.said && t > m.said + 0.3) continue; const [x, y] = O.at(c.x, c.z); O.bubble(x, y - 60, b.text, Math.min((t - b.t) / 0.14, (1.25 - t + b.t) / 0.1)); }
          if (m.said && m.l.z < 600 && !s.me.dead) { m.sh ??= t; const [x, y] = O.at(m.l.x, m.l.z); O.bubble(x, y - 120, "I'm a large lorry model. I can't turn.", (t - m.sh) / 0.15, { size: 54, max: 560, fill: '#ffc83c' }); }
          O.cap(t, -1, 2.1, 'every car is an AI now', 300, { size: 70, max: 1010 }); O.cap(t, 2.3, 4.6, 'they agree with everything', 300, { size: 70, max: 1010 });
        } },
      end(),
    ] },

  // 2. A safety announcement from Courteous, the company that drives everyone.
  courteous: {
    look: 'beam', shots: [
      { ...court, dur: 14.6, vars: { crash: court.crash, noScore: 1, clean: 1 },
        draw: (O, t, s, AD) => {
          const m = AD.mem, g = O.g, say = (at, id, v) => { m.v ||= {}; if (t >= at && !m.v[id]) { m.v[id] = 1; AD.voice(id, 0, v); } }, crash = AD.vars.crash; AD.ghost = t < 2.2 ? 1 : t < 2.65 ? 1 - O.ease((t - 2.2) / 0.45) : 0;
          say(0.05, 'c1'); say(1.72, 'c2'); if (!m.cut && s.wrecks) { m.cut = t; AD.cut('c2'); }
          const c = m.cut; if (c) { say(c + 1.5, 'c3'); say(c + 4.1, 'c4'); say(c + 6.4, 'c5'); say(c + 8.9, 'c9'); }
          // their notice board
          const hit = c ? Math.min(1, (t - c) / 0.2) : 0, sh = c && t - c < 0.35 ? Math.sin(t * 90) * 16 * (1 - (t - c) / 0.35) : 0;
          g.save(); g.translate(540 + sh, 372); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 30; g.fillStyle = '#f7f6f2'; g.beginPath(); g.roundRect(-430, -122, 860, 244, 40); g.fill(); g.shadowColor = 'transparent';
          g.fillStyle = '#1f7a6d'; g.beginPath(); g.arc(-352, -66, 22, 0, 7); g.fill(); g.strokeStyle = '#f7f6f2'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.arc(-352, -70, 11, 0.5, 2.64); g.stroke();
          g.fillStyle = '#1f7a6d'; g.font = O.font(38, 700); g.textAlign = 'left'; g.fillText('Courteous', -316, -53);
          g.fillStyle = c ? '#c41a25' : '#16181d'; const n = c ? (t - c < 1.3 ? '0' : String(s.wrecks)) : '1,096', pop = 1 + 0.25 * Math.max(0, 1 - (t - (m.last || -9)) / 0.18); if (s.wrecks !== m.w) { m.w = s.wrecks; m.last = t; }
          g.save(); g.translate(-372, 64); g.scale(pop, pop); g.font = O.font(118); g.fillText(n, 0, 0); const nw = g.measureText(n).width; g.restore();
          g.fillStyle = '#16181d'; g.font = O.font(44, 700); const [a, b] = c && t - c >= 1.3 ? ['incidents', 'today'] : ['days without', 'an incident']; g.fillText(a, -372 + nw + 30, 16); g.fillText(b, -372 + nw + 30, 64); g.restore();
          if (c) { const S = [[1.5, 3.7, 'Excuse me. You are going the wrong way.'], [4.1, 6.1, 'Please stop pointing at them.'], [6.4, 8.6, 'They are very polite. They will move.'], [8.9, 10.4, 'Oh dear.']]; for (const [p, r, w] of S) O.cap(t, c + p, c + r, w, 600, { size: 58, w: 700, max: 800 }); }
          else { O.cap(t, 0.05, 1.7, 'Every car drives itself now.', 600, { size: 58, w: 700, max: 800 }); }
          if (t > 2.3) O.finger(s);
        } },
      end(0, { tag: 'Please do not download this.' }, (O, t, s, AD) => { if (!AD.mem.hit) { AD.mem.hit = 1; AD.sfx('card'); AD.voice('c8'); } O.end(t + 0.05, { line: AD.vars.LINE, tag: AD.vars.tag }); }),
    ] },

  // 3. You can only scare one. Pick. Then all three, for real, from the same moment.
  'pick-one': {
    look: 'oil', shots: [
      { ...take('quiz'), start: q.stop - 1.1, dur: 4.4, vars: { pick: q.pick, noScore: 1, clean: 1 }, rate: (t) => (t < 1.1 ? 1 : 0),
        draw: (O, t, s, AD) => { const m = AD.mem; if (!m.v && t > 0.9) { m.v = 1; AD.voice('pick'); }
          O.cap(t, -1, 9, 'you can only scare one', 296, { size: 70, max: 1000 });
          if (t > 1.1) { AD.vars.pick.forEach((p, i) => { const c = s.cars.filter((c) => c.z > 200).sort((a, b) => Math.abs(a.x - p.aim) - Math.abs(b.x - p.aim))[0], [x, y] = O.at(c.x, c.z), k = O.back((t - 1.1 - i * 0.12) / 0.2); if (t < 1.1 + i * 0.12) return; O.tag(x, y, 'ABC'[i], k); });
            const left = 4.4 - t; if (left < 3) { const n = Math.ceil(left); if (m.n !== n) { m.n = n; AD.sfx('tick'); } O.say(String(n), 1130, { size: 190, k: 1, col: O.GOLD }); } } } },
      ...[...q.pick.map((p, i) => ({ p, i }))].sort((a, b) => rank(a.p) - rank(b.p)).map(({ p, i }) => ({ ...take('quiz'), start: q.stop - 0.05, dur: p.died ? 1.75 : 2.7, aimAt: p.aim, aimFrom: q.stop, vars: { p, i, noScore: 1, clean: 1 },
        draw: (O, t, s, AD) => { const { p, i } = AD.vars, m = AD.mem; m.w0 ??= s.wrecks; if (t < 0.5) { const [x, y] = O.at(p.aim, p.z); O.tag(x, y, 'ABC'[i], 1 - t); } O.tag(150, 330, 'ABC'[i], 1); const n = s.wrecks - m.w0;
          if (s.me.dead) O.cap(t, 0, 9, p.kind === 'lorry' || p.kind === 'tanker' ? 'not the ' + p.kind : 'no.', 330, { size: 96, x: 570 }); else if (n) { O.say(`${n} car${n > 1 ? 's' : ''}`, 330, { size: 110, x: 560, pop: false, box: true, col: n > 7 ? O.GOLD : O.INK }); } O.finger(s); } })),
      end(),
    ] },

  // 4. The rap sheet, as it happens. The ticket at the end is the game's own.
  charges: {
    shots: [
      { ...crimes, charges: {}, dur: crimes.die + 1.5, vars: { die: crimes.die, noScore: 1, clean: 1 },
        draw: (O, t, s, AD) => {
          const m = AD.mem; m.L ||= []; m.has ||= {}; m.f ||= 0; const add = (id, name) => { if (m.has[id]) return; m.has[id] = 1; m.L.push({ name, t }); AD.sfx('stamp'); };
          for (const e of AD.events) { if (e.type === 'flinch' && ++m.f === 1) add('m', 'Menacing'); if (e.type === 'wreck' && e.n >= 3) add('p', 'Failure to yield'); if (e.type === 'wreck' && e.n >= 6) add('d', 'Disorderly conduct'); if (e.type === 'boom') add('b', 'Unlicensed fireworks'); if (e.type === 'burn') add('a', 'Arson');
            if (e.type === 'wreck' && e.kind === 'jumpy') add('j', 'Frightening the elderly'); if (e.type === 'wreck' && e.kind === 'enforcer') add('o', 'Assaulting an officer'); if (e.type === 'wreck' && e.kind === 'lorry') add('l', 'Interfering with commerce'); if (e.type === 'wreck' && e.n >= 9) add('r', 'Inciting a riot'); }
          if (m.L.length && t - m.L.at(-1).t > 2 && AD.events.some((e) => e.type === 'flinch') && t < AD.vars.die - 1) { const x = ['Enjoying it', 'Still enjoying it', 'Doing it again'][m.x = (m.x ?? -1) + 1]; if (x) add(x, x); }
          O.cap(t, -1, 99, "things I'm being charged with", 296, { size: 62, max: 1010 }); O.list(m.L, t, 440); O.finger(s);
        } },
      { ...crimes, charges: {}, start: crimes.start + crimes.die + 1.7, dur: 2.6, still: true, vars: { noScore: 1, clean: 1 }, draw: (O, t, s, AD) => { if (!AD.mem.k) { AD.mem.k = 1; AD.sfx('stamp'); } } },
      end(0, { tag: 'Dare a friend to beat it.' }), // the ticket's own button does that
    ] },

  // 5. There is never a gap.
  'no-gap': {
    look: 'pixel', shots: [
      { ...wall, start: wall.start + 1.4, dur: 6.2, vars: { at: wall.at - 1.4, noScore: 1, clean: 1 }, rate: (t) => (t < 0.7 ? 1 : 0.42),
        draw: (O, t, s, AD) => { const m = AD.mem; for (const e of AD.events) if (e.type === 'strike') { m.hit = t; }
          if (!m.hit) { O.cap(t, -1, 1.25, 'there is no gap', 330, { size: 96 }); O.cap(t, 1.3, 2.6, "there's never a gap", 330, { size: 96, max: 940 }); if (t > 2.65) O.say('HOLD', 1020, { size: 170 + Math.sin(t * 40) * 3, k: (t - 2.65) / 0.12, col: O.GOLD }); }
          else if (t > m.hit + 0.9) O.say('they blink first', 330, { size: 96, k: (t - m.hit - 0.9) / 0.15 }); O.finger(s); } },
      end(),
    ] },

  // 7. Your car is installing an update.
  update: {
    look: 'beam', shots: [
      { ...take('update'), dur: 11, vars: { noScore: 1, clean: 1 },
        draw: (O, t, s, AD) => {
          const m = AD.mem, g = O.g, u = s.upd?.phase; if (u && u !== m.u) { m[u] = t; m.u = u; AD.voice({ warn: 'u1', on: 'u2', after: 'u3' }[u]); }
          O.finger(s);
          O.cap(t, -1, 1.2, 'your car updates itself now', 300, { size: 70, max: 1010 });
          if (m.warn === undefined || (m.after !== undefined && t > m.after + 1.7)) { const N = [['Fixed', 'steering'], ['Improved', 'screaming'], ['Known issue', 'you']]; if (m.after !== undefined) O.notes(N, t - m.after - 1.8, 300); return; }
          const k = O.back((t - m.warn) / 0.25), p = m.on === undefined ? 0 : u === 'on' ? 1 - s.upd.t / s.upd.len : 1; g.save(); g.translate(540, 390 - (1 - k) * 420); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 30; g.fillStyle = '#f7f6f2'; g.beginPath(); g.roundRect(-430, -130, 860, 260, 44); g.fill(); g.shadowColor = 'transparent'; g.textAlign = 'left';
          g.fillStyle = '#16181d'; g.font = O.font(56, 800); g.fillText(m.after !== undefined ? 'Update complete' : m.on !== undefined ? 'Installing update' : 'Update available', -372, -42); g.fillStyle = '#5b5e66'; g.font = O.font(42, 600); g.fillText(m.on !== undefined && m.after === undefined ? 'Do not steer.' : 'Now swerves with more confidence.', -372, 22);
          g.fillStyle = '#d9d7d0'; g.beginPath(); g.roundRect(-372, 62, 744, 26, 13); g.fill(); if (p > 0) { g.fillStyle = '#1f7a6d'; g.beginPath(); g.roundRect(-372, 62, Math.max(26, 744 * (p < 1 ? Math.min(p * 1.6, 0.99) : 1)), 26, 13); g.fill(); } g.restore();
        } },
      end(0, { tag: 'Restart required.' }),
    ] },

  // 6. The trailer.
  trailer: {
    look: 'tour', // a different hand draws each place, as in the game; the shots that name a look add the ones it doesn't use
    music: (t) => ({ running: t < 19.9, dead: false, place: t < 3.4 ? 'expressway' : 'bridge', v: 420, chain: t < 1.9 ? 1 : Math.min(26, 5 + t * 1.9), lead: 1 }),
    shots: [
      { vars: { noScore: 1, clean: 2 }, ...court, dur: 1.9, draw: (O, t, s, AD) => { AD.ghost = 1; O.cap(t, -1, 9, 'Everything drives itself now.', 620, { size: 104, max: 900 }); } },
      { vars: { noScore: 1, clean: 2 }, ...court, start: court.crash + 0.2, dur: 1.8, draw: (O, t, s) => { O.cap(t, 0, 9, 'Except you.', 620, { size: 120 }); } },
      { look: 'oil', vars: { noScore: 1, clean: 2 }, ...take('pileup'), dur: 1.7 }, { vars: { noScore: 1, clean: 2 }, ...take('tanker'), dur: 1.9 },
      { vars: { noScore: 1, clean: 2 }, ...take('hunter'), dur: 1.6, draw: (O, t) => { O.cap(t, 0, 9, 'Some of them mind.', 420, { size: 92 }); } },
      { look: 'pixel', vars: { noScore: 1, clean: 2 }, ...take('cops'), dur: 1.6, draw: (O, t) => O.cap(t, 0, 9, 'Some of them really mind.', 420, { size: 92 }) },
      { look: 'wash', vars: { noScore: 1, clean: 2 }, ...take('street'), dur: 1.7 },
      { look: 'plot', vars: { noScore: 1, clean: 2 }, ...take('pileup', 1), dur: 1.5 },
      { vars: { noScore: 1, clean: 2 }, ...take('burn'), dur: 2.7 },
      { vars: { noScore: 1, clean: 2 }, ...take('strike'), start: T.strike[0].start - 0.2, dur: 3.6, rate: (t) => (t < 1 ? 0.75 : 1), draw: (O, t, s, AD) => { for (const e of AD.events) if (e.type === 'strike') AD.mem.h = t; if (!AD.mem.h) O.cap(t, 0, 9, 'Hold your nerve.', 420, { size: 104, max: 940 }); } },
      end(),
    ] },
};
