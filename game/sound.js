// Every sound is synthesized; nothing to download. It all runs through an old film's optical track: no deep bass, a
// little saturated, pitch that drifts. Nothing here is the only way to learn anything: the game plays the same muted.
//  - the bed: a projector's shutter and dust
//  - the music: a small sequencer whose layers come in as your chain grows. Each place has its own chords.
//  - flinches climb a scale with the chain, so a good run plays a tune
let ac = null, master, film, buf, eng, mus, bed, siren, on = true;
const now = () => ac.currentTime;

export const sound = {
  get on() { return on; },
  set on(v) { on = v; if (ac) (v ? ac.resume() : ac.suspend()).catch(() => {}); if (v) start(); },
  start, frame, event, click() { if (ready()) tone(520, 390, 0.05, 0.12, 'square'); },
};
const ready = () => ac && on;

function start() {
  if (!on) return;
  if (ac) { if (ac.state !== 'running') ac.resume().catch(() => {}); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  try {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {} // iOS: sound on in the game means sound, even with the ringer switch on silent
    ac = new AC(); master = ac.createGain(); master.gain.value = 0.6;
    const lim = ac.createDynamicsCompressor(); lim.threshold.value = -12; lim.ratio.value = 8; master.connect(lim); lim.connect(ac.destination);
    const hp = ac.createBiquadFilter(), lp = ac.createBiquadFilter(), sh = ac.createWaveShaper(), n = 1024, curve = new Float32Array(n);
    for (let i = 0; i < n; i++) curve[i] = Math.tanh(2.2 * ((i / (n - 1)) * 2 - 1)) / Math.tanh(2.2);
    hp.type = 'highpass'; hp.frequency.value = 70; lp.frequency.value = 6200; sh.curve = curve;
    film = ac.createGain(); film.connect(hp); hp.connect(sh); sh.connect(lp); lp.connect(master);
    buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // engine
    const a = ac.createOscillator(), b = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
    a.type = 'sawtooth'; b.type = 'square'; f.type = 'lowpass'; f.Q.value = 4; g.gain.value = 0; a.connect(f); b.connect(f); f.connect(g); g.connect(film); a.start(); b.start(); eng = { a, b, f, g };
    // shutter
    const s = ac.createBufferSource(), bp = ac.createBiquadFilter(), ch = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain(), bg = ac.createGain();
    s.buffer = buf; s.loop = true; bp.type = 'bandpass'; bp.frequency.value = 1500; ch.gain.value = 0.012; lfo.type = 'square'; lfo.frequency.value = 24; lg.gain.value = 0.01; lfo.connect(lg); lg.connect(ch.gain); lfo.start();
    bg.gain.value = 0; s.connect(bp); bp.connect(ch); ch.connect(bg); bg.connect(master); s.start(); bed = { g: bg, lfo };
    // siren
    const so = ac.createOscillator(), sg = ac.createGain(), sl = ac.createOscillator(), sa = ac.createGain(); so.type = 'triangle'; so.frequency.value = 760; sl.frequency.value = 2.4; sa.gain.value = 190; sl.connect(sa); sa.connect(so.frequency); sg.gain.value = 0; so.connect(sg); sg.connect(film); so.start(); sl.start(); siren = sg;
    const mg = ac.createGain(), ml = ac.createBiquadFilter(); mg.gain.value = 0; ml.type = 'lowpass'; mg.connect(ml); ml.connect(film); mus = { g: mg, lp: ml, next: 0, step: 0 };
  } catch { ac = null; }
}
// Leaving the game silences it; coming back brings it back. iOS can drop a resume made at once, or say 'running' with
// its clock stuck (WebKit bugs 202846, 263627), so resume after a moment, then kick it once if the clock hasn't moved.
let timer = 0;
const leave = () => { clearTimeout(timer); if (ac) ac.suspend().catch(() => {}); };
function back() {
  clearTimeout(timer); if (!ac || !on || document.hidden) return;
  timer = setTimeout(() => { if (!on) return; const t = ac.currentTime; ac.resume().catch(() => {});
    timer = setTimeout(() => { if (!on || ac.currentTime > t) return; ac.suspend().catch(() => {}); ac.resume().catch(() => {}); }, 500); }, 300);
}
document.addEventListener('visibilitychange', () => (document.hidden ? leave() : back())); addEventListener('pagehide', leave); addEventListener('pageshow', back);

function out(pan, to) { if (!pan || !ac.createStereoPanner) return to; const p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); p.connect(to); return p; }
function tone(f0, f1, dur, vol, type = 'square', pan = 0, at = 0, to = film) {
  const t = at || now(), o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.detune.value = Math.sin(t * 3.4) * 7;
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0006, t + dur); o.connect(g); g.connect(out(pan, to)); o.start(t); o.stop(t + dur + 0.03);
}
function noise(dur, type, f0, f1, vol, pan = 0, at = 0, to = film, q = 1) {
  const t = at || now(), s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = buf; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0006, t + dur); s.connect(f); f.connect(g); g.connect(out(pan, to)); s.start(t, Math.random()); s.stop(t + dur + 0.02);
}

