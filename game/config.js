// Every tuning number in one place. Distances are world pixels unless named in metres; 20 px = 1 m.
// The world is H tall and W wide (main.js picks W from the screen; races use RACE_W so both phones match).

// Bump RELEASE with each change you ship; the home screen shows it next to the build's hash.
export const RELEASE = 13;

export const T = {
  H: 860,
  RACE_W: 430,
  PX_PER_M: 20,
  LANE_PX: 50, // target lane width: wider screens get more lanes, cars stay small

  // idea/sleep: a run that winds you down instead of hooking you. Seconds to wind all the way down, the speed it
  // settles at, and how long the late-night Endless lets you play before it starts winding you down unasked.
  SLEEP: { S: 300, MIN: 60, NIGHT_AFTER_S: 90, NIGHT_FROM: 23, NIGHT_TO: 5, LOCK_H: 6 },

  CROSS: 0.4, // seconds to cross the whole road at full steering speed (settings slider 0.2 to 0.8)

  START_SPEED: 260,
  MAX_SPEED: 900,
  ENDLESS_RAMP: 2.2, // px/s per s, x dial, easing off as speed rises
  RACE_RAMP: 5,
  RACE_M: 1500,
  ONCOMING: 140, // oncoming cars' own speed toward you
  ROW_GAP: 420, // road scrolled between rows
  FILL_MIN: 0.3, // just-fun: dense from the start // share of lanes filled per row, at start speed ...
  FILL_MAX: 0.5, // ... and at max speed, both x dial
  FILL_CAP: 0.55,

  CAR_W: 0.56, // lanes
  CAR_LEN: 1.85, // x width
  PLAYER_W: 0.54,

  // Endless unlocks, metres / dial. Races use RACE_AT.
  // just-fun: four kinds whose moves you can read at a glance (lane-changers, weavers, lights-off and the tank are out)
  ENDLESS_AT: { slate: 0, white: 500, amber: 1100, hunter: 2600, teal: 1e9, yellow: 1e9, tank: 1e9, black: 1e9 },
  RACE_AT: { slate: 0, teal: 120, yellow: 300, white: 520, hunter: 780 },
  GROW_M: { endless: 1800, race: 600 }, // a kind's behaviour grows over this many metres after it unlocks
  BOSS_EVERY_M: [1500, 2200],

  PICKUP_S: { endless: [22, 30], race: [13, 19] },
  PICKUP_FIRST_S: { endless: 18, race: 8 },
  SHIELD_INV: 0.6,
  DOZER_S: 6,
  ROCKETS_S: 5,
  OIL_SLICKS: 3,

  // Races
  STALL: 0.9, STALL_CHAIN: 0.45, STALL_MAX: 2.2, CHAIN_S: 3, // a crash stalls you; hits within 3 s chain
  CLEAN_S: 3.5, CLEAN_BACK: 4, // clean for 3.5 s after a hit wins back 4 m (+3 per chained hit, up to 3)
  RUBBER_FROM: 10, RUBBER_EASE: 0.8, RUBBER_PUSH: 0.4, // CPU only: beyond 10 m, eases/pushes at k x gap per s
  // Race the road (Paul, Nov 26: "it needs to show off with tricks and flips and behavior that shows it doesn't even
  // need to try. When it's losing it should really really try"): ahead by SHOW_FROM m it drives lazily and does a trick
  // every few seconds; behind by TRY_FROM m it drives perfectly and the push behind it is stronger.
  ROAD_RACE: { SHOW_FROM: 12, TRY_FROM: 3, SHOW_EVERY: [2.2, 4], TRY_PUSH: 1.1, TRY_CAP: 26, AFTER_S: 5 },
  OIL_STALL: 1.2,

  // Close calls
  CLOSE_GAP: 0.85, // just-fun: shaving a car is the verb, so it counts from further out // x player width
  CLOSE_STREAK_S: 3,

  // Rage (Endless)
  RAGE: {
    tick: 0.006, heat: 0.03, cleanBoost: 1.5, close: 0.07, passBest: 0.4,
    firstS: 25, firstM: 500, windup: 1.8, rows: 4, squeezeRows: 6, maxExtra: 4,
    margin: 0.28, marginStep: 0.04, marginMin: 0.06, bonusBase: 40, bonusStep: 20,
  },

  // Self-tuning difficulty, one hidden dial per player, kept on the device
  DIAL: { min: 0.55, max: 1.6, start: 1, shortS: 40, longS: 90, tense: 0.45, quit: -0.08 },

  // The voice
  VOICE: { gap: [20, 32], bigGap: 6, rest: 30 * 60, first: 8 },
};

export const KINDS = {
  slate:  { color: '#6b7686' },          // drives straight
  amber:  { color: '#b7a07c' },          // goes your way slowly; brakes or drifts (tells: brake-light flicker, wheels turn)
  teal:   { color: '#2aa58c' },          // weaves
  yellow: { color: '#9a72ff' },          // blinks, then changes lane
  white:  { color: '#e3e8ee' },          // fast
  hunter: { color: '#3a3f4b' },          // steers at you (violet: red is kept for danger)
  tank:   { color: '#6b7a3c' },          // late boss, fires shells
  black:  { color: '#262b36' },          // lights off
  rage:   { color: '#e8242f' },          // rage-attack rows
  lorry:  { color: '#c9c4b8' },          // the set piece: a jack-knifed trailer
  truck:  { color: '#c9c4b8' },          // a threat: overtakes slowly, then drifts into your lane
  cone:   { color: '#e8242f' },          // a threat: the road narrowing
};

export const POWERUPS = {
  shield:  { color: '#e8f6ff' },
  dozer:   { color: '#f2efe6' },
  rockets: { color: '#33f0c0' },
  oil:     { color: '#9dff5a' },
};
export const POWERUP_POOL = { endless: ['shield', 'dozer'], race: ['shield', 'rockets', 'oil'] };
