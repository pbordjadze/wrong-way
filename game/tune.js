// Every tuning number. Distances are world pixels (the road is 430 wide, whatever the screen); 20 px = 1 m.
export const RELEASE = 19;

export const W = 430, ROAD_L = 29, ROAD_R = 401, LANES = 6, LANE = 62, PX_PER_M = 20;
export const laneX = (i) => ROAD_L + LANE * (i + 0.5);

export const T = {
  STEER: 1050,           // px/s your car can slide sideways
  BASE: [415, 575],      // your speed at the start, and after RAMP_M metres
  RAMP_M: 5200,
  CHAIN_V: 6, CHAIN_V_MAX: 110, // px/s a chain adds, per link and at most
  ONCOMING: 115,
  SPAWN_Z: 860,

  // Chicken: point at a car and it breaks. `see` = seconds away it starts to notice, `hold` = seconds of you it can take.
  SEE: 0.95, HOLD: 0.22, BAIL_V: 520,
  AIM: 0.98,             // how much of the two widths must overlap to count as pointing at it

  SHAVE: 17,             // px between bodies that still counts as a shave
  MERCY: 0.42,           // a car knocked loose this recently glances off you instead of ending the run

  // Kicking: drive into a wreck and it flies up the road ahead of you, towards the side you caught it on. v: px/s faster
  // than you, side: px/s sideways off its very edge, steer: how much of your own slide it takes, roll: seconds before it
  // drags like any wreck, grip: how fast it slows until then, heft: how much harder it hits while it rolls.
  KICK: { v: 520, side: 330, steer: 0.3, roll: 0.9, grip: 0.7, heft: 2.5, gain: 0.08 },

  CLIP_LIVE: 9, CLIP_BIG: 8, // px of overlap that only counts as a corner: a car still driving, and a lorry

  CHAIN_S: 1.5,          // seconds a chain lives after your last flinch or shave
  CHAIN_PER_X: 5, X_MAX: 6, // every 5 links raise the multiplier
  BURN_AT: 18, BURN_S: 5, BURN_STEP: 14, // links that turn the film negative; each time in a run needs more

  // The police. `lead` is how far ahead of them you are, 1 to 0; at 0 you're busted.
  DRAIN: [1 / 5, 1 / 2.6], DRAIN_M: 5000,
  GAIN: { flinch: 0.18, shave: 0.04, wreck: 0.015 },
  COPS_FROM_S: 5,

  // The update: every car on the road stops to install one. While it runs they can't break, all but one in each row that
  // didn't get it. Afterwards they're a nervous wreck.
  UPDATE: { first: 38, every: [42, 60], warn: 1.2, on: 3.4, after: 5 },
  VIP_EVERY: [14, 24], // formations between sightings of the chief executive

  DUEL_S: 75, DUEL_STALL: 1.6,
};

// w, h: body. mass: how much a hit moves it. pay: damages in dollars. yields: does it break when you point at it.
export const KINDS = {
  pod:      { w: 38, h: 64, mass: 1,   pay: 1800,  yields: true },
  jumpy:    { w: 29, h: 46, mass: 0.7, pay: 2400,  yields: true },  // breaks early and goes the whole width of the road
  lorry:    { w: 43, h: 132, mass: 5,  pay: 9500,  yields: false }, // can't turn
  tanker:   { w: 42, h: 116, mass: 4,  pay: 22000, yields: false }, // can't turn, and goes up when hit
  enforcer: { w: 38, h: 64, mass: 1.6, pay: 6000,  yields: false }, // comes at you
  vip:      { w: 40, h: 78, mass: 1.3, pay: 60000, yields: true }, // Courteous's chief executive: rare, slow to break, worth a fortune
  cop:      { w: 40, h: 64, mass: 1.2, pay: 7500,  yields: true },  // the wall at the end of each place
};
export const PAY = { shave: 200, flinch: 1200 };

// The five places, in order. `m`: length. `wall`: rows in the wall that ends it ('c' cop, 'L' lorry).
export const PLACES = [
  { id: 'expressway', name: 'The Expressway', m: 900,  tiers: [0, 1], walls: ['cccccc'] },
  { id: 'city',       name: 'Downtown',       m: 1100, tiers: [0, 2], walls: ['cccccc', 'cccccc'] },
  { id: 'tunnel',     name: 'The Tunnel',     m: 1100, tiers: [1, 3], walls: ['ccLLcc', 'LccccL'] },
  { id: 'bridge',     name: 'The Bridge',     m: 1250, tiers: [2, 4], walls: ['LccLcc', 'cccccc', 'ccLccL'] },
  { id: 'suburbs',    name: 'Home Street',    m: 1250, tiers: [2, 5], walls: ['cLccLc', 'LLccLL', 'cccccc', 'cccccc'] },
];

