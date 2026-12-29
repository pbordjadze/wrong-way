// Every sound is synthesized with Web Audio; nothing to download. Starts on the first tap (browsers insist).
//
// The film-era sound (one road, to match the scratched-film look). The run is a reel going through a projector:
//  - the bed: the projector's mains hum, its shutter fluttering at 24 frames a second, the optical soundtrack's hiss
//    and dust crackle. More crackle the angrier the road. The bed is always there; it is the "silence".
//  - everything else plays through the optical track: band-limited (no deep bass, no air), a little saturated, with
//    wow and flutter (pitch that drifts like a worn print). Like Norman McLaren's drawn sound, the synths are raw
//    shapes, not instruments.
//  - the music follows the road: minor when it's cold, major when it's warm, layers with heat, a drone in a rage.
//    Each place colours it: the tunnel echoes, the bridge rings, the desert strips it to a pulse and wind.
//  - each threat and mood has its own stinger, and a crash snaps the film: the music cuts and the reel flaps out.
// Every sound has a visual twin (Paul plays muted): the stingers land on the threats' own tells, the bed on the film's
// flicker and dust. Nothing here is the only way to learn anything.

let ac = null, master = null, film = null, noiseBuf = null, eng = null, mus = null, bed = null, on = true, lastWhoosh = 0;
let wowPhase = 0, duck = 1, slp = null;

export const audio = {
  get on() { return on; },
  set on(v) { on = v; if (ac) (v ? ac.resume() : ac.suspend()).catch(() => {}); if (v) start(); },
  start,
  engine, music, sfx, tick, sleep,
};

function start() {
  if (!on) return;
  if (ac) { if (ac.state !== 'running') ac.resume().catch(() => {}); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {} // iOS: sound on in the game means sound, even with the ringer switch on silent
    ac = new AC();
    master = ac.createGain(); master.gain.value = 0.6; master.connect(ac.destination);
    // the optical track: high-pass, low-pass, a soft clip
    const hp = ac.createBiquadFilter(), lp = ac.createBiquadFilter(), sh = ac.createWaveShaper();
    hp.type = 'highpass'; hp.frequency.value = 140; lp.type = 'lowpass'; lp.frequency.value = 4800; lp.Q.value = 0.9;
    sh.curve = clipCurve(2.4); sh.oversample = '2x';
    film = ac.createGain(); film.gain.value = 1; film.connect(hp); hp.connect(sh); sh.connect(lp); lp.connect(master);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // the engine: a rough two-oscillator drone, now through the optical track too
    const a = ac.createOscillator(), b = ac.createOscillator(), elp = ac.createBiquadFilter(), g = ac.createGain(), g2 = ac.createGain();
    a.type = 'sawtooth'; b.type = 'square'; elp.type = 'lowpass'; elp.Q.value = 5; g.gain.value = 0; g2.gain.value = 0.35;
    a.connect(elp); b.connect(g2); g2.connect(elp); elp.connect(g); g.connect(film); a.start(); b.start();
    eng = { a, b, lp: elp, g };
    startBed();
  } catch { ac = null; }
}
// Leaving the game (closing or switching away from the browser, another tab, a locked phone) silences it: the bed and the
// engine drone play on by themselves, and iOS keeps 'playback' audio going in the background.
// Coming back: iOS can drop a resume made at once, or say 'running' with its clock stuck (WebKit bugs 202846, 263627),
// so resume after a moment, then kick it once if the clock hasn't moved. A tap (start) also resumes.
let backTimer = 0;
const leave = () => { clearTimeout(backTimer); if (ac) ac.suspend().catch(() => {}); };
function back() {
  clearTimeout(backTimer);
  if (!ac || !on || document.hidden) return;
  backTimer = setTimeout(() => {
    if (!on) return;
    const t = ac.currentTime;
    ac.resume().catch(() => {});
    backTimer = setTimeout(() => {
      if (!on || ac.currentTime > t) return;
      ac.suspend().catch(() => {}); ac.resume().catch(() => {});
    }, 500);
  }, 300);
}
document.addEventListener('visibilitychange', () => (document.hidden ? leave() : back()));
addEventListener('pagehide', leave);
addEventListener('pageshow', back);
function clipCurve(k) { const n = 1024, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = Math.tanh(k * x) / Math.tanh(k); } return c; }

