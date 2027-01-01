// Letters scratched into the film: each is a few strokes on a 4 x 6 grid, drawn a little off the line every time.
// Used for everything written on the canvas (road paint, damages, places). The pages use Overpass.
const G = {
  A: '06 04 20 44 46|14 34', B: '06 00 30 41 42 33 03|33 44 45 36 06', C: '41 30 10 01 05 16 36 45', D: '00 06 26 44 42 20 00', E: '40 00 06 46|03 33',
  F: '40 00 06|03 33', G: '41 30 10 01 05 16 36 45 43 23', H: '00 06|40 46|03 43', I: '20 26|10 30|16 36', J: '40 45 36 16 05', K: '00 06|40 03 46',
  L: '00 06 46', M: '06 00 23 40 46', N: '06 00 46 40', O: '10 30 41 45 36 16 05 01 10', P: '06 00 30 41 42 33 03', Q: '10 30 41 45 36 16 05 01 10|24 46',
  R: '06 00 30 41 42 33 03|23 46', S: '41 30 10 01 02 13 33 44 45 36 16 05', T: '00 40|20 26', U: '00 05 16 36 45 40', V: '00 26 40', W: '00 16 23 36 40',
  X: '00 46|40 06', Y: '00 23 40|23 26', Z: '00 40 06 46',
  0: '10 30 41 45 36 16 05 01 10', 1: '11 20 26|16 36', 2: '01 10 30 41 42 06 46', 3: '00 40 23 33 44 45 36 16 05', 4: '36 30 04 44', 5: '40 00 03 33 44 45 36 06',
  6: '30 10 02 05 16 36 45 44 33 03', 7: '00 40 16', 8: '10 30 41 42 33 13 02 01 10|13 04 05 16 36 45 44 33', 9: '43 13 02 01 10 30 41 44 26',
  $: '41 30 10 01 02 13 33 44 45 36 16 05|20 26', ',': '26 17', '.': '26 26.2', "'": '20 11', '!': '20 24|26 26.2', '?': '01 10 30 41 42 23 24|26 26.2', '-': '13 33', '+': '22 24|13 33', '#': '10 16|30 36|02 42|04 44', ':': '22 22.2|25 25.2', '/': '40 06', 'x': '12 35|32 15', '&': '46 11 20 31 03 05 16 26 44',
};
const P = Object.fromEntries(Object.entries(G).map(([k, v]) => [k, v.split('|').map((st) => st.split(' ').map((p) => [+p[0], +p.slice(1)]))]));
const NARROW = { I: 0.8, ',': 0.55, '.': 0.55, "'": 0.55, '!': 0.6, ':': 0.55, 1: 0.85 };
const adv = (ch) => (ch === ' ' ? 3 : (NARROW[ch] || 1) * 4 + 1.6);
export const width = (text, size) => [...text].reduce((a, ch) => a + adv(ch), -1.6) * (size / 6);

const h = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
// size: cap height. sx: stretch across. seed: changes the wobble (pass the boil frame). align 0 left, .5 centre, 1 right.
export function write(g, text, x, y, size, { align = 0.5, seed = 1, wobble = 0.05, passes = 2, line = 0.13, sx = 1, sy = 1 } = {}) {
  const u = size / 6, wob = size * wobble;
  let cx = x - width(text, size) * sx * align, n = seed * 17;
  g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = Math.max(0.8, size * line);
  g.beginPath();
  for (const ch of text) {
    const off = NARROW[ch] ? (4 - 4 * NARROW[ch]) / 2 : 0;
    for (const st of P[ch] || []) for (let p = 0; p < passes; p++) {
      st.forEach(([a, b], i) => {
        const px = cx + (a - off) * u * sx + (h(++n) - 0.5) * wob, py = y + b * u * sy + (h(++n) - 0.5) * wob;
        i ? g.lineTo(px, py) : g.moveTo(px, py);
      });
    }
    cx += adv(ch) * u * sx;
  }
  g.stroke();
}
