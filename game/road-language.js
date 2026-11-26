// The road speaks (idea/road-speaks). Paul, 2026-11-25: "first we script the story as if it's an actual speaking
// character, then we translate those sentiments into 'road' as a language... I just don't speak road yet".
//
// This file is both layers, for you to edit by hand:
//   WORDS  the road's vocabulary: every way it can express something, what it means, and whether it's built yet.
//   STORY  the relationship you build with the road, as beats along two arcs. Each beat has what the road would
//          SAY if it could talk (never shown in the game) and how it says it in road: a list of words, each with a
//          strength from 0 to 1.
//
// The relationship is one number per phone, from -1 (it hates you) to +1 (it loves you). Each run moves it: driving
// mean (twitchy steering, shaving cars, the wrong side of the line) pulls it down; driving kind pushes it up. A run
// plays the deepest beat you've reached on the side you're on. Lab only: add #rel=-0.8 (or any value) to the
// address to try a beat without earning it.

export const WORDS = {
  // ---- built ----
  frown:     { built: true,  means: 'Headlights narrow and run hot; cars lean toward you. At 0 they look neutral.' },
  smile:     { built: true,  means: 'Headlights round and soft, hazards blinking, cars ease away to give you room.' },
  honk:      { built: true,  means: 'Cars honk on their own as they pass, little lines off the bumper. More = ruder.' },
  gifts:     { built: true,  means: 'How often a power-up sits in your path. 0 = none at all, 1 = about three times as often.' },
  breathing: { built: true,  means: 'Rows leave a second lane open next to the gap. The road making room for you.' },
  squeeze:   { built: true,  means: 'Cones close lanes at both edges: the road gets narrower. 1 = two lanes each side.' },
  tint:      { built: true,  means: 'The colour of the asphalt. Gold = warmth, red = anger, ash = indifference.' },
  temper:    { built: true,  means: 'How easily the road gets mad (rage attacks). 0 = never, 1 = normal, 2 = twice as fast.' },
  greeting:  { built: true,  means: 'At the start, every car in sight blinks its hazards at once. A wave hello.' },
  silence:   { built: true,  means: 'The music holds back for the first seconds of a run. A cold shoulder.' },
  threats:   { built: true,  means: 'Its worst cars (speeders, hunters, the tank) arrive sooner. 1 = four times sooner.' },
  swap:      { built: true,  means: 'Three full rows whose one gap swaps sides twice. A test. Strength = how often.' },
  pullout:   { built: true,  means: 'A parked car waits at the kerb, blinks, and pulls out into your lane. The director (sim.js) uses it on a cold road.' },
  parting:   { built: true,  means: 'Oncoming traffic ahead of you moves over to let you through. The director uses it on a warm road.' },
  path:      { built: true,  means: 'A gold path of coins down the gaps of four rows, on your side. Kindness pays: the director uses it most on a warm road.' },
  lorry:     { built: true,  means: 'Once a run, 450-800 m: a jack-knifed lorry skids across the road, away from you if it likes you, toward you if not.' },
  // ---- threats (after Paul: "it just tries to kill me with a row of obstacles over and over"); the director in sim.js
  // picks them, and they unlock as the run goes on: tier 0 from the start, tier 1 past 450 m, tier 2 past 1300 m ----
  feint:     { built: true,  means: 'Tier 0. A van fidgets and blinks toward you, then goes the other way, or nowhere.' },
  tailgater: { built: true,  means: 'Tier 1. High beams in your mirror, lunging at your bumper; then it pulls out, passes, cuts in and brake-checks you (the brake lights flicker first).' },
  narrowing: { built: true,  means: 'Tier 1. Red cones taper in from the side you are on, close half the road for a stretch, then open again.' },
  hush:      { built: true,  means: 'Tier 1. The road holds its breath: lights dim, traffic slows, every car stares at you. Then they all honk at once.' },
  highbeams: { built: true,  means: 'Tier 1. An oncoming car with its high beams on; the glare hides a car with no lights beside it.' },
  convoy:    { built: true,  means: 'Tier 2. Two cars rise from behind on either side of you while a slow one waits ahead: get out before the box closes.' },
  truck:     { built: true,  means: 'Tier 2. A long truck overtakes in the next lane, blinks, and drifts into yours.' },
  pack:      { built: true,  means: 'A rage: three hunters, staggered, each steering at you.' },
  bluff:     { built: true,  means: 'A rage that winds up and then sends nothing. It laughs (smug) at your flinch.' },
  hot:       { built: true,  means: 'Two lanes with red chevrons, moving every 300 m: close calls there pay double, and the road reads you as mean.' },
  // ---- body language: each driver has a persona; how it sits tells you what it'll do ----
  calm:      { built: true,  means: 'Drives straight, leans with the road\'s temper. Most drivers.' },
  timid:     { built: true,  means: 'Wobbles a little; shies away from you as you close in.' },
  bold:      { built: true,  means: 'Dead straight lines, a bit faster, never gives way to your temper.' },
  jumpy:     { built: true,  means: 'Jukes: a quick hop to one side and back. Usually nothing.' },
  // ---- not built yet (ideas for the vocabulary) ----
  escort:    { built: false, means: 'A car going your way drives beside you for a while, then peels off.' },
  streetlights: { built: false, means: 'Lamps along the edges that light up as you pass, or go out one by one.' },
  detour:    { built: false, means: 'A sign gantry that sends you somewhere you didn\'t choose.' },
  echo:      { built: false, means: 'The road repeats a pattern you drove earlier, back at you.' },
};