const now = () => ac.currentTime;
function out(pan = 0, to = film) {
  if (!ac.createStereoPanner) return to;
  const p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); p.connect(to); return p;
}
// wow and flutter: a slow drift plus a quick wobble, in cents, read when each note starts
const wow = (t) => Math.sin(t * 0.55 * Math.PI * 2 + wowPhase) * 7 + Math.sin(t * 6.3) * 2.5;
function tone(f0, f1, dur, vol, type = 'square', pan = 0, delay = 0, to = film, at = null) {
  const t0 = (at ?? now()) + delay, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t0); o.detune.value = wow(t0);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0006, t0 + dur);
  o.connect(g); g.connect(out(pan, to)); o.start(t0); o.stop(t0 + dur + 0.05);
}
function noise(dur, type, f0, f1, vol, pan = 0, to = film, at = null, q = 1.2) {
  const t0 = at ?? now(), src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  src.buffer = noiseBuf; src.loopStart = 0; f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t0); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t0 + dur);
  g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0006, t0 + dur);
  src.connect(f); f.connect(g); g.connect(out(pan, to)); src.start(t0, Math.random() * 1.5); src.stop(t0 + dur + 0.02);
}
const pop = (at, vol = 0.06, pan = (Math.random() - 0.5) * 0.6) => noise(0.004 + Math.random() * 0.006, 'highpass', 1500 + Math.random() * 3000, 1200, vol, pan, master, at); // a speck of dust on the track

// ---- the bed: hum, shutter flutter, hiss ----
function startBed() {
  const g = ac.createGain(); g.gain.value = 0; g.connect(master);
  const hum = ac.createGain(); hum.gain.value = 0.5; hum.connect(g);
  for (const [f, v] of [[60, 0.05], [120, 0.03], [180, 0.012]]) { const o = ac.createOscillator(), og = ac.createGain(); o.frequency.value = f; og.gain.value = v; o.connect(og); og.connect(hum); o.start(); }
  // the shutter: band-passed noise, its level chopped by a 24 Hz square (the rate it pulls frames)
  const src = ac.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
  const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1400; bp.Q.value = 0.8;
  const chop = ac.createGain(); chop.gain.value = 0.012;
  const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.type = 'square'; lfo.frequency.value = 24; lg.gain.value = 0.01; lfo.connect(lg); lg.connect(chop.gain); lfo.start();
  src.connect(bp); bp.connect(chop); chop.connect(g); src.start();
  const hs = ac.createBufferSource(); hs.buffer = noiseBuf; hs.loop = true; // the hiss
  const hf = ac.createBiquadFilter(); hf.type = 'highpass'; hf.frequency.value = 5200; const hg = ac.createGain(); hg.gain.value = 0.012;
  hs.connect(hf); hf.connect(hg); hg.connect(g); hs.start(0.7);
  // places: wind for the desert, a resonance for the tunnel, a ring for the bridge's grating
  const wind = ac.createBufferSource(); wind.buffer = noiseBuf; wind.loop = true;
  const wf = ac.createBiquadFilter(); wf.type = 'bandpass'; wf.Q.value = 3; wf.frequency.value = 500; const wg = ac.createGain(); wg.gain.value = 0;
  wind.connect(wf); wf.connect(wg); wg.connect(film); wind.start(0.3);
  bed = { g, hum, lfo, chop, wf, wg, nextPop: 0 };
}

function engine(speed, running, calm) {
  if (!ac || !on) return;
  const t = now(), f = 42 + speed * 0.09;
  eng.a.frequency.setTargetAtTime(f, t, 0.08); eng.b.frequency.setTargetAtTime(f * 0.5, t, 0.08);
  eng.lp.frequency.setTargetAtTime((260 + speed * 0.9) * (1 - 0.5 * calm), t, 0.1);
  eng.g.gain.setTargetAtTime(running ? 0.05 * (1 - 0.5 * calm) : 0, t, 0.15);
  master.gain.setTargetAtTime(0.6 * (1 - 0.3 * calm) * duck, t, 0.3);
}

