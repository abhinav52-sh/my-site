import { Vector3 } from 'three';
import { makeStageCamera } from './common.js';

// A stage camera that fits things into the part of the screen the page leaves
// free: under the hint, above the buttons, and clear of the card that a button
// opens at the bottom right (on an upright phone, right above the buttons).

const EDGE = 26;
// How much of the bottom the buttons and the open card take, as laid out now.
function measure() {
  const parts = document.querySelector('.foot .parts'), fact = document.querySelector('.foot .fact.is-on');
  const top = parts?.offsetHeight ? Math.round(parts.getBoundingClientRect().top) : window.innerHeight - 90;
  return { top, card: fact?.offsetHeight || 0, cardW: fact?.offsetWidth || 0 };
}
// The free rectangles, [left, top, right, bottom] in CSS pixels.
function room(w, h, open, { top, card, cardW }) {
  const low = h <= 480, x = w < 760 && !low ? 12 : EDGE, y = low ? 68 : w < 760 ? 124 : 130, base = top - 12;
  if (!card) return [[x, y, w - x, base]];
  if (w < 1000 && !low) return [[x, y, w - x, base - card - 10]]; // the card lies above the buttons
  if (open) return [[x, y, w - x, base]];
  return [[x, y, w - x, low ? base - card - 12 : Math.min(base, h - EDGE - card - 12)], [x, y, w - x - cardW - 14, base]];
}

// `pitch` is how far above the scene the camera sits, [wide, upright], in radians.
export function makeFrameCamera({ pitch, fov = 34, ...opts }) {
  const R = 30, spot = (p) => ({ pos: [0, Math.sin(p) * R, Math.cos(p) * R], look: [0, 0, 0] });
  const rig = makeStageCamera({ ...spot(pitch[0]), fov, yaw: 0.2, pitch: 0.1, ...opts, aspect0: 0.01, portrait: spot(pitch[1]), portraitAspect0: 0.01 });
  const at = new Vector3(), up = new Vector3(), back = new Vector3(), v = new Vector3();
  let points = null, open = false, seen = '', tick = 0;

  function solve([x0, y0, x1, y1], w, h) {
    const tall = w < h, p = pitch[tall ? 1 : 0], f = h / 2 / Math.tan((fov * Math.PI) / 360), cy = h * (tall ? 0.41 : 0.5);
    up.set(0, Math.cos(p), -Math.sin(p)); back.set(0, Math.sin(p), Math.cos(p));
    at.set(0, 0, 0);
    let far = R;
    for (let n = 0; n < 9; n++) {
      let l = Infinity, r = -Infinity, t = Infinity, b = -Infinity;
      for (const q of points) {
        v.set(...q).sub(at);
        const k = f / Math.max(1, far - v.dot(back)), sx = w / 2 + v.x * k, sy = cy - v.dot(up) * k;
        l = Math.min(l, sx); r = Math.max(r, sx); t = Math.min(t, sy); b = Math.max(b, sy);
      }
      const k = f / far;
      at.x += ((l + r) / 2 - (x0 + x1) / 2) / k;
      at.addScaledVector(up, ((y0 + y1) / 2 - (t + b) / 2) / k);
      far *= Math.max((r - l) / (x1 - x0), (b - t) / (y1 - y0));
    }
    return { at: at.toArray(), far, zoom: far / (R * (tall ? 1.12 : 1)) };
  }
  function aim() {
    const w = window.innerWidth, h = window.innerHeight;
    const best = room(w, h, open, measure()).map((r) => solve(r, w, h)).reduce((a, b) => (b.far < a.far ? b : a));
    rig.focus(best.at, best.zoom);
  }
  return {
    camera: rig.camera,
    // Shows all of these [x, y, z] points. `free`: nothing of worth is at the
    // bottom right, so the card may lie over that corner.
    fit(list, free = false) { points = list; open = free; aim(); },
    update(io, dt) {
      if (tick++ % 6 === 0) { // the window, the buttons or the card changed size
        const m = measure(), now = `${window.innerWidth} ${window.innerHeight} ${m.top} ${m.card}`, first = !seen;
        if (now !== seen) { seen = now; aim(); if (first) rig.update(null, 9); }
      }
      rig.update(io, dt);
    },
  };
}
// The corners of a flat upright box, for fit().
export const corners = (x0, y0, x1, y1, z = 0) => [[x0, y0, z], [x1, y0, z], [x0, y1, z], [x1, y1, z]];
// Too small to show a whole room and still be read: go from one thing to the next.
export const isSmall = () => window.innerWidth < 700 || window.innerHeight <= 480;