const SCALE = [0, 3, 5, 7, 10], note = (root, n) => root * 2 ** ((SCALE[((n % 5) + 5) % 5] + 12 * Math.floor(n / 5)) / 12);
const PAN = (x) => (x - 215) / 230;
let crunch = 0;
function event(s, e) {
  if (!ready()) return;
  const t = now();
  switch (e.type) {
    case 'flinch': { const f = note(220, Math.min(14, s.chain)); tone(f * 2, f * 2, 0.16, 0.16, 'square', PAN(e.x)); tone(f * 3, f * 3, 0.1, 0.05 + e.late * 0.07, 'square', PAN(e.x), t + 0.06); noise(0.32, 'bandpass', 2600, 1500, 0.16 + e.late * 0.12, PAN(e.x), 0, film, 7); break; }
    case 'shave': noise(0.18, 'bandpass', 900, 4200, 0.28, e.side * 0.7, 0, film, 1.5); break;
    case 'wreck': if (t - crunch < 0.03) break; crunch = t; noise(0.2 + Math.min(0.3, e.n * 0.03), 'lowpass', 3800, 260, 0.5, PAN(e.x)); tone(170, 48, 0.2, 0.5, 'triangle', PAN(e.x)); for (let i = 0; i < 3; i++) tone(2600 + Math.random() * 3000, 2400, 0.05, 0.04, 'sine', PAN(e.x), t + 0.05 + Math.random() * 0.2); break;
    case 'scrape': noise(0.22, 'bandpass', 3400, 1800, 0.18, PAN(e.x), 0, film, 5); break;
    case 'boom': noise(1.3, 'lowpass', 2600, 60, 0.95, PAN(e.x)); tone(120, 28, 0.9, 0.9, 'triangle'); break;
    case 'strike': noise(1.1, 'lowpass', 5200, 120, 0.9); tone(150, 32, 0.8, 0.9, 'triangle'); [0, 2, 4, 7].forEach((n, i) => tone(note(220, n), note(220, n), 0.7, 0.13, 'square', 0, t + 0.05 + i * 0.05)); break;
    case 'glance': noise(0.16, 'bandpass', 1800, 700, 0.5, e.side * 0.6, 0, film, 2); break;
    case 'kick': tone(150, 420, 0.13, 0.42, 'triangle', PAN(e.x)); noise(0.14, 'bandpass', 1400, 3200, 0.4, PAN(e.x), 0, film, 2); break;
    case 'kickHit': { const f = note(220, Math.min(14, s.chain)); tone(f * 2, f * 2, 0.2, 0.18, 'square', PAN(e.x)); tone(f * 4, f * 4, 0.16, 0.08, 'square', PAN(e.x), t + 0.05); break; }
    case 'ram': noise(0.25, 'lowpass', 4000, 200, 0.6, PAN(e.x)); tone(220, 60, 0.18, 0.5, 'square', PAN(e.x)); break;
    case 'bounce': noise(0.5, 'lowpass', 3000, 120, 0.8); tone(300, 90, 0.4, 0.4, 'square'); break;
    case 'die': noise(1, 'lowpass', 5000, 80, 0.9); tone(130, 30, 0.8, 0.8, 'triangle'); for (let i = 0; i < 9; i++) noise(0.03, 'highpass', 1800, 1500, 0.22, 0, t + 0.5 + i * (0.05 + i * 0.012), master); break; // the reel flaps out
    case 'burn': noise(0.7, 'highpass', 600, 7000, 0.4); [0, 1, 2, 3, 4, 5].forEach((n) => tone(note(220, n + 3), note(220, n + 3), 0.3, 0.13, 'sawtooth', 0, t + n * 0.045)); break;
    case 'update': if (e.phase === 'after') [0, 2, 4].forEach((n, i) => tone(note(392, n), note(392, n), 0.25, 0.1, 'sine', 0, t + i * 0.09)); else if (e.phase) { tone(660, 660, 0.12, 0.1, 'sine'); tone(495, 495, 0.2, 0.1, 'sine', 0, t + 0.13); } break;
    case 'beat': [0, 2, 4, 5, 7, 9].forEach((n, i) => tone(note(330, n), note(330, n), 0.3, 0.11, 'square', 0, t + i * 0.06)); break;
    case 'vip': [7, 5, 7].forEach((n, i) => tone(note(330, n), note(330, n), 0.12, 0.08, 'triangle', 0, t + i * 0.1)); break;
    case 'revive': noise(0.6, 'bandpass', 300, 5000, 0.4); tone(110, 440, 0.5, 0.3, 'sawtooth'); break;
    case 'burnEnd': noise(0.5, 'bandpass', 5000, 300, 0.3); break;
    case 'chainLost': tone(330, 110, 0.35, 0.16, 'triangle'); break;
    case 'wall': tone(196, 196, 0.5, 0.16, 'sawtooth'); tone(185, 185, 0.5, 0.16, 'sawtooth'); break;
    case 'home': tone(220, 110, 2.6, 0.3, 'sine'); break;
    case 'pass': noise(0.5, 'bandpass', 2600, 500, 0.7, PAN(e.x), 0, film, 1.5); tone(420, 260, 0.45, 0.2, 'sawtooth', PAN(e.x)); break;
    case 'homeHit': noise(0.7, 'lowpass', 5000, 80, 1); tone(130, 30, 0.6, 0.9, 'triangle'); break;
    case 'homeSafe': [0, 2, 4, 5, 7].forEach((n, i) => tone(note(261, n), note(261, n), 1.4, 0.08, 'sine', 0, t + i * 0.18)); break;
  }
}