// ---- the music: a small sequencer, sixteen steps a bar ----
const MINOR = [[110, 130.81, 164.81], [87.31, 110, 130.81], [130.81, 164.81, 196], [98, 123.47, 146.83]]; // Am F C G
const MAJOR = [[130.81, 164.81, 196], [98, 123.47, 146.83], [110, 130.81, 164.81], [87.31, 110, 130.81]]; // C G Am F
const LEAD = [0, 2, 1, 2, 0, 1, 2, 1];
let chordNow = MINOR[0];
// state: { heat, calm, running, rage, place, warm (-1..1), hush, lesson, broke }
function music(st) {
  if (!ac || !on) return;
  const { heat = 0, calm = 0, running, rage, place = 'city', warm = 0, hush = false, lesson = false, broke = false, guide = null } = st;
  if (!mus) {
    mus = { g: ac.createGain(), lp: ac.createBiquadFilter(), next: now() + 0.1, step: 0, echo: ac.createDelay(1), fb: ac.createGain(), wet: ac.createGain() };
    mus.g.gain.value = 0; mus.lp.type = 'lowpass'; mus.g.connect(mus.lp); mus.lp.connect(film);
    mus.echo.delayTime.value = 0.19; mus.fb.gain.value = 0.42; mus.wet.gain.value = 0; // the tunnel's echo
    mus.lp.connect(mus.wet); mus.wet.connect(mus.echo); mus.echo.connect(mus.fb); mus.fb.connect(mus.echo); mus.echo.connect(film);
  }
  const t = now(), silent = rage === 'windup' || hush || broke;
  // the bed: always on in a run, louder when the music holds its breath; the shutter slows when the film breaks
  bed.g.gain.setTargetAtTime(running || hush ? (silent ? 1 : 0.55) : 0.3, t, 0.2);
  bed.lfo.frequency.setTargetAtTime(broke ? 3 : rage === 'windup' ? 14 : 24, t, broke ? 0.6 : 0.3);
  bed.wg.gain.setTargetAtTime(running && place === 'desert' ? 0.06 : 0, t, 0.8);
  bed.wf.frequency.setTargetAtTime(380 + 300 * Math.sin(t * 0.4), t, 0.5);
  mus.wet.gain.setTargetAtTime(running && place === 'tunnel' ? 0.45 : 0, t, 0.5);
  // dust crackle: more of it the angrier the road
  if (running && t > bed.nextPop) { pop(t + 0.01, 0.03 + 0.05 * heat); bed.nextPop = t + (0.05 + Math.random() * (0.5 - 0.3 * heat)); }

  mus.g.gain.setTargetAtTime(running && !silent ? (lesson ? 0.25 : 0.5) : 0, t, silent ? 0.04 : running ? 0.6 : 0.25);
  mus.lp.frequency.setTargetAtTime(700 + heat * 3800 + (rage === 'attack' ? 1800 : 0) - calm * 300 + (place === 'bridge' ? 800 : 0) + (guide && guide.on ? 600 : 0), t, 0.4); // the safe grain's song: the music opens up while you're on the line
  if (!running || silent) { mus.next = t + 0.1; return; }
  const bpm = rage === 'attack' ? 168 : 100 + heat * 44 - calm * 24, stp = 60 / bpm / 4;
  const prog = warm > 0.25 ? MAJOR : MINOR, sparse = place === 'desert' || lesson;
  while (mus.next < t + 0.15) {
    const i = mus.step % 16, bar = Math.floor(mus.step / 16), ch = prog[bar % 4], at = mus.next, g = mus.g;
    chordNow = ch;
    const v = (f0, f1, dur, vol, type) => tone(f0, f1, dur, vol, type, 0, 0, g, at);
    const nz = (dur, f, vol) => noise(dur, 'highpass', f, f, vol, 0, g, at);
    // the safe grain's bell (grain.js): a small bell over the music, outside its filter so it carries. The root while
    // you're on the line, higher for right, lower for left; it rings on the beat, and at once when the line picks a
    // new lane (half a second before it moves)
    if (guide && (i % 4 === 0 || guide.d !== mus.lastD)) {
      const f = 2 * (guide.d === 0 ? ch[0] * 4 : guide.d === 1 ? ch[1] * 4 : guide.d >= 2 ? ch[2] * 4 : guide.d === -1 ? ch[2] * 2 : ch[1] * 2);
      const vol = guide.on ? 0.07 : 0.09;
      tone(f, f, 0.55, vol, 'sine', 0, 0, film, at); tone(f * 2.76, f * 2.76, 0.18, vol * 0.3, 'sine', 0, 0, film, at); // a struck bell: the note and its bright partial
      mus.lastD = guide.d;
    }
    if (rage === 'attack') { // a drone and a hammer
      if (i % 2 === 0) v(150, 60, 0.12, 0.5, 'square');
      if (i % 8 === 0) v(ch[0], ch[0] * 0.97, stp * 8, 0.2, 'sawtooth');
      if (i % 4 === 2) nz(0.08, 1800, 0.2);
      v(ch[(i * 5) % 3] * 4, ch[(i * 5) % 3] * 4, stp * 0.7, 0.03, 'square');
    } else {
      // the "kick" is a thump in the track's band, since the optical track has no sub-bass
      if (!sparse && calm < 0.6 && (i % 4 === 0 || (heat > 0.5 && i === 14))) v(180, 70, 0.12, 0.45 * (1 - calm), 'triangle');
      if (sparse && i % 8 === 0) v(180, 70, 0.12, 0.3, 'triangle');
      if (!sparse && calm < 0.85 && (i % 4 === 0 || (heat > 0.35 && i % 4 === 3))) v(ch[0], ch[0], stp * 1.8, 0.13, 'sawtooth');
      if (!sparse && heat > 0.15 && i % 2 === 1) nz(0.03, 6000, 0.05 * heat);
      if (!sparse && heat > 0.3 && i % 8 === 4) nz(0.1, 1600, 0.15 * heat);
      if (!sparse && calm < 0.4 && i % 2 === 0) { const n = ch[LEAD[(i / 2) % 8]] * (heat > 0.6 ? 4 : 2); v(n, n, stp * 1.6, 0.03 + heat * 0.02, place === 'bridge' ? 'triangle' : 'square'); }
      if (place === 'bridge' && i === 8) v(ch[2] * 8, ch[2] * 8, 0.5, 0.025, 'sine'); // the bridge rings
      if ((calm > 0.15 || warm > 0.25 || sparse) && i === 0) for (const f of ch) v(f * 2, f * 2, stp * 16, 0.04 * Math.max(calm, 0.5) + 0.01, 'triangle');
      if (heat > 0.55 && i % 8 === 0) { v(90, 55, 0.12, 0.05 + heat * 0.1, 'triangle'); tone(82, 50, 0.1, 0.04 + heat * 0.08, 'triangle', 0, 0.15, g, at); } // heartbeat
    }
    mus.next += stp; mus.step++;
  }
}

