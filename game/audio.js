// Every sound is synthesized with Web Audio; nothing to download. Starts on the first tap (browsers insist).
// Music follows the mood: calm is slower, darker and quieter; bait is faster and brighter with a heartbeat.
// It cuts out before a rage attack and comes back as a drone while the attack lasts.

let ac = null, master = null, noiseBuf = null, eng = null, mus = null, on = true, lastWhoosh = 0;

export const audio = {
  get on() { return on; },
  set on(v) { on = v; if (ac) (v ? ac.resume() : ac.suspend()).catch(() => {}); if (v) start(); },
  start,
  engine, music, sfx,
};

function start() {
  if (!on) return;
  if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try {
    ac = new AC();
    master = ac.createGain(); master.gain.value = 0.55; master.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const a = ac.createOscillator(), b = ac.createOscillator(), lp = ac.createBiquadFilter(), g = ac.createGain(), g2 = ac.createGain();
    a.type = 'sawtooth'; b.type = 'square'; lp.type = 'lowpass'; lp.Q.value = 4; g.gain.value = 0; g2.gain.value = 0.35;
    a.connect(lp); b.connect(g2); g2.connect(lp); lp.connect(g); g.connect(master); a.start(); b.start();
    eng = { a, b, lp, g };
  } catch { ac = null; }
}

const now = () => ac.currentTime;
function out(pan = 0, to = master) {
  if (!ac.createStereoPanner) return to;
  const p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); p.connect(to); return p;
}
function tone(f0, f1, dur, vol, type = 'square', pan = 0, delay = 0, to = master, at = null) {
  const t0 = (at ?? now()) + delay, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t0);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0006, t0 + dur);
  o.connect(g); g.connect(out(pan, to)); o.start(t0); o.stop(t0 + dur + 0.05);
}
function noise(dur, type, f0, f1, vol, pan = 0, to = master, at = null) {
  const t0 = at ?? now(), src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  src.buffer = noiseBuf; f.type = type; f.Q.value = 1.2;
  f.frequency.setValueAtTime(f0, t0); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t0 + dur);
  g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0006, t0 + dur);
  src.connect(f); f.connect(g); g.connect(out(pan, to)); src.start(t0); src.stop(t0 + dur + 0.02);
}

function engine(speed, running, calm) {
  if (!ac || !on) return;
  const t = now(), f = 42 + speed * 0.09;
  eng.a.frequency.setTargetAtTime(f, t, 0.08); eng.b.frequency.setTargetAtTime(f * 0.5, t, 0.08);
  eng.lp.frequency.setTargetAtTime((220 + speed * 0.9) * (1 - 0.5 * calm), t, 0.1);
  eng.g.gain.setTargetAtTime(running ? 0.06 * (1 - 0.5 * calm) : 0, t, 0.15);
  master.gain.setTargetAtTime(0.55 * (1 - 0.35 * calm), t, 0.3);
}

