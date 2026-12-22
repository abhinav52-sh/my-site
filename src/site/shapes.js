// The things the dots can become. Each returns N points as
// [x, y, z, tint, size, part], about one unit in radius, y up. tint 0 is ink, 1 is
// the scene's colour. `part` lets field.js move some of them (see MOVES there).
export const N = 3999;

const rand = (() => { let s = 9; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();
const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;

// Share the dots out between parts; the last part takes what is left.
const build = (parts) => {
  const out = [];
  const total = parts.reduce((n, [w]) => n + w, 0);
  parts.forEach(([w, make], i) => {
    const n = i === parts.length - 1 ? N - out.length : Math.round((w / total) * N);
    for (let k = 0; k < n; k++) { const p = make((k + 0.5) / n, k, n); out.push([p[0], p[1], p[2], p[3] || 0, p[4] || 1, p[5] || 0]); }
  });
  return out;
};
// An even grid of dots over a rectangle, kept where `keep` says so.
const sheet = (w, h, z, tint, size, keep) => {
  let grid;
  return (t, k, n) => {
    if (!grid) {
      let step = Math.sqrt((w * h) / n) * 0.6, pts = [];
      for (let tries = 0; tries < 160; tries++) {
        pts = [];
        for (let y = -h / 2 + step / 2; y < h / 2; y += step) for (let x = -w / 2 + step / 2; x < w / 2; x += step) if (!keep || keep(x, y)) pts.push([x, y]);
        if (pts.length <= n) break;
        step *= 1.01;
      }
      grid = pts;
    }
    const [x, y] = grid[Math.floor((k * grid.length) / n)];
    return [x, y, z, tint, size];
  };
};
const roundRect = (w, h, r) => (t) => {
  const sx = w - 2 * r, sy = h - 2 * r, arc = (Math.PI / 2) * r, all = 2 * (sx + sy) + 4 * arc;
  let d = t * all;
  for (const [len, x, y, a] of [[sx, -sx / 2, h / 2, 0], [sy, w / 2, sy / 2, 1], [sx, sx / 2, -h / 2, 2], [sy, -w / 2, -sy / 2, 3]]) {
    if (d < len) return [[x + d, y], [x, y - d], [x - d, y], [x, y + d]][a];
    d -= len;
    if (d < arc) {
      const q = Math.PI / 2 - (a * Math.PI) / 2 - d / r;
      const [cx, cy] = [[sx / 2, sy / 2], [sx / 2, -sy / 2], [-sx / 2, -sy / 2], [-sx / 2, sy / 2]][a];
      return [cx + Math.cos(q) * r, cy + Math.sin(q) * r];
    }
    d -= arc;
  }
  return [0, h / 2];
};
// The four sides and the top of a box, in even rows of dots.
const box = (cx, cy, cz, w, h, d, tint = 0, size = 1) => {
  let grid;
  return (t, k, n) => {
    if (!grid) {
      let step = Math.sqrt((2 * (w + d) * h + w * d) / n) * 0.7;
      do {
        grid = []; step *= 1.01;
        const a = Math.max(1, Math.round(w / step)), b = Math.max(1, Math.round(h / step)), c = Math.max(1, Math.round(d / step));
        for (let q = 0; q <= b; q++) {
          const y = (q / b - 0.5) * h;
          for (let u = 0; u <= a; u++) for (let v = 0; v <= c; v++) if (q === b || u === 0 || u === a || v === 0 || v === c) grid.push([(u / a - 0.5) * w, y, (v / c - 0.5) * d]);
        }
      } while (grid.length > n);
    }
    const g = grid[Math.floor((k * grid.length) / n)];
    return [cx + g[0], cy + g[1], cz + g[2], tint, size];
  };
};

const spiral = (k) => k * 2.399963;

// The case of one phone, its screen left empty for the working app. PHONE is
// shared with the stylesheet: width and gap in units of half the height.
export const PHONE = { w: 0.98, gap: 0.16, r: 0.13 };
// A case around a w by h screen with corners of radius r. Layers further back
// are drawn larger, so that seen straight on they never slip behind the screen.
const shell = (w, h, r, layers, deep) => {
  const edges = Array.from({ length: layers }, (_, k) => { const g = 0.03 + k * 0.008; return roundRect(w + g * 2, h + g * 2, r + g); });
  return (t, k, cx = 0, cy = 0) => { const e = k % layers, z = -e * deep, far = 1 - z * 0.24, [x, y] = edges[e](t); return [(cx + x) * far, (cy + y) * far, z]; };
};
const phone = (cx, z, tint) => {
  const edge = shell(PHONE.w, 2, PHONE.r, 4, 0.03);
  return (t, k) => { const p = edge(t, k, cx); return [p[0], p[1], p[2] + z, tint, 1]; };
};
// Loose tickets floating behind the phones.
const loose = (list) => (t, k, n) => {
  const per = Math.floor(n / list.length), i = Math.min(list.length - 1, Math.floor(k / per)), [cx, cy, cz, a] = list[i];
  const cols = 26, m = k - i * per, x = ((m % cols) / (cols - 1) - 0.5) * 0.56, y = ((Math.floor(m / cols) / Math.max(1, Math.floor(per / cols))) - 0.5) * 0.28;
  if (Math.hypot(Math.abs(x) - 0.28, y) < 0.055) return [cx, cy, cz, 1, 0.8, 1 + i];
  return [cx + x * Math.cos(a) - y * Math.sin(a), cy + x * Math.sin(a) + y * Math.cos(a), cz, 1, 0.95, 1 + i];
};
export const tickets = (narrow) => (narrow
  ? build([[2400, phone(0, 0, 0)], [1599, loose([[-0.5, 0.72, -0.35, 0.4], [0.52, 0.2, -0.4, -0.5], [-0.52, -0.55, -0.35, -0.3], [0.5, -0.8, -0.3, 0.35]])]])
  : build([[1050, phone(-(PHONE.w + PHONE.gap) / 2, 0, 0)], [1050, phone((PHONE.w + PHONE.gap) / 2, 0, 1)],
    [1899, loose([[-1.1, 0.55, -0.45, 0.45], [0.02, 0.82, -0.5, -0.25], [1.08, 0.42, -0.45, -0.5], [-1.08, -0.5, -0.4, -0.3], [0, -0.7, -0.5, 0.3], [1.06, -0.62, -0.4, 0.4]])]]));

// A laptop whose screen holds the working dashboard. LAPTOP: screen width.
export const LAPTOP = { w: 2.56, h: 1.56, y: 0.22 };
export const discountmate = (narrow) => {
  const { w, h, y } = LAPTOP;
  if (narrow) { const edge = shell(PHONE.w, 2, PHONE.r, 3, 0.03); return build([[1, (t, k) => [...edge(t, k), k % 9 ? 0 : 1, 1]]]); }
  const frames = [0.03, 0.055, 0.08].map((g) => roundRect(w + g * 2, h + g * 2, 0.05 + g));
  const deck = (u, v) => [u * (w / 2 + 0.03), y - h / 2 - 0.1 - v * 0.26, v * 0.8 - 0.02];
  return build([
    [1500, (t, k) => { const [a, b] = frames[k % 3](t); return [a, b + y, 0, 0, 1]; }],
    [1500, (t, k, n) => { // keys, in five rows
      const row = k % 5, keys = 14, m = Math.floor(k / 5) / Math.ceil(n / 5), q = m * keys, key = Math.floor(q), f = (q - key) * 20;
      const u = ((key + 0.16 + (Math.floor(f) % 5) * 0.17) / keys) * 2 - 1, v = 0.1 + row * 0.1 + Math.floor(f / 5) * 0.02;
      const p = deck(u * 0.93, v); return [...p, row === 2 && key === 12 ? 1 : 0, 0.75];
    }],
    [360, (t) => { const [a, b] = roundRect(0.62, 0.26, 0.04)(t); return [...deck(a / (w / 2), 0.79 - b), 0, 0.8]; }],
    [639, (t) => { const [a, b] = roundRect(2, 1, 0.05)(t); return [...deck(a, 0.5 - b), 0, 1]; }],
  ]);
};

// One dot per device, laid out like the seeds of a sunflower.
export const iot = () => Array.from({ length: N }, (_, i) => {
  const r = Math.sqrt((i + 0.5) / N), a = i * 2.399963;
  return [Math.cos(a) * r * 1.08, Math.sin(a) * r * 1.08, 0.34 * (1 - r * r) - 0.12, 1, 0.75 + 0.75 * r];
});

// Two clients around what each one's model sees, and the part they share
// travelling between them. The rings match .th__eyes in demos.css.
export const thesis = () => {
  const X = 0.785, R = 0.53;
  const ring = (cx) => (t, k) => { const a = t * TAU * 3, b = (k % 3) - 1; return [cx + Math.cos(a) * (R + Math.abs(b) * 0.012), Math.sin(a) * (R + Math.abs(b) * 0.012), b * 0.05, 0, 1]; };
  const shell = (cx) => (t, k) => { // the back half of a ball, behind the glass
    const z = -t, q = Math.sqrt(1 - z * z), a = spiral(k); return [cx + Math.cos(a) * q * R * 1.03, Math.sin(a) * q * R * 1.03, z * R, 0, 0.75];
  };
  return build([
    [560, ring(-X)], [560, ring(X)], [700, shell(-X)], [700, shell(X)],
    [700, (t, k) => { const y = 1 - 2 * t, q = Math.sqrt(1 - y * y), a = spiral(k); return [Math.cos(a) * q * 0.15, y * 0.15, Math.sin(a) * q * 0.15, 1, 1]; }],
    [779, (t, k) => { const u = rand(), a = rand() * TAU; return [u, a, rand(), 1, 1, k % 2 ? 2 : 1]; }],
  ]);
};

// The hard hat of the photographs: three ribs, a peak in front, the
// electronics and aerial at the back, and the gas around it.
export const helmet = () => {
  const cap = (a, y, out = 1) => { const q = Math.sqrt(Math.max(0, 1 - y * y)); return [Math.cos(a) * q * 0.8 * out, y * 0.72 * out - 0.12, Math.sin(a) * q * 0.62 * out]; };
  return build([
    [1700, (t, k) => [...cap(spiral(k), t * 0.985), 0, 0.95]],
    [420, (t, k) => { const lane = (k % 3) - 1, row = ((Math.floor(k / 3) % 3) - 1) * 0.022, a = lerp(0.12, Math.PI - 0.1, t), z = lane * 0.2 + row; const q = Math.sqrt(1 - (z / 0.62) ** 2); return [Math.cos(a) * 0.86 * q, Math.sin(a) * 0.79 * q - 0.12, z, 0, 1.15]; }],
    [330, (t, k) => { const a = t * TAU * 3, r = 1 + (k % 3) * 0.022; return [Math.cos(a) * 0.8 * r, -0.13, Math.sin(a) * 0.62 * r, 0, 1]; }],
    [430, (t, k) => { const a = ((k % 43) / 42 - 0.5) * 2.1, u = Math.floor(k / 43) / 9; return [Math.cos(a) * (0.8 + 0.36 * u * Math.cos(a * 0.8)), -0.14 - 0.07 * u * u, Math.sin(a) * (0.62 + 0.03 * u), 0, 1]; }],
    [260, box(-0.84, 0.14, 0, 0.15, 0.3, 0.34, 1, 1)],
    [45, (t) => [-0.88, lerp(0.29, 0.78, t), 0.1, 1, 0.9]],
    [414, (t, k) => [Math.floor(k / 138) / 3, (k % 138) / 138 * TAU, 0, 1, 0.8, 2]],
    [400, () => [(rand() - 0.5) * 2.7, (rand() - 0.55) * 1.7, (rand() - 0.5) * 1.5, 1, 0.7 + rand() * 1.1, 1]],
  ]);
};

// The real robot: a flat metal box on four big wheels, a small camera on a
// turning mount, an aerial. Parts: 1 body, 2 camera, 3 to 6 wheels, 7 ground,
// 8 path, 9 buried metal.
export const robot = () => {
  const wheel = (part) => (t, k, n) => {
    const tread = Math.floor(n * 0.4), face = Math.floor(n * 0.42);
    if (k < tread) { const a = (Math.floor(k / 4) / Math.floor(tread / 4)) * TAU; return [Math.cos(a) * 0.112, Math.sin(a) * 0.112, ((k % 4) / 3 - 0.5) * 0.07, 0, 0.95, part]; }
    if (k < tread + face) { const m = k - tread, a = (Math.floor(m / 3) / Math.floor(face / 3)) * TAU, r = 0.076 + (m % 3) * 0.013; return [Math.cos(a) * r, Math.sin(a) * r, 0.036, 0, 0.95, part]; }
    const m = k - tread - face, spoke = m % 5, r = 0.012 + (Math.floor(m / 5) / Math.floor((n - tread - face) / 5)) * 0.055; // spokes, so that it is seen to turn
    return [Math.cos((spoke / 5) * TAU) * r, Math.sin((spoke / 5) * TAU) * r, 0.036, 1, 0.9, part];
  };
  const body = box(0, 0.12, 0, 0.44, 0.12, 0.27, 0, 0.8);
  return build([
    [900, (...a) => { const p = body(...a); p[5] = 1; return p; }],
    [330, wheel(3)], [330, wheel(4)], [330, wheel(5)], [330, wheel(6)],
    [50, (t, k) => [0.15 + ((k % 2) - 0.5) * 0.03, lerp(0.18, 0.25, t), 0.02, 0, 0.8, 1]],
    [130, (() => { const b = box(0, 0.06, 0, 0.045, 0.12, 0.11, 0, 0.8); return (...a) => { const p = b(...a); p[5] = 2; return p; }; })()],
    [24, (t, k) => [0.032, 0.075 + Math.sin(spiral(k)) * Math.sqrt(t) * 0.026, Math.cos(spiral(k)) * Math.sqrt(t) * 0.026, 1, 1, 2]],
    [30, (t) => [-0.17, lerp(0.18, 0.46, t), -0.09, 0, 0.6, 1]],
    [825, (() => { const g = sheet(3, 1.9, 0, 0, 0.62); return (...a) => { const p = g(...a); return [p[0], 0, p[1], 0, 0.62, 7]; }; })()],
    [400, (t, k) => [k, 0, 0, 1, 1, 8]],
    [320, (t, k) => { const m = k % 4, r = Math.sqrt(Math.floor(k / 4) / 80) * 0.15, a = spiral(Math.floor(k / 4)); return [m, Math.cos(a) * r, Math.sin(a) * r, 1, 1.05, 9]; }],
  ]);
};

// While there is something to read, the dots lie low.
export const rest = () => Array.from({ length: N }, () => [(rand() - 0.5) * 5, (rand() - 0.5) * 3, (rand() - 0.5) * 1.5, 0, 0.7]);

// A word, drawn in the site's own typeface and filled with dots.
export const word = (text) => {
  const c = document.createElement('canvas'); c.width = 900; c.height = 340;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.font = "850 300px 'Site Sans', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  const fit = Math.min(1, 860 / g.measureText(text).width);
  g.font = `850 ${300 * fit}px 'Site Sans', sans-serif`; g.fillText(text, 450, 260);
  const d = g.getImageData(0, 0, 900, 340).data;
  const on = (x, y) => d[((Math.round(170 - y * 360) * 900) + Math.round(x * 360 + 450)) * 4 + 3] > 128;
  return build([[1, sheet(2.4, 0.92, 0, 0, 1.15, on)]]);
};