// ---- per frame: the tells that tick (each blinker click lands on a blink you can see) ----
const blinkOn = new WeakMap();
function tick(s, panX) {
  if (!ac || !on || !s) return;
  for (const c of s.cars) {
    if (c.flung || c.y < -c.h || c.y > s.H) continue;
    const lit = (c.kind === 'yellow' && c.blink > 0 && Math.floor(c.blink * 8) % 2 === 0) || (c.signal && s.t - c.signalT < 1.2 && Math.floor(s.t * 8) % 2 === 0);
    if (lit && !blinkOn.get(c)) { const p = panX(c.x + c.w / 2); tone(2600, 1900, 0.025, 0.05, 'square', p); noise(0.02, 'bandpass', 3000, 2500, 0.05, p); }
    blinkOn.set(c, !!lit);
  }
  if (s.narrow) { // cones: a wooden clack for each one laid
    if (s.narrow.step !== (tick.cone ?? -1)) { tick.cone = s.narrow.step; const p = s.narrow.side * 0.6; noise(0.03, 'bandpass', 900, 700, 0.25, p, film, null, 4); tone(620, 420, 0.04, 0.08, 'triangle', p); }
  } else tick.cone = -1;
}

// ---- stingers and one-shots ----
const inKey = (n) => { const scale = [...chordNow, ...chordNow.map((f) => f * 2), ...chordNow.map((f) => f * 4)]; return scale[Math.min(scale.length - 1, n)]; };
function horn(base, pan, vol = 0.05, dur = 0.38) { tone(base, base * 0.9, dur, vol, 'square', pan); tone(base * 1.26, base * 1.12, dur, vol * 0.8, 'square', pan); }
function reelFlap(at, n, from, to) { let t = at; for (let i = 0; i < n; i++) { const gap = from + (to - from) * (i / n); noise(0.025, 'bandpass', 1200, 900, 0.18 * (1 - i / n), 0, master, t, 2); t += gap; } }
function sfx(name, x = 0, n = 0) {
  if (!ac || !on) return;
  const t = now();
  switch (name) {
    case 'whoosh': { const p = performance.now(); if (p - lastWhoosh < 70) return; lastWhoosh = p; noise(0.22, 'bandpass', 2200, 500, 0.1, x); break; }
    case 'horn': horn(360 + Math.random() * 120, x); break;
    case 'npcHonk': horn(300 + Math.random() * 160, x, 0.03, 0.22); break;
    case 'close': { const f = inKey(3 + Math.min(5, n)); tone(f, f * 1.5, 0.12, 0.05, 'triangle', x); break; } // rises up the chord with the streak
    case 'coin': { const f = inKey(2 + Math.min(6, n)); tone(f * 2, f * 2, 0.16, 0.05, 'triangle', x); tone(f * 4, f * 4, 0.08, 0.02, 'sine', x, 0.02); break; } // a music box
    case 'crunch': noise(0.6, 'lowpass', 2400, 160, 0.5, x); tone(160, 60, 0.4, 0.25, 'triangle', x); break;
    case 'bump': noise(0.3, 'lowpass', 3200, 160, 0.3, x); tone(200, 70, 0.2, 0.15, 'triangle', x); break;
    case 'crash': // the film snaps: a crunch, a hard pop, the reel flapping out
      noise(0.6, 'lowpass', 2400, 160, 0.5, x); tone(160, 60, 0.4, 0.25, 'triangle', x);
      pop(t + 0.02, 0.4, 0); reelFlap(t + 0.12, 14, 0.04, 0.16); break;
    case 'pickup': [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.12, 0.05, 'triangle', 0, i * 0.06)); break;
    case 'shield': tone(1200, 300, 0.3, 0.08, 'triangle', x); break;
    case 'launch': noise(0.12, 'highpass', 3000, 6000, 0.05, x); break;
    case 'boom': noise(0.35, 'lowpass', 1800, 140, 0.3, x); break;
    case 'windup': tone(90, 50, 1.8, 0.2, 'sawtooth'); noise(1.8, 'lowpass', 200, 2000, 0.2); break;
    case 'survived': [440, 554, 659, 880, 1108].forEach((f, i) => tone(f, f, 0.18, 0.06, 'triangle', 0, i * 0.07)); pop(t, 0.2, 0); break;
    case 'beep': tone(440, 440, 0.15, 0.06, 'square'); break;
    case 'go': tone(880, 880, 0.3, 0.08, 'square'); break;
    // threats: each its own shape, landing on its own visual tell
    case 'tailgater': tone(70, 110, 1.4, 0.16, 'sawtooth', 0); tone(72, 113, 1.4, 0.1, 'square', 0); [0, 0.22].forEach((d) => tone(1500, 1500, 0.08, 0.04, 'square', 0, 0.9 + d)); break; // a growl from behind, then the high beams flash
    case 'convoy': [110, 104, 117].forEach((f, i) => tone(f * 2, f * 1.9, 0.45, 0.08, 'square', [-0.6, 0.6, 0][i], i * 0.16)); break; // three horns closing in
    case 'truck': noise(0.5, 'highpass', 5000, 3000, 0.18, x); horn(146, x, 0.08, 0.9); break; // air brakes, then the big horn
    case 'narrowing': [0, 0.08, 0.16].forEach((d) => noise(0.03, 'bandpass', 900, 700, 0.22, 0, film, t + d, 4)); break;
    case 'hush': pop(t, 0.3, 0); tone(220, 216, 2.6, 0.02, 'sine'); break; // the needle lifts; only the projector is left
    case 'hushEnd': for (let i = 0; i < 6; i++) horn(280 + i * 37, (i / 5) * 1.6 - 0.8, 0.045, 0.6); for (let i = 0; i < 6; i++) pop(t + i * 0.03, 0.15); break; // every horn at once
    case 'highbeams': tone(500, 2600, 0.5, 0.05, 'sine', x); pop(t + 0.5, 0.3, x); break; // a flashbulb charging, then the flash
    case 'feinted': tone(660, 560, 0.12, 0.05, 'square', x); tone(560, 470, 0.18, 0.05, 'square', x, 0.13); break; // nyeh-nyeh
    case 'trail': chordNow.concat(chordNow.map((f) => f * 2)).forEach((f, i) => tone(f * 4, f * 4, 0.2, 0.025, 'triangle', 0, i * 0.07)); break; // a music box: the gold path
    case 'parting': for (const f of [chordNow[0], chordNow[2]]) tone(f * 2, f * 2, 1.6, 0.04, 'triangle'); break; // an open fifth: the road makes room
    case 'pullout': [0, 0.12, 0.24, 0.36].forEach((d) => noise(0.06, 'lowpass', 600, 300, 0.12, x, film, t + d)); tone(60, 90, 0.6, 0.06, 'sawtooth', x, 0.45); break; // a starter cranking
    case 'swap': [0, 0.18, 0.36].forEach((d, i) => tone(chordNow[0] * (i === 1 ? 3 : 2), chordNow[0] * 2, 0.14, 0.06, 'square', 0, d)); break;
    case 'lorryWarn': // tyres screaming somewhere ahead, and the picture slipping
      { const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); src.buffer = noiseBuf; f.type = 'bandpass'; f.Q.value = 9;
        for (let i = 0; i <= 16; i++) f.frequency.setValueAtTime(2200 + Math.sin(i * 1.7) * 500 + i * 40, t + i * 0.1);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.3, t + 0.6); g.gain.exponentialRampToValueAtTime(0.001, t + 1.7);
        src.connect(f); f.connect(g); g.connect(film); src.start(t); src.stop(t + 1.8); }
      tone(90, 50, 1.6, 0.15, 'sawtooth'); break;
    // moods: one short phrase each, landing on the mood's ring
    case 'mood:irritated': tone(98, 92, 0.25, 0.1, 'sawtooth'); tone(104, 98, 0.25, 0.08, 'sawtooth'); break; // a buzz
    case 'mood:gloating': [311, 294, 277, 220].forEach((f, i) => tone(f, f * 0.97, i === 3 ? 0.5 : 0.2, 0.06, 'sawtooth', 0, i * 0.22)); break; // wah wah wah waaah
    case 'mood:smug': tone(392, 392, 0.1, 0.04, 'square'); tone(523, 523, 0.18, 0.04, 'square', 0, 0.11); break;
    case 'mood:sulking': tone(196, 147, 0.9, 0.05, 'triangle'); break; // a sigh
    case 'mood:warming': chordNow.forEach((f, i) => tone(f * 4, f * 4, 0.6, 0.025, 'sine', 0, i * 0.05)); break; // a chime
    case 'mood:laughing': [0, 0.1, 0.2, 0.3].forEach((d) => tone(700, 600, 0.07, 0.04, 'square', 0, d)); break;
    default: if (name.startsWith('mood:')) tone(chordNow[1] * 2, chordNow[1] * 2, 0.4, 0.03, 'triangle');
  }
}

