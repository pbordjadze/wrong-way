// The voice: optional, sparse, never explains. At most one line every 20 to 32 s, plus big moments (6 s apart).
// A line rests 30 minutes once said. Measurements only choose which line fits; no line has a number in it.
// In Race the road (was Race the voice) it speaks in the first person, from its car. Online races stay quiet: that's your friend's.
import { T } from './config.js';
import { daysAway, nemesis } from './profile.js';

const L = {
  start: ['drive.', 'eyes up.', 'again.'],
  back: ['that fast?', 'you came straight back.', "didn't even blink."],
  away: ["you left. i didn't.", 'the road kept going without you.'],
  regular: ['you keep coming back.', 'every night now.'],
  nemesis: ["it's still out here.", 'it remembers you too.'],
  close: ['closer.', 'that was paint.', 'you felt that.'],
  streak: ["now you're showing off.", "keep going. i'm watching.", 'greedy.'],
  calm: ['breathe.', 'slow hands.', "nobody's chasing you. yet."],
  bait: ["you think you're good.", "don't get comfortable.", 'i see you.'],
  best: ['new road.', "nobody's been this far.", 'further than last time.'],
  windup: ['enough.', 'my turn.', 'you made me do this.'],
  survived: ['fine.', 'lucky.', "i'll remember that."],
  shield: ['that one was free.', "you won't get another."],
  // Race the voice, from its car
  cpuStart: ['you and me.', 'try to keep up.', 'i know how you drive.'],
  cpuAhead: ['i can see you in my mirror.', 'come on.', 'is that all?'],
  cpuBehind: ["i'm right behind you.", "don't look back.", "i'm coming."],
  cpuYouHit: ['oops.', 'i saw that.', 'keep your eyes open.'],
  cpuItHit: ["that didn't happen.", 'ow.', 'you saw nothing.'],
  cpuOiled: ['really?', 'cheap.'],
};
const BIG = new Set(['windup', 'survived', 'best', 'cpuOiled']);

// What the end screen says about the car that got you
export const END = {
  slate: "it was going straight. you weren't.",
  teal: 'it swayed. you guessed.',
  yellow: 'it blinked first.',
  white: 'you never saw it. that was the point.',
  hunter: 'it was looking for you.',
  amber: "it slowed down. you didn't.",
  black: 'lights off. eyes off.',
  tank: 'you brought a car to this.',
  rage: 'you made it angry.',
  shell: 'it aimed.',
};
export const RACE_END = { cpuWin: 'told you.', cpuLose: 'rematch.', win: 'first.', lose: 'second.' };

export function makeVoice(profile, mode, quickRetry) {
  const v = { profile, mode, next: T.VOICE.first, lastBig: -99, line: null };
  if (mode === 'online') return v;
  let open;
  if (mode === 'cpu') open = 'cpuStart';
  else if (quickRetry) open = 'back';
  else if ((daysAway(profile) ?? 0) > 2) open = 'away';
  else if (nemesis(profile) && Math.random() < 0.5) open = 'nemesis';
  else if (profile.days.length >= 3 && Math.random() < 0.3) open = 'regular';
  else open = 'start';
  v.opening = open;
  return v;
}

// Returns a line to show now, or null. `busy` is true while a caption is still on screen.
export function voiceTick(v, s, busy) {
  if (v.mode === 'online' || !v.profile.settings.voice) return null;
  const big = [];
  let want = null;
  if (v.opening && s.t > 1.2 && !busy) { const k = v.opening; v.opening = null; return say(v, s, k, false); }
  for (const e of s.events) {
    if (e.type === 'rageWindup' && Math.random() < 0.35) big.push('windup'); // mostly the music cutting out says it
    if (e.type === 'rageSurvived') big.push('survived');
    if (e.type === 'passBest') big.push('best');
    if (e.type === 'oilHit' && e.who === 'cpu') big.push('cpuOiled');
    if (e.type === 'shieldPop' && e.who === 'me') want ||= 'shield';
    if (e.type === 'crash' && v.mode === 'cpu') want ||= e.who === 'me' ? 'cpuYouHit' : 'cpuItHit';
    if (e.type === 'close' && e.who === 'me') want ||= e.streak >= 3 ? 'streak' : Math.random() < 0.4 ? 'close' : null;
  }
  if (big.length && !busy && s.t - v.lastBig > T.VOICE.bigGap) return say(v, s, big[0], true);
  if (busy || s.t < v.next) return null;
  if (!want && s.t > v.next + 4) { // nothing happened worth a line: something about how it's going
    if (v.mode === 'cpu') {
      const d = (s.dist - s.rivals[0].lost) - (s.dist - s.me.lost);
      want = d > 8 ? 'cpuAhead' : d < -8 ? 'cpuBehind' : null;
    } else want = s.calm > 0.35 ? 'calm' : s.heat > 0.45 ? 'bait' : null;
  }
  return want ? say(v, s, want, false) : null;
}

function say(v, s, kind, big) {
  const now = Date.now(), said = v.profile.said;
  const free = L[kind].filter((l) => !(now - (said[l] || 0) < T.VOICE.rest * 1000));
  if (!free.length) return null;
  const line = free[Math.floor(Math.random() * free.length)];
  said[line] = now;
  for (const k of Object.keys(said)) if (now - said[k] > T.VOICE.rest * 1000) delete said[k];
  const [a, b] = T.VOICE.gap;
  v.next = s.t + a + Math.random() * (b - a);
  if (big) v.lastBig = s.t;
  return line;
}
