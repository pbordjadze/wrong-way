// Outlines, as lists of points around 0,0. Every look and every cosmetic is cut from these.
export const TAU = Math.PI * 2;
export const h = (n) => { const x = Math.sin(n * 127.1 + 11.3) * 43758.5453; return x - Math.floor(x); };
export const lerp = (a, b, k) => a + (b - a) * k;
export function rr(x, y, w, hh, r, r2 = r) { // a rounded box; r: the corners at the low-y end, r2: at the high-y end
  const p = [], arc = (cx, cy, q, a0) => { for (let i = 0; i <= 4; i++) { const a = a0 + (i / 4) * Math.PI / 2; p.push([cx + Math.cos(a) * q, cy + Math.sin(a) * q]); } };
  arc(x + r, y + r, r, Math.PI); arc(x + w - r, y + r, r, Math.PI * 1.5); arc(x + w - r2, y + hh - r2, r2, 0); arc(x + r2, y + hh - r2, r2, Math.PI / 2);
  return p;
}
export function ell(x, y, a, b = a, n = 18) { const p = []; for (let i = 0; i < n; i++) p.push([x + Math.cos((i / n) * TAU) * a, y + Math.sin((i / n) * TAU) * b]); return p; }
export const box = (x, y, w, hh) => [[x, y], [x + w, y], [x + w, y + hh], [x, y + hh]];
export function star(x, y, n, R, r, turn = -Math.PI / 2) { const p = []; for (let i = 0; i < n * 2; i++) { const a = turn + (i / n) * Math.PI, d = i % 2 ? r : R; p.push([x + Math.cos(a) * d, y + Math.sin(a) * d]); } return p; }
export function heart(x, y, s) { const p = []; for (let i = 0; i < 22; i++) { const t = (i / 22) * TAU; p.push([x + s * Math.sin(t) ** 3, y - s * (0.81 * Math.cos(t) - 0.31 * Math.cos(2 * t) - 0.125 * Math.cos(3 * t) - 0.06 * Math.cos(4 * t))]); } return p; }
export const turned = (pts, a, x = 0, y = 0, k = 1) => pts.map(([u, v]) => [x + (u * Math.cos(a) - v * Math.sin(a)) * k, y + (u * Math.sin(a) + v * Math.cos(a)) * k]);
export const trace = (g, pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