// ---- Sleep (idea/sleep): no beat at all. A syrupy, screwed wash that swings side to side ----
// Paul, round two: "it's still a driving beat... focus more on what makes something a slow hypnotic sleepy experience",
// with DJ Screw as the blueprint. What the reading said (sources in looks/sleep.md):
//  - music people pick for sleep is slower (about 60-80 BPM), quieter, darker (brightness is the biggest tell),
//    mostly major, instrumental, with few accents, often with rain or surf under it;
//  - Screw slowed records to 60-70 BPM and pitched them down ("a mellow, heavy sound"; slowing "adds space and
//    bottom") and played two copies against each other, repeating phrases (the chop);
//  - bilateral stimulation is sound and sight going slowly left and right, "not too fast".
// So: soft major-seventh chords, pitched down and sagging like a slowed tape, swelling in over seconds with no attack;
// two copies of the wash, one a few drifting milliseconds behind on the other side, swinging across your ears; a
// slow phrase that sometimes catches and repeats, softly; a bowl tone at each end of the swing, left then right, in
// time with the light on screen; surf under it all that rises as you breathe in. The tempo itself slows as you go.
// level 0..1 is how present it is, p 0..1 how far the wind-down is, breath 0..1 the breathing guide, pan -1..1 the swing.
// It goes straight to the speakers, not through the film's optical track, so the low end survives.
function sleep({ level = 0, p = 0, breath = 0, pan = 0 } = {}) {
  if (!ac || !on) return;
  const t = now();
  duck = 1 - 0.98 * Math.min(1, level * 1.5); // the game's own music and engine sink away first
  if (!slp) {
    if (level <= 0) return;
    const out = ac.createGain(); out.gain.value = 0; out.connect(ac.destination);
    // surf: brown noise through a lowpass that opens as you breathe in
    const len = ac.sampleRate * 4, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
    let last = 0; for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
    const src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 300; lp.Q.value = 0.4;
    const sg = ac.createGain(); sg.gain.value = 0; src.connect(lp); lp.connect(sg); sg.connect(out); src.start();
    // the wash: everything tonal goes in here, through a dark filter, then out as two copies
    const wash = ac.createGain(), dark = ac.createBiquadFilter(); dark.type = 'lowpass'; dark.frequency.value = 900; dark.Q.value = 0.7;
    wash.connect(dark);
    const pa = pannerOr(out), pb = pannerOr(out), ga = ac.createGain(), gb = ac.createGain(); ga.gain.value = 0.62; gb.gain.value = 0.5;
    dark.connect(ga); ga.connect(pa.node);
    const dl = ac.createDelay(0.2); dl.delayTime.value = 0.045; // the second copy, a little behind
    const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = 0.06; lg.gain.value = 0.018; lfo.connect(lg); lg.connect(dl.delayTime); lfo.start(); // drifting against the first
    dark.connect(dl); dl.connect(gb); gb.connect(pb.node);
    // a long, dark tail so nothing ever stops dead
    const tail = ac.createDelay(1.5), fb = ac.createGain(), tl = ac.createBiquadFilter(); tail.delayTime.value = 0.92; fb.gain.value = 0.45; tl.type = 'lowpass'; tl.frequency.value = 600;
    dark.connect(tail); tail.connect(tl); tl.connect(fb); fb.connect(tail); const tg = ac.createGain(); tg.gain.value = 0.35; tl.connect(tg); tg.connect(out);
    // the drone: a low fifth, detuned so it beats very slowly
    const dg = ac.createGain(); dg.gain.value = 0; dg.connect(out);
    for (const [f, v, det] of [[ROOT / 2, 0.5, 0], [ROOT / 2, 0.35, 4], [ROOT * 0.75, 0.2, -3]]) {
      const o = ac.createOscillator(), og = ac.createGain(); o.type = 'sine'; o.frequency.value = f; o.detune.value = det; og.gain.value = v; o.connect(og); og.connect(dg); o.start();
    }
    slp = { out, lp, sg, dg, wash, dark, pa, pb, next: t + 0.5, bar: 0, side: 0, chord: CHORDS[0] };
  }
  slp.out.gain.setTargetAtTime(Math.max(0, Math.min(1, level)), t, 1.5);
  slp.sg.gain.setTargetAtTime(0.04 + 0.26 * breath, t, 0.4);
  slp.lp.frequency.setTargetAtTime(160 + 440 * breath, t, 0.5);
  slp.dg.gain.setTargetAtTime(0.09 * (1 - 0.4 * p), t, 1);
  slp.dark.frequency.setTargetAtTime(900 - 450 * p, t, 2); // darker as you go
  slp.pa.set(pan * 0.55, t); slp.pb.set(-pan * 0.55, t); // swangin': the two copies swing past each other
  // a bowl tone at each end of the swing, on that side
  const side = pan > 0.96 ? 1 : pan < -0.96 ? -1 : 0;
  if (side && side !== slp.side && level > 0.2) bowl(side, t, p);
  if (side) slp.side = side;
  washTick(t, p);
}
function pannerOr(to) {
  if (!ac.createStereoPanner) return { node: to, set() {} };
  const n = ac.createStereoPanner(); n.connect(to);
  return { node: n, set(v, t) { n.pan.setTargetAtTime(Math.max(-1, Math.min(1, v)), t, 0.25); } };
}
// D major sevenths, then down: Dmaj7, Bm9, Gmaj7, A6sus, all pitched ~3 semitones down (screwed)
const SCREW = 0.84, ROOT = 146.83 * SCREW;
const CHORDS = [[146.83, 185, 220, 277.18], [123.47, 146.83, 185, 277.18], [98, 146.83, 196, 246.94], [110, 146.83, 185, 220]].map((c) => c.map((f) => f * SCREW));
const PHRASE = [[0, 3], [2, 2], [1, 3]]; // chord-tone index, octave up from it, in beats; a slow falling phrase
function washTick(t, p) {
  const bpm = 64 - 14 * p, beat = 60 / bpm, barLen = beat * 8; // two slow bars a chord, and slower still as you go
  while (slp.next < t + 0.5) {
    const at = slp.next, ch = CHORDS[slp.bar % CHORDS.length]; slp.chord = ch; slp.bar++;
    for (const [i, f] of ch.entries()) swell(f, at, barLen * 1.35, i === 0 ? 0.05 : 0.032, i % 2 ? 'triangle' : 'sine');
    swell(ch[0] / 2, at, barLen * 1.3, 0.07, 'sine'); // the bottom
    if (slp.bar % 2 === 0) { // the phrase, every other chord, an octave up, soft as breath
      let bt = at + beat * 2;
      for (const [k, len] of PHRASE) { swell(ch[k] * 2, bt, beat * len * 1.4, 0.018, 'sine', 0.35); bt += beat * len; }
      if (Math.random() < 0.45) { const f = ch[PHRASE[PHRASE.length - 1][0]] * 2; swell(f, bt, beat * 1.2, 0.013, 'sine', 0.3); swell(f, bt + beat * 0.75, beat * 1.5, 0.009, 'sine', 0.3); } // the chop: it catches, and repeats
    }
    slp.next += barLen;
  }
}
// a note with no attack: it swells in, sags in pitch like a slowed tape, and fades out long
function swell(f, at, dur, vol, type = 'sine', rise = null) {
  const o = ac.createOscillator(), g = ac.createGain(), a = rise ?? Math.min(2.5, dur * 0.3);
  o.type = type; o.frequency.value = f; o.detune.setValueAtTime(0, at); o.detune.linearRampToValueAtTime(-22, at + dur);
  g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + a); g.gain.setTargetAtTime(0.0001, at + a + dur * 0.2, dur * 0.25);
  o.connect(g); g.connect(slp.wash); o.start(at); o.stop(at + dur * 1.6 + 1);
}
function bowl(side, t, p) { // soft singing-bowl tone: two close sines, no click, panned to that ear
  const f = slp.chord[side > 0 ? 2 : 1] * 2, g = ac.createGain(), pn = pannerOr(slp.out);
  pn.set(side * 0.85, t); if (pn.node.pan) pn.node.pan.value = side * 0.85;
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.03 * (1 - 0.5 * p), t + 0.25); g.gain.setTargetAtTime(0.0001, t + 0.3, 1.1);
  g.connect(pn.node);
  for (const m of [1, 1.004, 2.76]) { const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = f * m; const og = ac.createGain(); og.gain.value = m > 2 ? 0.12 : 0.5; o.connect(og); og.connect(g); o.start(t); o.stop(t + 6); }
}
