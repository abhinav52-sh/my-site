import { BufferAttribute, BufferGeometry, Euler, ExtrudeGeometry, Matrix4, Quaternion, Shape, Vector3 } from 'three';

// The shapes the models are carved from: boxes with their edges taken off,
// turned forms with smooth sides, and thick cut-outs with a soft rim. They
// bring their own normals (solid() keeps them), so round things look round.

const { PI, cos, sin, hypot, max, min } = Math;

// tris: [x, y, z, nx, ny, nz] per corner. Each triangle is wound to agree with
// its normals, so nothing below has to think about it.
function build(tris) {
  const n = tris.length / 6;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
  for (let i = 0; i < n; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => tris.slice((i + k) * 6, (i + k) * 6 + 6));
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const face = (u[1] * v[2] - u[2] * v[1]) * (a[3] + b[3] + c[3]) + (u[2] * v[0] - u[0] * v[2]) * (a[4] + b[4] + c[4]) + (u[0] * v[1] - u[1] * v[0]) * (a[5] + b[5] + c[5]);
    (face < 0 ? [a, c, b] : [a, b, c]).forEach((q, k) => { pos.set(q.slice(0, 3), (i + k) * 3); nor.set(q.slice(3), (i + k) * 3); });
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('normal', new BufferAttribute(nor, 3));
  g.userData.smooth = true;
  return g;
}

export function box(w, h, d, bevel = 0) {
  const H = [w / 2, h / 2, d / 2], b = min(bevel, ...H), I = H.map((x) => x - b), t = [], r = Math.SQRT1_2, q3 = 1 / Math.sqrt(3);
  const quad = (p, n) => [0, 1, 2, 0, 2, 3].forEach((k) => t.push(...p[k], ...n));
  for (let a = 0; a < 3; a++) {
    const u = (a + 1) % 3, v = (a + 2) % 3;
    for (const s of [-1, 1]) {
      const pt = (x, y, z) => { const p = [0, 0, 0]; p[a] = x; p[u] = y; p[v] = z; return p; };
      quad([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([k, l]) => pt(s * H[a], k * I[u], l * I[v])), pt(s, 0, 0));
      if (b) for (const s2 of [-1, 1]) quad([[1, -1], [1, 1], [0, 1], [0, -1]].map(([on, l]) => pt(s * (on ? H[a] : I[a]), s2 * (on ? I[u] : H[u]), l * I[v])), pt(s * r, s2 * r, 0));
    }
  }
  if (b) for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) {
    for (const p of [[x * H[0], y * I[1], z * I[2]], [x * I[0], y * H[1], z * I[2]], [x * I[0], y * I[1], z * H[2]]]) t.push(...p, x * q3, y * q3, z * q3);
  }
  return build(t);
}

// profile: [radius, height] from bottom to top.
export function lathe(profile, seg = 28, arc = PI * 2) {
  const t = [];
  for (let i = 0; i < profile.length - 1; i++) {
    const [r0, y0] = profile[i], [r1, y1] = profile[i + 1], l = hypot(y1 - y0, r0 - r1) || 1, nr = (y1 - y0) / l, ny = (r0 - r1) / l;
    for (let j = 0; j < seg; j++) {
      const V = (r, y, k) => { const a = (k / seg) * arc; return [r * cos(a), y, r * sin(a), nr * cos(a), ny, nr * sin(a)]; };
      const A = V(r0, y0, j), B = V(r1, y1, j), C = V(r1, y1, j + 1), D = V(r0, y0, j + 1);
      if (r1 > 1e-6) t.push(...A, ...B, ...C);
      if (r0 > 1e-6) t.push(...A, ...C, ...D);
    }
  }
  return build(t);
}
export const cylinder = (r0, r1, h, seg = 24) => lathe([[0, -h / 2], [r0, -h / 2], [r1, h / 2], [0, h / 2]], seg);
// A flat disc with its edges taken off.
export const puck = (r, h, b = 0.06, seg = 32) => lathe([[0, -h / 2], [r - b, -h / 2], [r, b - h / 2], [r, h / 2 - b], [r - b, h / 2], [0, h / 2]], seg);
export const hoop = (r, thick, arc) => lathe(Array.from({ length: 11 }, (_, i) => [r + cos(i * PI / 5) * thick, sin(i * PI / 5) * thick]), 32, arc);
// Part of a ball, between two heights given as shares of its radius.
export function ball(r, seg = 20, from = -1, to = 1) {
  const t = [], a0 = Math.asin(from), a1 = Math.asin(to), rows = max(3, Math.round(seg / 2));
  const V = (i, j) => { const a = a0 + ((a1 - a0) * i) / rows, b = (j / seg) * PI * 2, n = [cos(a) * cos(b), sin(a), cos(a) * sin(b)]; return [n[0] * r, n[1] * r, n[2] * r, ...n]; };
  for (let i = 0; i < rows; i++) for (let j = 0; j < seg; j++) t.push(...V(i, j), ...V(i + 1, j), ...V(i + 1, j + 1), ...V(i, j), ...V(i + 1, j + 1), ...V(i, j + 1));
  return build(t);
}

export const roundRect = (w, h, r, seg = 6) => [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([x, y], q) =>
  Array.from({ length: seg + 1 }, (_, i) => { const a = (q + i / seg) * (PI / 2); return [x * (w / 2 - r) + cos(a) * r, y * (h / 2 - r) + sin(a) * r]; }));
export const arc = (r, from, to, n = 18) => Array.from({ length: n + 1 }, (_, i) => { const a = from + ((to - from) * i) / n; return [r * cos(a), r * sin(a)]; });

// A cut-out [[x, y], ...] (or a Shape), `depth` thick, centred on z = 0.
export function extrude(outline, depth, bevel = 0, curveSegments = 10) {
  const shape = Array.isArray(outline) ? new Shape(outline.map(([x, y]) => new Vector3(x, y))) : outline;
  return new ExtrudeGeometry(shape, {
    depth: depth - bevel * 2, curveSegments, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2,
  }).translate(0, 0, -depth / 2 + bevel);
}

const _m = new Matrix4(), _q = new Quaternion(), _e = new Euler(), _p = new Vector3(), _s = new Vector3();
// Puts a shape somewhere: pos, rot (y first, then x, then z) and scale.
export function at(geo, pos = [0, 0, 0], rot = [0, 0, 0], scale = 1) {
  const s = typeof scale === 'number' ? [scale, scale, scale] : scale;
  geo.applyMatrix4(_m.compose(_p.set(...pos), _q.setFromEuler(_e.set(...rot, 'YXZ')), _s.set(...s)));
  return geo;
}
