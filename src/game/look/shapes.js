import { Path, Shape } from 'three';
import { extrude } from './forms.js';
import { solid } from './solid.js';

// The letters of the name at the start, as thick solids with a soft rim.

const poly = (pts, C = Shape) => {
  const s = new C();
  pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  return s;
};
// ── letters: a 1.2 x 1.8 box, a 0.34 stroke ─────────────────────────────
const W = 1.2, H = 1.8, S = 0.34;
export const LETTER = { w: W, h: H, d: 0.55 };
const LETTERS = {
  A() {
    const top = H - 0.66, inner = (y) => S + ((W / 2 - S) * y) / top;
    const s = poly([[0, 0], [S, 0], [inner(0.4), 0.4], [W - inner(0.4), 0.4], [W - S, 0], [W, 0], [W / 2 + 0.2, H], [W / 2 - 0.2, H]]);
    s.holes.push(poly([[inner(0.7), 0.7], [W / 2, top], [W - inner(0.7), 0.7]], Path));
    return s;
  },
  B() {
    const R = H / 4, cx = W - R, s = new Shape();
    s.moveTo(0, 0); s.lineTo(0, H); s.lineTo(cx, H);
    s.absarc(cx, H - R, R, Math.PI / 2, -Math.PI / 2, true);
    s.absarc(cx, R, R, Math.PI / 2, -Math.PI / 2, true);
    s.closePath();
    for (const [y0, y1] of [[0.3, H / 2 - 0.14], [H / 2 + 0.14, H - 0.3]]) s.holes.push(poly([[S, y0], [cx + 0.06, y0], [cx + 0.14, (y0 + y1) / 2], [cx + 0.06, y1], [S, y1]], Path));
    return s;
  },
  H() {
    const a = H / 2 - S / 2, b = H / 2 + S / 2;
    return poly([[0, 0], [S, 0], [S, a], [W - S, a], [W - S, 0], [W, 0], [W, H], [W - S, H], [W - S, b], [S, b], [S, H], [0, H]]);
  },
  I: () => poly([[W / 2 - S / 2, 0], [W / 2 + S / 2, 0], [W / 2 + S / 2, H], [W / 2 - S / 2, H]]),
  N: () => poly([[0, 0], [S, 0], [S, H - 0.72], [W - S, 0], [W, 0], [W, H], [W - S, H], [W - S, 0.72], [S, H], [0, H]]),
  V: () => poly([[0, H], [S, H], [W / 2, 0.66], [W - S, H], [W, H], [W / 2 + 0.2, 0], [W / 2 - 0.2, 0]]),
};
export const letterGeometry = (ch, color, scale) =>
  solid([extrude(LETTERS[ch](), LETTER.d, 0.05, 7).translate(-W / 2, -H / 2, 0).scale(scale, scale, scale), color]);
