// What the desktop's dots can become: the clock, and one solid thing for every
// app. A shape is N points [x, y, z, tint, size, nx, ny, nz], about one unit in
// radius, y up. tint 0 is ink, 1 the app's colour. nx ny nz is the way the
// surface faces, so the engine can hide the far side and shade the rest; a dot
// without one is always seen. (The home page's shapes, src/site/shapes.js, are
// tied to its scrolling and its working demos, so these are the desktop's own.)
export const N = 3999;
export const SPAN = 8; // numbers per point

const TAU = Math.PI * 2;
const spiral = (k) => k * 2.399963;
let seed = 7;
const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const lerp = (a, b, t) => a + (b - a) * t;
const unit = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };

// Share the dots between parts by weight; a part is [weight, make(t, k, n)].
const build = (parts, count = N) => {
  const total = parts.reduce((sum, [w]) => sum + w, 0);
  const out = [];
  parts.forEach(([w, make], i) => {
    const n = i === parts.length - 1 ? count - out.length : Math.round((w / total) * count);
    for (let k = 0; k < n; k++) out.push(make((k + 0.5) / n, k, n));
  });
  return out;
};

// ── flat drawings, cut out of a thick board ──
const PX = 200; // canvas pixels per unit
const SIZE = 480; // covers -1.2 to 1.2 both ways
const paint = (draw, w = SIZE, h = SIZE) => {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.lineCap = g.lineJoin = 'round';
  draw(g);
  const d = g.getImageData(0, 0, w, h).data;
  const on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[((y | 0) * w + (x | 0)) * 4 + 3] > 128;
  const edge = []; // [x, y, and the way out]
  let area = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (on(x, y)) {
    area++;
    if (on(x - 1, y) && on(x + 1, y) && on(x, y - 1) && on(x, y + 1)) continue;
    let nx = 0, ny = 0;
    for (let v = -3; v <= 3; v++) for (let u = -3; u <= 3; u++) if (!on(x + u, y + v)) { nx += u; ny += v; }
    const l = Math.hypot(nx, ny) || 1;
    edge.push([x, y, nx / l, -ny / l]);
  }
  return { w, h, on, area, edge };
};
const spread = (list, n) => (list.length ? Array.from({ length: n }, (_, k) => list[Math.floor((k * list.length) / n)]) : []);
// Exactly `n` even points inside a mask, in pixels.
const fill = (mask, n) => {
  let step = Math.sqrt(mask.area / Math.max(1, n)), pts = [];
  for (let tries = 0; tries < 14; tries++) {
    pts = [];
    for (let y = step / 2, row = 0; y < mask.h; y += step * 0.866, row++) for (let x = (row % 2 ? 1 : 0.5) * step; x < mask.w; x += step) if (mask.on(x, y)) pts.push([x, y]);
    const ratio = pts.length / n;
    if (ratio >= 1 && ratio < 1.03) break;
    step *= Math.sqrt(ratio || 0.25) * (ratio < 1 ? 0.995 : 1);
  }
  return spread(pts, n);
};
// About `n` even points along its outline.
const trace = (mask, n) => {
  let gap = (mask.edge.length / Math.max(1, n)) * 1.1, pts = [];
  for (let tries = 0; tries < 12; tries++) {
    pts = [];
    const cells = new Map();
    for (const p of mask.edge) {
      const cx = Math.floor(p[0] / gap), cy = Math.floor(p[1] / gap);
      let clear = true;
      for (let v = -1; v <= 1 && clear; v++) for (let u = -1; u <= 1 && clear; u++) for (const q of cells.get((cy + v) * 4096 + cx + u) || []) if ((q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 < gap * gap) { clear = false; break; }
      if (!clear) continue;
      const key = cy * 4096 + cx;
      cells.has(key) ? cells.get(key).push(p) : cells.set(key, [p]);
      pts.push(p);
    }
    const ratio = pts.length / n;
    if (ratio > 0.93 && ratio < 1.12) break;
    gap *= Math.max(0.6, Math.min(1.6, ratio));
  }
  return pts;
};
// Front, sides and a thin back, as exactly `n` points in units.
const cutOut = (mask, n, { depth, z = 0, tint = 0, px = PX, ox = mask.w / 2, oy = mask.h / 2, back = 0.07 }) => {
  const layers = depth > 0.3 ? 5 : depth > 0.17 ? 4 : 3;
  const wide = mask.edge.length * depth * px; // the sides' area in pixels
  const sides = Math.round(n * Math.min(0.42, wide / (wide + mask.area * 1.25)));
  const out = [];
  const put = (x, y, at, size, nx, ny, nz) => out.push([(x - ox) / px, (oy - y) / px, at, tint, size, nx, ny, nz]);
  const rim = trace(mask, sides / layers);
  for (let l = 0; l < layers; l++) for (const [x, y, nx, ny] of rim) if (out.length < n) put(x, y, z + depth / 2 - ((l + 0.6) / layers) * depth, 0.9, nx, ny, 0);
  const rear = Math.round((n - out.length) * back);
  for (const [x, y] of fill(mask, rear)) put(x, y, z - depth / 2, 0.9, 0, 0, -1);
  for (const [x, y] of fill(mask, n - out.length)) put(x, y, z + depth / 2, 1, 0, 0, 1);
  return out;
};
// A drawing in ink, and one in colour standing `lift` in front of it.
const relief = ({ ink, colour, depth = 0.24, lift = 0 }) => {
  const a = paint(ink), b = paint(colour);
  const nb = Math.round(((b.area * 1.3) / (a.area + b.area * 1.3)) * N);
  return [...cutOut(a, N - nb, { depth }), ...cutOut(b, nb, { depth, z: lift, tint: 1 })];
};
const stroke = (g, w, d) => { g.lineWidth = w; g.stroke(new Path2D(d)); };
const frame = (g, w, ...rect) => { g.lineWidth = w; g.beginPath(); g.roundRect(...rect); g.stroke(); };
const block = (g, ...rect) => { g.beginPath(); g.roundRect(...rect); g.fill(); };
const type = (g, text, px, x, y) => { g.font = `850 ${px}px 'Site Sans', sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x, y); };

// ── solid pieces ──
const box = (cx, cy, cz, w, h, d, tint = 0, size = 1) => {
  let grid;
  return (t, k, n) => {
    if (!grid) {
      let step = Math.sqrt((2 * (w * h + w * d + h * d)) / n) * 0.8;
      do {
        grid = []; step *= 1.015;
        const a = Math.max(1, Math.round(w / step)), b = Math.max(1, Math.round(h / step)), c = Math.max(1, Math.round(d / step));
        for (const [u, v, face] of [[a, b, 0], [a, c, 1], [c, b, 2]]) for (const side of [-1, 1]) for (let i = 0; i < u; i++) for (let j = 0; j < v; j++) {
          const p = (i + 0.5) / u - 0.5, q = (j + 0.5) / v - 0.5;
          grid.push(face === 0 ? [p * w, q * h, (side * d) / 2, 0, 0, side] : face === 1 ? [p * w, (side * h) / 2, q * d, 0, side, 0] : [(side * w) / 2, q * h, p * d, side, 0, 0]);
        }
      } while (grid.length > n);
    }
    const g = grid[Math.floor((k * grid.length) / n)];
    return [cx + g[0], cy + g[1], cz + g[2], tint, size, g[3], g[4], g[5]];
  };
};
const area = (w, h, d) => 2 * (w * h + w * d + h * d);
const solid = (...at) => [area(at[3], at[4], at[5]), box(...at)];
const ball = (cx, cy, cz, r, tint = 0, size = 1, sy = 1) => (t, k) => {
  const y = 1 - 2 * t, q = Math.sqrt(1 - y * y), a = spiral(k), x = Math.cos(a) * q, z = Math.sin(a) * q;
  return [cx + x * r, cy + y * r * sy, cz + z * r, tint, size, x, y, z];
};
// A wheel lying in the x-y plane, seen on its outer side.
const wheel = (cx, cy, z, r, wide = 0.16) => {
  const out = Math.sign(z), hub = r * 0.38;
  return (t, k, n) => {
    const tread = Math.round(n * 0.4);
    if (k < tread) { const m = k, a = (Math.floor(m / 4) / Math.ceil(tread / 4)) * TAU; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r, z + ((m % 4) / 3 - 0.5) * wide, 0, 1, Math.cos(a), Math.sin(a), 0]; }
    const q = Math.sqrt((k - tread + 0.5) / (n - tread)) * r, a = spiral(k), inner = q < hub;
    return [cx + Math.cos(a) * q, cy + Math.sin(a) * q, z + (out * wide) / 2, inner ? 1 : 0, inner ? 0.9 : 1.1, 0, 0, out];
  };
};
// Any curve as a tube; path(t) gives the middle.
const tube = (path, r, tint, size = 1) => (t, k) => {
  const p = path(t), q = path(Math.min(1, t + 0.004)), o = path(Math.max(0, t - 0.004));
  const d = unit(q[0] - o[0], q[1] - o[1], q[2] - o[2]);
  const s = Math.abs(d[1]) > 0.95 ? unit(d[1], -d[0], 0) : unit(-d[2], 0, d[0]);
  const u = [d[1] * s[2] - d[2] * s[1], d[2] * s[0] - d[0] * s[2], d[0] * s[1] - d[1] * s[0]];
  const a = spiral(k), c = Math.cos(a), e = Math.sin(a), n = [0, 1, 2].map((i) => s[i] * c + u[i] * e), w = typeof r === 'function' ? r(t) : r;
  return [p[0] + n[0] * w, p[1] + n[1] * w, p[2] + n[2] * w, tint, size, ...n];
};

// ── my work ──
// A phone, and the ticket it sells.
const tickets = () => {
  const phone = paint((g) => { frame(g, 20, 140, 50, 200, 380, 38); g.fillRect(206, 72, 68, 11); block(g, 170, 112, 140, 74, 14); block(g, 170, 330, 140, 16, 6); block(g, 170, 360, 96, 16, 6); });
  const ticket = paint((g) => {
    g.translate(268, 262); g.rotate(-0.17); block(g, -142, -68, 284, 136, 16);
    g.globalCompositeOperation = 'destination-out';
    for (const x of [-142, 142]) { g.beginPath(); g.arc(x, 0, 23, 0, TAU); g.fill(); }
    for (let i = 0; i < 6; i++) g.fillRect(56, -58 + i * 21, 6, 11);
    for (let i = 0; i < 4; i++) g.fillRect(82, -34 + i * 19, 30, 8);
  });
  return [...cutOut(phone, 2050, { depth: 0.16, z: -0.12 }), ...cutOut(ticket, N - 2050, { depth: 0.07, z: 0.32, tint: 1 })];
};
// Past prices as ink columns, the forecast as coloured ones.
const prices = () => build([1.42, 1.54, 1.24, 1.42, 1.12, 1.2, 0.9, 0.98, 0.8, 0.64].map((h, i) => solid((i - 4.5) * 0.235, h / 2 - 0.76, 0, 0.17, h, 0.17, i < 7 ? 0 : 1, 1)));
// One dot per device, laid out like the seeds of a sunflower.
const devices = () => Array.from({ length: N }, (_, i) => {
  const r = Math.sqrt((i + 0.5) / N), a = spiral(i);
  return [Math.cos(a) * r * 1.08, Math.sin(a) * r * 1.08, 0.34 * (1 - r * r) - 0.12, 1, 0.75 + 0.75 * r, 0, 0, 0];
});
// Two clients keep their own data; only the small part between them is shared.
const clients = () => {
  const shell = (cx) => (t, k) => { const p = ball(cx, 0, 0, 0.55, 0, 0.8)(t, k); p[5] = p[6] = p[7] = 0; return p; };
  const data = (cx) => (t, k, n) => { const r = Math.cbrt((k + 0.5) / n) * 0.3, y = 1 - 2 * ((k * 0.7548777) % 1), q = Math.sqrt(1 - y * y), a = spiral(k); return [cx + Math.cos(a) * q * r, y * r, Math.sin(a) * q * r, 0, 1.2, 0, 0, 0]; };
  return build([
    [1150, shell(-0.74)], [1150, shell(0.74)], [360, data(-0.74)], [360, data(0.74)], [620, ball(0, 0, 0, 0.18, 1)],
    [359, (t, k) => { const s = k % 2 ? 1 : -1, u = rand(), a = rand() * TAU, r = 0.03 + 0.05 * u * u; return [s * lerp(0.19, 0.42, u), Math.cos(a) * r, Math.sin(a) * r, 1, 1, 0, 0, 0]; }],
  ]);
};
// A hard hat with its box of electronics, and the radio leaving the aerial.
const helmet = () => {
  const dome = (a, y, out = 1) => { const q = Math.sqrt(Math.max(0, 1 - y * y)); return [Math.cos(a) * q * 0.86 * out, y * 0.76 * out - 0.24, Math.sin(a) * q * 0.68 * out, 0, 1, ...unit(Math.cos(a) * q / 0.86, y / 0.76, Math.sin(a) * q / 0.68)]; };
  return build([
    [1750, (t, k) => dome(spiral(k), t * 0.99)],
    [520, (t, k) => { const lane = (k % 3) - 1, row = ((Math.floor(k / 3) % 3) - 1) * 0.022, a = lerp(0.1, Math.PI - 0.1, t), z = lane * 0.2 + row, q = Math.sqrt(1 - (z / 0.68) ** 2); return [Math.cos(a) * 0.92 * q, Math.sin(a) * 0.82 * q - 0.24, z, 0, 1.25, Math.cos(a), Math.sin(a), 0]; }],
    [560, (t, k) => { const a = ((k % 56) / 55 - 0.5) * 2.2, u = Math.floor(k / 56) / 9; return [Math.cos(a) * (0.86 + 0.34 * u * Math.cos(a * 0.8)), -0.26 - 0.07 * u * u, Math.sin(a) * (0.68 + 0.03 * u), 0, 1.05, 0, 0, 0]; }],
    [300, (t, k) => { const a = t * TAU * 3; return [Math.cos(a) * (0.87 + (k % 3) * 0.02), -0.26, Math.sin(a) * (0.69 + (k % 3) * 0.02), 0, 1, Math.cos(a), 0, Math.sin(a)]; }],
    [380, box(-0.9, 0.06, 0, 0.18, 0.34, 0.38, 1, 1.05)],
    [60, (t) => [-0.93, lerp(0.23, 0.78, t), 0.1, 1, 1, 0, 0, 0]],
    [429, (t, k) => { const ring = k % 3, a = t * TAU, r = 0.11 + ring * 0.11; return [-0.93 + Math.cos(a) * r, 0.78 + Math.sin(a) * r, 0.1, 1, 1 - ring * 0.2, 0, 0, 0]; }],
  ]);
};
// The robot: a metal box on four big wheels, with a camera on a turning mount.
const robot = () => build([
  [1350, box(0, -0.06, 0, 1.36, 0.36, 0.78, 0, 0.95)],
  [360, wheel(-0.44, -0.3, 0.52, 0.32, 0.18)], [360, wheel(0.44, -0.3, 0.52, 0.32, 0.18)], [360, wheel(-0.44, -0.3, -0.52, 0.32, 0.18)], [360, wheel(0.44, -0.3, -0.52, 0.32, 0.18)],
  [130, box(0.32, 0.22, 0, 0.13, 0.2, 0.13)],
  [420, box(0.34, 0.48, 0, 0.26, 0.34, 0.44, 0, 0.95)],
  [220, (t, k) => { const q = Math.sqrt(t) * 0.13, a = spiral(k); return [0.49, 0.48 + Math.sin(a) * q, Math.cos(a) * q, 1, 1.2, 1, 0, 0]; }],
  [70, (t) => [-0.52, lerp(0.12, 0.86, t), -0.26, 0, 0.9, 0, 0, 0]],
  [369, (t, k) => { const lane = Math.floor(k / 41), u = (k % 41) / 40, s = (lane - 4) / 4; return [lerp(0.52, 1.28, u), 0.48 + s * 0.02, s * lerp(0.1, 0.42, u), 1, lerp(1, 0.35, u), 0, 0, 0]; }],
]);

// ── apps ──
const terminal = () => relief({
  depth: 0.2, lift: 0.2,
  ink: (g) => { frame(g, 20, 42, 82, 396, 316, 34); g.fillRect(42, 128, 396, 14); },
  colour: (g) => { stroke(g, 38, 'M128 206l64 58-64 58'); stroke(g, 38, 'M236 330h100'); },
});
const toolbox = () => build([
  solid(0, 0.12, 0, 1.9, 0.42, 0.86), solid(0, -0.46, 0, 1.9, 0.6, 0.86), [0.9, box(0, -0.12, 0.47, 0.34, 0.36, 0.1, 1, 1.1)],
  [0.75, tube((t) => { const a = lerp(Math.PI, 0, t); return [Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.5 * 0.42, 0.33 + Math.sin(a) ** 0.5 * 0.4, 0]; }, 0.06, 0)],
]);
const notepad = () => relief({
  depth: 0.12, lift: 0.28,
  ink: (g) => { frame(g, 16, 88, 48, 264, 384, 24); for (const y of [122, 178, 234, 290]) g.fillRect(132, y, y === 290 ? 96 : 176, 13); },
  colour: (g) => { stroke(g, 40, 'M388 170 262 338'); g.beginPath(); g.moveTo(248, 320); g.lineTo(284, 350); g.lineTo(232, 384); g.fill(); },
});
const gear = () => relief({
  depth: 0.4,
  ink: (g) => {
    g.translate(240, 240);
    for (let i = 0; i < 10; i++) { g.rotate(TAU / 10); g.beginPath(); g.moveTo(-34, -160); g.lineTo(-22, -208); g.lineTo(22, -208); g.lineTo(34, -160); g.fill(); }
    g.lineWidth = 62; g.beginPath(); g.arc(0, 0, 138, 0, TAU); g.stroke();
  },
  colour: (g) => { g.beginPath(); g.arc(240, 240, 64, 0, TAU); g.fill(); },
});
const speed = () => relief({
  depth: 0.24, lift: 0.16,
  ink: (g) => {
    g.lineWidth = 34; g.beginPath(); g.arc(240, 280, 184, Math.PI * 0.86, Math.PI * 2.14); g.stroke();
    for (let i = 0; i < 9; i++) { const a = lerp(Math.PI * 0.94, Math.PI * 2.06, i / 8); g.lineWidth = 12; g.beginPath(); g.moveTo(240 + Math.cos(a) * 118, 280 + Math.sin(a) * 118); g.lineTo(240 + Math.cos(a) * 142, 280 + Math.sin(a) * 142); g.stroke(); }
  },
  colour: (g) => { g.beginPath(); g.moveTo(218, 262); g.lineTo(346, 168); g.lineTo(262, 298); g.fill(); g.beginPath(); g.arc(240, 280, 36, 0, TAU); g.fill(); },
});
const microphone = () => build([
  [1650, (t, k) => {
    const a = spiral(k), y = lerp(-0.7, 0.7, t), cap = Math.max(0, Math.abs(y) - 0.36) / 0.34, r = 0.34 * Math.sqrt(Math.max(0, 1 - cap * cap));
    return [Math.cos(a) * r, y + 0.26, Math.sin(a) * r, 1, 1.05, ...unit(Math.cos(a) * r, Math.sign(y) * cap * 0.34, Math.sin(a) * r)];
  }],
  [1150, tube((t) => { const a = lerp(Math.PI, TAU, t); return [Math.cos(a) * 0.56, Math.sin(a) * 0.56 - 0.02, 0]; }, 0.055, 0)],
  [330, tube((t) => [0, lerp(-0.6, -0.92, t), 0], 0.055, 0)],
  [869, (t, k) => { const r = 0.44 * Math.sqrt(t), a = spiral(k); return [Math.cos(a) * r, -0.94, Math.sin(a) * r, 0, 1, 0, 1, 0]; }],
]);
// A sound that rises in pitch, as a sheet of waves.
const wave = () => build([[1, (t, k) => {
  const cols = 129, x = ((k % cols) / (cols - 1)) * 2 - 1, z = Math.floor(k / cols) / 30 - 0.5;
  const u = (x + 1) / 2, y = Math.sin(TAU * (0.8 * u + 3.6 * u * u)) * 0.32 * Math.cos(z * 2.4) * Math.sin(Math.PI * Math.min(1, u * 1.04 + 0.03));
  return [x * 1.12, y, z * 1.1, Math.min(1, Math.max(0, y * 2.2 + 0.5)), 0.85 + y * 0.9, 0, 0, 0];
}]]);

// ── games ──
const snake = () => {
  const body = (t) => { // two loops on the ground, then the neck comes up
    const a = t * TAU * 1.75 + 0.6, up = Math.max(0, t - 0.8) / 0.2, r = lerp(0.98, 0.42, t);
    return [Math.cos(a) * r * (1 - up * 0.35), -0.46 + up * up * 0.86, Math.sin(a) * r * (1 - up * 0.2)];
  };
  const [hx, hy, hz] = body(1);
  return build([
    [2750, tube(body, (t) => 0.135 * Math.min(1, 0.25 + t * 7), 1)],
    [460, ball(hx + 0.06, hy + 0.06, hz + 0.03, 0.22, 1, 1.05, 0.74)],
    [60, ball(hx + 0.2, hy + 0.17, hz + 0.13, 0.045, 0, 1.3)], [60, ball(hx + 0.21, hy + 0.17, hz - 0.09, 0.045, 0, 1.3)],
    [600, ball(0.82, 0.2, 0.45, 0.22, 0, 1.1, 0.94)],
    [69, tube((t) => [0.82 + t * 0.07, 0.4 + t * 0.15, 0.45], 0.012, 0)],
  ]);
};
const tetris = () => {
  const s = 0.36, at = (x, y, tint) => solid((x - 2.5) * s, (y - 2.7) * s, 0, s * 0.88, s * 0.88, s * 0.88, tint, tint ? 1.05 : 1);
  return build([
    at(0, 0, 0), at(1, 0, 0), at(3, 0, 0), at(4, 0, 0), at(5, 0, 0), at(0, 1, 0), at(4, 1, 0), at(5, 1, 0), at(0, 2, 0),
    at(2, 3.7, 1), at(1, 4.7, 1), at(2, 4.7, 1), at(3, 4.7, 1),
  ]);
};
const numbers = () => relief({
  depth: 0.3, lift: 0.14,
  ink: (g) => { for (const [x, y, n] of [[52, 52, '2'], [250, 52, '0'], [52, 250, '4']]) { frame(g, 13, x, y, 178, 178, 28); type(g, n, 128, x + 89, y + 95); } },
  colour: (g) => { block(g, 246, 246, 190, 190, 30); g.globalCompositeOperation = 'destination-out'; type(g, '8', 150, 341, 349); },
});
const noughts = () => relief({
  depth: 0.2,
  ink: (g) => {
    g.fillRect(166, 54, 13, 372); g.fillRect(301, 54, 13, 372); g.fillRect(54, 166, 372, 13); g.fillRect(54, 301, 372, 13);
    for (const [x, y] of [[105, 105], [375, 105], [240, 375], [105, 375]]) stroke(g, 24, `M${x - 30} ${y - 30}l60 60m0-60-60 60`);
  },
  colour: (g) => { g.lineWidth = 25; for (const [x, y] of [[240, 105], [240, 240], [375, 375]]) { g.beginPath(); g.arc(x, y, 34, 0, TAU); g.stroke(); } },
});
const maze = () => {
  const map = ['###########', '#..#......#', '##.#.####.#', '#..#..#...#', '#.###.#.###', '#...#.#...#', '###.#.###.#', '#...#...#..', '#.#####.#.#', '#.........#', '###########'];
  const s = 42, px = 238, off = (480 - 11 * s) / 2;
  // drawn from above, then laid flat
  const walls = paint((g) => map.forEach((row, y) => [...row].forEach((c, x) => { if (c === '#') g.fillRect(off + x * s, off + y * s, s + 0.5, s + 0.5); })));
  const way = [[1, 1], [2, 1], [2, 2], [2, 3], [1, 3], [1, 4], [1, 5], [2, 5], [3, 5], [3, 6], [3, 7], [2, 7], [1, 7], [1, 8], [1, 9], [2, 9], [3, 9], [4, 9], [5, 9], [6, 9], [7, 9], [8, 9], [9, 9], [9, 8], [9, 7], [10, 7]];
  const at = ([x, y]) => [((x + 0.5) * s + off - 240) / px, ((y + 0.5) * s + off - 240) / px];
  const flat = cutOut(walls, 3150, { depth: 0.22, px }).map(([x, y, z, a, b, nx, ny, nz]) => [x, z, -y, a, b, nx, nz, -ny]);
  const line = tube((t) => { const d = t * (way.length - 1), i = Math.min(way.length - 2, Math.floor(d)), a = at(way[i]), b = at(way[i + 1]); return [lerp(a[0], b[0], d - i), 0.14, lerp(a[1], b[1], d - i)]; }, 0.032, 1, 1.1);
  return [...flat, ...build([[1, line]], N - 3150)];
};
const cabin = () => {
  const cube = box(0, 0, 0, 1, 1, 1, 0, 1);
  return (...at) => { const [x, y, z, tint, size, ...n] = cube(...at), up = y + 0.5; return [x * lerp(1.12, 0.72, up) - 0.1, 0.08 + up * 0.42, z * lerp(0.76, 0.62, up), tint, size, ...n]; };
};
const car = () => build([
  [1600, box(0, -0.12, 0, 1.96, 0.38, 0.86, 1, 1.05)], [950, cabin()],
  [330, wheel(-0.6, -0.32, 0.44, 0.24)], [330, wheel(0.6, -0.32, 0.44, 0.24)], [330, wheel(-0.6, -0.32, -0.44, 0.24)], [330, wheel(0.6, -0.32, -0.44, 0.24)],
  [60, ball(0.98, -0.1, 0.28, 0.065, 0, 1.2)], [69, ball(0.98, -0.1, -0.28, 0.065, 0, 1.2)],
]);

// ── pages of the main site ──
const house = () => build([
  solid(0, -0.36, 0, 1.3, 0.86, 0.9), [0.5, box(0, -0.5, 0.47, 0.32, 0.58, 0.06, 1, 1.1)],
  [4.6, (t, k, n) => { // two slopes and two gable ends
    const m = k % 8, side = k % 2 ? 1 : -1;
    if (m < 6) { const w = Math.floor(k / 8) * 3 + (m >> 1), rows = Math.round(Math.sqrt(n * 0.375)), cols = Math.ceil((n * 0.375) / rows) - 1, u = Math.floor(w / rows) / cols, v = (w % rows) / (rows - 1); return [side * lerp(0.84, 0, v), lerp(0.02, 0.74, v), lerp(-0.56, 0.56, u), 0, 1, ...unit(side * 0.72, 0.84, 0)]; }
    const v = 1 - Math.sqrt(1 - t), u = (k * 0.618) % 1; return [lerp(-0.65, 0.65, u) * (1 - v), lerp(0.08, 0.64, v), side * 0.46, 0, 0.9, 0, 0, side];
  }],
]);
const blocks = () => build(Array.from({ length: 6 }, (_, i) => solid((i % 3 - 1) * 0.74, i < 3 ? 0.38 : -0.38, 0, 0.52, 0.52, 0.52, i === 1 ? 1 : 0)));
const grid = () => build(Array.from({ length: 9 }, (_, i) => [1, ball((i % 3 - 1) * 0.68, (1 - Math.floor(i / 3)) * 0.68, 0, 0.25, i === 4 ? 1 : 0)]));
const envelope = () => relief({ depth: 0.22, lift: 0.08, ink: (g) => frame(g, 24, 48, 108, 384, 264, 30), colour: (g) => stroke(g, 26, 'M74 140 240 268 406 140') });
const paper = () => relief({ depth: 0.14, lift: 0.18, ink: (g) => stroke(g, 20, 'M118 48h166l78 78v306H118zM284 48v78h78'), colour: (g) => stroke(g, 34, 'M240 188v150M176 278l64 64 64-64') });

// ── the clock ──
// Every digit owns its dots, so when a minute passes only that digit moves.
// The last 240 dots are the seconds: sixty small groups in a line.
const DIGIT = 890;
const COLON = 199;
const SECOND = 4;
const TALL = 300; // canvas pixels per unit
const cut = {};
const digit = (d) => (cut[d] ||= cutOut(paint((g) => type(g, d, d === ':' ? 250 : 300, 105, d === ':' ? 143 : 152), 210, 290), d === ':' ? COLON : DIGIT, { depth: 0.2, px: TALL, back: 0 }).map((p) => { p[4] *= 1.12; return p; })
  .map((p) => [p, p[0] + rand() * 0.12]).sort((a, b) => a[1] - b[1]).map(([p]) => p));
export const clock = ([a, b, c, d]) => {
  const out = [];
  for (const [s, cx] of [[a, -1.02], [b, -0.4], [':', 0], [c, 0.4], [d, 1.02]]) for (const p of digit(s)) { const q = [...p]; q[0] += cx; q[1] += 0.1; out.push(q); }
  for (let i = 0; i < 60 * SECOND; i++) {
    const s = Math.floor(i / SECOND), t = (i % SECOND) * (TAU / SECOND);
    out.push([(s / 59 - 0.5) * 2.58 + Math.cos(t) * 0.009, -0.44 + Math.sin(t) * 0.009, 0.1, 0, 0.7, 0, 0, 0]);
  }
  return out;
};
export const SECONDS_AT = N - 60 * SECOND;
export const PER_SECOND = SECOND;

// A flat field the microphone pushes up: 93 pitches across, 43 moments deep.
export const SOUND = { cols: 93, rows: 43 };
export const sound = () => Array.from({ length: N }, (_, i) => [((i % SOUND.cols) / (SOUND.cols - 1) - 0.5) * 2.9, -0.4, 0.75 - (Math.floor(i / SOUND.cols) / (SOUND.rows - 1)) * 1.9, 0, 0.8, 0, 0, 0]);
export const scatter = () => Array.from({ length: N }, () => [(rand() - 0.5) * 5, (rand() - 0.5) * 3, (rand() - 0.5) * 1.5, 0, 0.7, 0, 0, 0]);

// key -> [shape, yaw, pitch at rest]
const MAKE = {
  proj_tickets: [tickets, -0.5, 0.1], proj_capstone: [prices, -0.42, 0.3], proj_pipeline: [devices, 0.3, 0.45], proj_apt: [clients, 0.35, 0.2], proj_helmet: [helmet, -0.4, 0.2], proj_robot: [robot, -0.6, 0.3],
  terminal: [terminal, -0.42, 0.14], skills: [toolbox, -0.5, 0.3], notepad: [notepad, 0.42, 0.12], settings: [gear, -0.5, 0.16],
  speed: [speed, -0.4, 0.14], chirp: [wave, -0.5, 0.42], listen: [microphone, 0.4, 0.2],
  game_snake: [snake, 0.3, 0.42], game_2048: [numbers, -0.42, 0.2], game_tictactoe: [noughts, 0.42, 0.2], game_maze: [maze, 0.4, 0.95], game_tetris: [tetris, -0.55, 0.24], signal_courier: [car, -0.6, 0.3],
  about: [house, -0.6, 0.26], projects: [blocks, -0.5, 0.3], contact: [envelope, 0.42, 0.14], all: [grid, -0.5, 0.26], page: [paper, -0.45, 0.14],
};
export const SHAPES = Object.keys(MAKE);
export const pose = (key) => (MAKE[key] || MAKE.page).slice(1);

export const flat = (pts) => { const f = new Float32Array(N * SPAN); for (let i = 0; i < N; i++) f.set(pts[i % pts.length], i * SPAN); return f; };
const cache = new Map();
export const shape = (key) => {
  if (!cache.has(key)) {
    // ordered from left to right, so neighbours travel together
    const pts = (MAKE[key] || MAKE.page)[0]().map((p) => [p[0] + Math.random() * 0.12, p]).sort((a, b) => a[0] - b[0]);
    cache.set(key, flat(pts.map(([, p]) => p)));
  }
  return cache.get(key);
};
