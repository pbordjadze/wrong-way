// The rap sheet: everything the road can charge you with. Each is checked when a run ends (s: the run, p: the save,
// already counting this run). Charges unlock cars (CARS in tune.js).
import { PLACES } from './tune.js';

const at = (s, n) => s.placesDone + s.startPlace >= n;
// An id is what a phone remembers, so it stays put when its number moves (pile6 and pile9 asked for 6 and 9 before wrecks could be kicked).
export const CHARGES = [
  ['wrongway', 'Driving the wrong way', 'Drive.', () => true],
  ['menacing', 'Menacing', 'Make 10 cars flinch in one run.', (s) => s.flinches >= 10],
  ['pile3', 'Failure to yield', 'Cause a 3 car pileup.', (s) => s.bestPile >= 3],
  ['shave10', 'Following too closely', 'Shave past 10 cars in one run.', (s) => s.shaves >= 10],
  ['d100', 'Property damage', 'Do $100,000 of damage in one run.', (s) => s.pay >= 1e5],
  ['wall1', 'Evading a roadblock', 'Break through the first wall.', (s) => s.wallsDown >= 1],
  ['late', 'Adversarial testing', 'Make someone flinch on your bumper.', (s) => s.closest < 0.12],
  ['burn', 'Arson', 'Turn the film negative.', (s) => s.burns >= 1],
  ['lorry', 'Interfering with commerce', 'Wreck 3 lorries in one run.', (s) => (s.byKind.lorry || 0) >= 3],
  ['pile6', 'Emergent behaviour', 'Cause an 8 car pileup.', (s) => s.bestPile >= 8],
  ['busted', 'Resisting arrest', 'Get caught by the police.', (s) => s.cause === 'busted'],
  ['runs10', 'Repeat offender', 'Drive 10 times.', (s, p) => p.runs >= 10],
  ['city', 'Disturbing the peace', 'Get through Downtown.', (s) => at(s, 2)],
  ['boom', 'Unlicensed fireworks', 'Blow up a tanker.', (s) => s.boomN >= 1],
  ['chain30', 'Conspiracy', 'Reach a chain of 30.', (s) => s.bestChain >= 30],
  ['d1m', 'Grand property damage', 'Do $1,000,000 of damage in one run.', (s) => s.pay >= 1e6],
  ['jumpy', 'Bullying the beta', 'Wreck 10 of the little jumpy ones in one run.', (s) => (s.byKind.jumpy || 0) >= 10],
  ['tunnel', 'Driving without due care', 'Get through The Tunnel.', (s) => at(s, 3)],
  ['matador', 'Assaulting an officer', 'Wreck 3 of the ones that hunt you in one run.', (s) => (s.byKind.enforcer || 0) >= 3],
  ['boom3', 'Environmental crimes', 'Blow up 3 tankers in one run.', (s) => s.boomN >= 3],
  ['pile9', 'Inciting a riot', 'Cause a 12 car pileup.', (s) => s.bestPile >= 12],
  ['w100', 'Red teaming without a permit', 'Wreck 100 cars in one run.', (s) => s.wrecks >= 100],
  ['daily', 'Loitering', "Drive today's road.", (s) => s.mode === 'daily'],
  ['bridge', 'Trespassing', 'Get through The Bridge.', (s) => at(s, 4)],
  ['burn3', 'Serial arson', 'Turn the film negative 3 times in one run.', (s) => s.burns >= 3],
  ['d5m', 'Economic sabotage', 'Do $5,000,000 of damage in one run.', (s) => s.pay >= 5e6],
  ['w1000', 'Crimes against traffic', 'Wreck 1,000 cars, all told.', (s, p) => p.wrecks >= 1000],
  ['home', 'Leaving the scene', 'Reach the end of the road.', (s) => s.finished || at(s, PLACES.length)],
  ['whole', 'The whole way', 'Reach the end of the road from the start, in one run.', (s) => s.finished && s.startPlace === 0],
  ['d20m', 'You, specifically', 'Do $20,000,000 of damage in one run.', (s) => s.pay >= 2e7],
].map(([id, name, how, test]) => ({ id, name, how, test }));