// Formations: strings are lanes 1 to 6, top row arrives last. p pod, j jumpy, L lorry, T tanker, e enforcer.
// Each is a small question: whom do you point at, and which way will they go?
export const FORMS = [
  // 0: everyone yields
  ['pp..pp'], ['.pppp.'], ['pppppp'], ['p.pp.p'], ['..Lpp.', 'p....p'], ['p.p.p.', '.p.p.p'], ['..pp..', 'pp..pp'], ['ppp...', '...ppp'],
  // 1: lorries can't turn
  ['pLp.pp'], ['L.pp.L'], ['.LppL.'], ['ppp..L', 'L..ppp'], ['pppLpp'], ['.p.p.p', 'L.p.p.'], ['p.LL.p'], ['pp.L..', '..p.pp', '.L..pp'],
  // 2: jumpy ones cross the whole road
  ['jpp.pp'], ['j.pppp'], ['pp.jpp', '.pp...'], ['jL.ppp'], ['j..j..', '.pp.pp'], ['ppjjpp'], ['L.pj.L', 'pp..pp'], ['.jppL.', 'pp...p'],
  // 3: tankers
  ['.pTp..', 'p...pp'], ['ppTppp'], ['..pp..', '.pTpp.', '..pp..'], ['Lp.pTp'], ['pTppTp'], ['jp.Tpp', 'pp.p..'], ['T.pp.L', '.pppp.'], ['ppp.pp', 'pTp.jp'],
  // 4: enforcers come at you
  ['..e...', 'pp..pp'], ['p.pp.p', '...e..'], ['e....e', '.pppp.'], ['pLe.pp'], ['..e.L.', 'pp.ppp', 'p...pp'], ['jpTp.e'], ['L.e..L', '.pppp.'], ['e.pp.e', 'ppTppp'],
  // 5: everything
  ['pTppLp', '..e...', 'pp.jpp'], ['LpppTp', 'e....j'], ['pppppp', '.e..e.', 'pppppp'], ['jTp.pL', 'p.pp.p', '..e...'],
  ['LL.pLL', '..pp..', 'ppTppp'], ['pTTp.p', '.j..p.'], ['pLppLp', 'e.jj.e'], ['pppTpp', 'LppppL', 'j..e.j'],
].map((rows, i) => ({ rows, tier: Math.floor(i / 8) })).concat([
  // a second helping, four a tier
  [0, ['p....p', '.p..p.', '..pp..']], [0, ['pp.ppp']], [0, ['.ppppp', 'ppppp.']], [0, ['p..p..', '..p..p']],
  [1, ['L.pppp', 'pppp.L']], [1, ['.pLLp.']], [1, ['p.L.p.', 'pp..pp']], [1, ['LL.ppp', '....p.', 'ppp.LL']],
  [2, ['j.j.j.', '.p.p.p']], [2, ['pj..jp', '.pppp.']], [2, ['Lj..jL', 'pp..pp']], [2, ['jjj...', '..pppp']],
  [3, ['Tp..pT', '.pppp.']], [3, ['..T...', 'pp.ppp', 'p.pp.p']], [3, ['pTpj.p']], [3, ['LpTTpL']],
  [4, ['.e..e.', 'pp..pp']], [4, ['L....L', '..ee..', 'pp..pp']], [4, ['e.pppp', 'pppp.e']], [4, ['pTp.e.', '.j..pp']],
  [5, ['TppppT', '..ee..']], [5, ['e.LL.e', 'pp..pp', 'jppppj']], [5, ['pLpTpL', '.e....', 'ppp.jj']], [5, ['TT..TT', 'p.ee.p', 'pppppp']],
].map(([tier, rows]) => ({ rows, tier })));

// The daily road's twist, one a day.
export const TWISTS = [
  { id: 'update', name: 'Release day', line: 'Updates every few seconds.', updates: 0.35 },
  { id: 'jumpy', name: 'Nervous drivers', line: 'Half of them are the little jumpy ones.', swap: ['p', 'j', 0.5] },
  { id: 'haul', name: 'Delivery day', line: 'Lorries everywhere.', swap: ['p', 'L', 0.16] },
  { id: 'fuel', name: 'Fuel day', line: 'The lorries are tankers.', swap: ['L', 'T', 1] },
  { id: 'fast', name: 'Late for work', line: 'Everything is faster, you included.', speed: 1.16 },
  { id: 'vip', name: 'Shareholder meeting', line: 'The chief executive is about.', vip: 0.3 },
  { id: 'hunt', name: 'Zero tolerance', line: 'More of them hunt you.', swap: ['p', 'e', 0.1] },
];

// Your cars. `need`: charges on your rap sheet. Each changes one thing.
export const CARS = [
  { id: 'hatch',   name: 'The Hatchback',      need: 0,  line: 'Honest. Fast enough.' },
  { id: 'icecream', name: 'The Ice Cream Van', need: 4,  line: 'Chains last longer. They can hear you coming.', chainS: 1.35, w: 34, h: 60 },
  { id: 'dodgem',  name: 'The Dodgem',         need: 8,  line: 'Bounces off one crash a run.', lives: 1, w: 34, h: 46 },
  { id: 'racer',   name: 'The Old Racer',      need: 13, line: 'Faster. Every dollar counts for more.', speed: 1.12, pay: 1.3, w: 26, h: 60 },
  { id: 'hearse',  name: 'The Hearse',         need: 18, line: 'They break sooner. Nobody wants to be near it.', hold: 0.55, w: 34, h: 74 },
  { id: 'sign',    name: 'The Sign',           need: 24, line: 'It was always you.', hold: 0.75, chainS: 1.2, pay: 1.2, w: 40, h: 40 },
];
