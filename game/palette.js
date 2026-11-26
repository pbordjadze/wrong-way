// The design language's colours, one source of truth (the design spec, applied on idea/one-road 2026-11-26).
// The art direction may change: swap this file (and scenery.js for the places) and the rules stay as they are.
// Four reserved hues glow; everything else is matte paint.
export const C = {
  night: '#07080c',          // off-road
  asphalt: [20, 22, 28],     // the road, stranger
  angry: [36, 14, 20],       // the road, furthest angry (still dark)
  friendly: [34, 28, 14],    // the road, furthest friendly (still dark)
  ash: [26, 26, 26],
  you: '#3d8bff', youHot: '#7fc4ff',
  rival: '#ff8a2a',
  danger: '#e8242f', dangerDeep: '#9a1a2c',
  gift: '#ffc83c',
  reflector: '#f2efe6',
  signal: '#ffb000',         // blinkers and hazards: flashing only
  paint: { line: 'rgba(242,239,230,.10)', yellow: 'rgba(214,170,40,.70)' },
  // the places beside the road (scenery.js): matte, kept under a quarter of the cars' brightness, lights excepted
  place: { lamp: '#ffd9a0', sodium: '#ff9a3c', block: '#151820', window: '#ffcf8a', windowCool: '#9fc4ff', wall: '#1d2027',
    water: '#0b1626', rail: '#5d6470', steel: '#2b3038', sign: '#1f5a3d', trailer: '#c9c4b8', cab: '#8a9099', sand: '#c79a5a' },
};