// chords per place, as semitones from A
const CH = { expressway: [[0, 3, 7], [-4, 0, 3], [3, 7, 10], [-2, 2, 5]], city: [[0, 3, 7], [0, 3, 8], [-2, 2, 5], [-5, -1, 2]], tunnel: [[0, 3, 7], [1, 5, 8], [0, 3, 7], [-2, 1, 5]],
  bridge: [[0, 3, 10], [-4, 0, 7], [-7, -4, 3], [-5, -2, 5]], suburbs: [[3, 7, 10], [-2, 2, 5], [-4, 0, 3], [0, 4, 7]] };
const hz = (n) => 110 * 2 ** (n / 12);
// st: { running, place, v, chain, burn, lead, quiet, dead }
function frame(st) {
  if (!ready()) return;
  const t = now(), run = st.running && !st.dead, heat = Math.min(1, st.chain / 22), burn = st.burn > 0;
  eng.a.frequency.setTargetAtTime(38 + st.v * 0.1, t, 0.08); eng.b.frequency.setTargetAtTime(19 + st.v * 0.05, t, 0.08); eng.f.frequency.setTargetAtTime(240 + st.v * 1.1, t, 0.1); eng.g.gain.setTargetAtTime(run ? 0.05 : 0, t, 0.12);
  bed.g.gain.setTargetAtTime(st.quiet ? 0.25 : 0.8, t, 0.3); bed.lfo.frequency.setTargetAtTime(st.dead ? 4 : 24, t, 0.5);
  siren.gain.setTargetAtTime(run && st.lead < 0.38 ? 0.05 + (0.38 - st.lead) * 0.22 : 0, t, 0.12);
  mus.g.gain.setTargetAtTime(run ? 0.55 : 0, t, run ? 0.3 : 0.05); mus.lp.frequency.setTargetAtTime(burn ? 7000 : 800 + heat * 4200, t, 0.25);
  if (!run || mus.next < t - 0.3) mus.next = t + 0.05; if (!run) return;
  const step = 60 / (112 + st.v * 0.055 + (burn ? 12 : 0)) / 4, prog = CH[st.place] || CH.expressway;
  while (mus.next < t + 0.12) {
    const i = mus.step % 16, c = prog[Math.floor(mus.step / 16) % 4], at = mus.next, v = (f, d, vol, ty) => tone(f, f, d, vol, ty, 0, at, mus.g);
    if (i % 4 === 0) { tone(170, 46, 0.14, 0.62, 'triangle', 0, at, mus.g); noise(0.015, 'highpass', 2000, 2000, 0.12, 0, at, mus.g); }
    if (i % 4 === 2 || (heat > 0.5 && i % 4 === 3)) v(hz(c[0]), step * 1.7, 0.2, 'sawtooth');
    if (heat > 0.12 && i % 8 === 4) noise(0.13, 'bandpass', 1900, 1300, 0.34, 0, at, mus.g);
    if (heat > 0.25) noise(0.03, 'highpass', 7000, 7000, i % 2 ? 0.05 : 0.1 * heat, 0, at, mus.g);
    if (heat > 0.38 || burn) v(hz(c[[0, 1, 2, 1, 0, 2, 1, 2][i % 8]] + 24), step * 1.2, 0.05 + 0.04 * heat, 'square');
    if (burn && i % 2 === 0) v(hz(c[2] + 36), step * 1.6, 0.05, 'sawtooth');
    if (i === 0) for (const n of c) v(hz(n + 12), step * 15, 0.045, 'triangle');
    mus.next += step; mus.step++;
  }
}