// A small sequencer in A minor: i - VI - III - VII (Am F C G), sixteen steps a bar.
// Layers come in with heat: kick and bass first, then hats and claps, then a lead that climbs.
// Calm strips it back to a pad and a slow pulse.
const CHORDS = [[110, 130.81, 164.81], [87.31, 110, 130.81], [130.81, 164.81, 196], [98, 123.47, 146.83]];
const LEAD = [0, 2, 1, 2, 0, 1, 2, 1]; // chord-tone pattern for the lead, a step every two sixteenths
function music({ heat, calm, running, rage }) {
  if (!ac || !on) return;
  if (!mus) {
    mus = { g: ac.createGain(), lp: ac.createBiquadFilter(), next: now() + 0.1, step: 0 };
    mus.g.gain.value = 0; mus.lp.type = 'lowpass'; mus.g.connect(mus.lp); mus.lp.connect(master);
  }
  const t = now(), silent = rage === 'windup';
  mus.g.gain.setTargetAtTime(running && !silent ? 0.5 : 0, t, silent ? 0.05 : running ? 0.6 : 0.25);
  mus.lp.frequency.setTargetAtTime(600 + heat * 5200 + (rage === 'attack' ? 2500 : 0) - calm * 300, t, 0.4);
  if (!running || silent) { mus.next = t + 0.1; return; }
  const bpm = rage === 'attack' ? 170 : 104 + heat * 44 - calm * 26, st = 60 / bpm / 4;
  while (mus.next < t + 0.15) {
    const i = mus.step % 16, bar = Math.floor(mus.step / 16), ch = CHORDS[bar % 4], at = mus.next, g = mus.g;
    const v = (f0, f1, dur, vol, type) => tone(f0, f1, dur, vol, type, 0, 0, g, at);
    const nz = (dur, f, vol) => noise(dur, 'highpass', f, f, vol, 0, g, at);
    if (rage === 'attack') {
      if (i % 2 === 0) v(140, 40, 0.14, 0.55, 'sine');
      if (i % 8 === 0) v(ch[0] / 2, ch[0] / 2.1, st * 8, 0.22, 'sawtooth');
      if (i % 4 === 2) nz(0.1, 1500, 0.22);
      v(ch[(i * 5) % 3] * 4, ch[(i * 5) % 3] * 4, st * 0.7, 0.03, 'square');
    } else {
      if (calm < 0.6 && (i % 4 === 0 || (heat > 0.5 && i === 14))) v(130, 42, 0.16, 0.5 * (1 - calm), 'sine');
      if (calm < 0.85 && (i % 4 === 0 || (heat > 0.35 && i % 4 === 3))) v(ch[0] / 2, ch[0] / 2, st * 1.8, 0.15, 'sawtooth');
      if (heat > 0.15 && i % 2 === 1) nz(0.04, 7000, 0.05 * heat);
      if (heat > 0.3 && i % 8 === 4) nz(0.12, 1500, 0.16 * heat);
      if (calm < 0.4 && i % 2 === 0) { const n = ch[LEAD[(i / 2) % 8]] * (heat > 0.6 ? 4 : 2); v(n, n, st * 1.6, 0.03 + heat * 0.02, 'triangle'); }
      if (calm > 0.15 && i === 0) for (const f of ch) v(f, f, st * 16, 0.05 * calm + 0.01, 'sine');
      if (heat > 0.55 && i % 8 === 0) { v(75, 42, 0.13, 0.05 + heat * 0.1, 'sine'); tone(68, 38, 0.11, 0.04 + heat * 0.08, 'sine', 0, 0.15, g, at); } // heartbeat
    }
    mus.next += st; mus.step++;
  }
}

function sfx(name, x = 0, n = 0) {
  if (!ac || !on) return;
  switch (name) {
    case 'whoosh': { const t = performance.now(); if (t - lastWhoosh < 70) return; lastWhoosh = t; noise(0.22, 'bandpass', 2200, 500, 0.1, x); break; }
    case 'horn': { const b = 360 + Math.random() * 120; tone(b, b * 0.82, 0.38, 0.05, 'square', x); tone(b * 1.26, b * 1.03, 0.38, 0.04, 'square', x); break; }
    case 'close': tone(660 + n * 70, 990 + n * 90, 0.12, 0.05, 'triangle', x); break;
    case 'crunch': noise(0.6, 'lowpass', 2400, 120, 0.5, x); tone(110, 40, 0.4, 0.25, 'sine', x); break;
    case 'bump': noise(0.3, 'lowpass', 3200, 120, 0.3, x); tone(160, 40, 0.2, 0.15, 'sine', x); break;
    case 'pickup': [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.12, 0.05, 'triangle', 0, i * 0.06)); break;
    case 'shield': tone(1200, 300, 0.3, 0.08, 'triangle', x); break;
    case 'launch': noise(0.12, 'highpass', 3000, 6000, 0.05, x); break;
    case 'boom': noise(0.35, 'lowpass', 1800, 90, 0.3, x); break;
    case 'windup': tone(55, 30, 1.8, 0.25, 'sawtooth'); noise(1.8, 'lowpass', 200, 2000, 0.2); break;
    case 'survived': [440, 554, 659, 880, 1108].forEach((f, i) => tone(f, f, 0.18, 0.06, 'triangle', 0, i * 0.07)); break;
    case 'beep': tone(440, 440, 0.15, 0.06, 'square'); break;
    case 'go': tone(880, 880, 0.3, 0.08, 'square'); break;
  }
}