// MOODS: how the road feels from moment to moment inside a run, on top of the beat. Each has what sets it off
// (the trigger lives in game/sim.js › feelTick, named here) and how it looks. Everything is visual: Paul plays muted.
//   tint, pulse  the asphalt glows this colour, pulsing this strongly
//   temper       added to every car's anger (-1 kind .. +1 furious) while it lasts
//   beams        cars flash high beams at you        dim     headlights fade (0..1)
//   lidded       headlights narrow to slits (smug)   wiggle  cars bob, like laughing
//   hazards      'slow' (a calm wave) or 'fast' (cackling)
//   pop          every headlight flares white at once, a gasp
export const MOODS = {
  irritated: { when: 'a close call, crossing onto the wrong side', tint: '#ff3b30', pulse: 0.3, temper: 0.35, beams: true },
  sulking:   { when: 'you drive kindly but it is not ready to forgive; after you beat its rage', tint: '#55585e', pulse: 0.35, temper: 0.1, dim: 0.6 },
  gloating:  { when: 'it knocked your shield off', tint: '#ff8a1a', pulse: 0.18, temper: 0.25, wiggle: 1, hazards: 'fast' },
  surprised: { when: 'a streak of close calls, passing your best, surviving its rage', pop: 1 },
  warming:   { when: 'six seconds of kind driving on your own side; it parts traffic for you', tint: '#ffc83c', pulse: 0.3, temper: -0.45, hazards: 'slow' },
  smug:      { when: 'its parked car made you flinch; you panic-swerve on an angry road', tint: '#a46bff', pulse: 0.15, temper: 0.15, lidded: 1 },
};

export const STORY = [
  // ---- the angry arc: the worst relationship you can build ----
  { at: -0.15, arc: 'angry', says: 'Watch it.',
    road: { frown: 0.35, honk: 0.2, gifts: 0.7, pullout: 1 } },
  { at: -0.4, arc: 'angry', says: "I know how you drive. I don't like it.",
    road: { frown: 0.6, honk: 0.5, gifts: 0.35, tint: 'red-0.3', temper: 1.3, swap: 0.3, pullout: 1, threats: 0.3 } },
  { at: -0.65, arc: 'angry', says: "You're not welcome here.",
    road: { frown: 0.85, honk: 0.8, gifts: 0.1, squeeze: 0.5, tint: 'red-0.6', temper: 1.6, silence: 4, swap: 0.6, pullout: 1, threats: 0.6 } },
  { at: -0.9, arc: 'angry', says: "Fine. Let's see who breaks first.",
    road: { frown: 1, honk: 1, gifts: 0, squeeze: 1, tint: 'red-1', temper: 2, silence: 8, swap: 1, pullout: 1, threats: 1 } },
  // ---- neutral: strangers ----
  { at: 0, arc: 'stranger', says: '...',
    road: { swap: 0.15, pullout: 0.5, parting: 0.5 } }, // a stranger sizes you up: one or the other
  // ---- the friendly arc: the best relationship you can build ----
  { at: 0.15, arc: 'friendly', says: 'Oh. You again.',
    road: { smile: 0.35, gifts: 1.2, parting: 1 } },
  { at: 0.4, arc: 'friendly', says: 'You drive nice. I noticed.',
    road: { smile: 0.6, gifts: 1.6, breathing: 0.3, tint: 'gold-0.3', temper: 0.8, greeting: 1, parting: 1 } },
  { at: 0.65, arc: 'friendly', says: "Here, take the long way with me.",
    road: { smile: 0.85, gifts: 2.2, breathing: 0.6, tint: 'gold-0.6', temper: 0.5, greeting: 1, parting: 1 } },
  { at: 0.9, arc: 'friendly', says: "I'd never hurt you. Probably.",
    road: { smile: 1, gifts: 3, breathing: 0.9, tint: 'gold-1', temper: 0.25, greeting: 1, parting: 1 } },
];

// The beat for a relationship value: the deepest one reached on its side.
export function beatFor(rel) {
  if (rel <= -0.15) return STORY.filter((b) => b.arc === 'angry' && rel <= b.at).pop();
  if (rel >= 0.15) return STORY.filter((b) => b.arc === 'friendly' && rel >= b.at).pop();
  return STORY.find((b) => b.arc === 'stranger');
}

// How a run moves the relationship: its average meanness (style 0..1, where about 0.3 is ordinary), close calls
// and time on the wrong side. Two or three runs of one kind of driving move it a beat.
export function nudge(rel, { style, closeCalls, seconds, wrongShare }) {
  const mean = (style - 0.4) * 2 + Math.min(0.12, 0.3 * closeCalls / Math.max(20, seconds)) + wrongShare * 0.8;
  let step = Math.max(-0.2, Math.min(0.2, -mean * (mean < 0 ? 0.35 : 0.4) * Math.min(1, seconds / 25)));
  if (step * rel < 0) step *= 1.5; // it slowly forgives (or cools): driving the other way pulls it back toward neutral faster
  return Math.max(-1, Math.min(1, rel * 0.98 + step));
}
