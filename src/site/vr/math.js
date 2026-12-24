// Vectors are [x, y, z] in metres, turns are quaternions [x, y, z, w].
export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
export const mix = (a, b, t) => a + (b - a) * t;
export const spiral = (k) => k * 2.399963;

export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

export const NONE = [0, 0, 0, 1];
export const about = (axis, angle) => { const s = Math.sin(angle / 2); return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angle / 2)]; };
export const yaw = (a) => about([0, 1, 0], a);
export const pitch = (a) => about([1, 0, 0], a);
export const times = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const back = (q) => [-q[0], -q[1], -q[2], q[3]];
export const turn = (q, v) => { const t = cross(q, v).map((x) => x * 2), c = cross(q, t); return [v[0] + q[3] * t[0] + c[0], v[1] + q[3] * t[1] + c[1], v[2] + q[3] * t[2] + c[2]]; };
export const towards = (a, b, k) => { // part of the way from one turn to another
  const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1, q = a.map((x, i) => x + (b[i] * s - x) * k), l = Math.hypot(...q) || 1;
  return q.map((x) => x / l);
};
export const matrix = (p, q, s = 1, o = new Float32Array(16)) => {
  const [x, y, z, w] = q;
  o[0] = (1 - 2 * (y * y + z * z)) * s; o[1] = 2 * (x * y + z * w) * s; o[2] = 2 * (x * z - y * w) * s; o[3] = 0;
  o[4] = 2 * (x * y - z * w) * s; o[5] = (1 - 2 * (x * x + z * z)) * s; o[6] = 2 * (y * z + x * w) * s; o[7] = 0;
  o[8] = 2 * (x * z + y * w) * s; o[9] = 2 * (y * z - x * w) * s; o[10] = (1 - 2 * (x * x + y * y)) * s; o[11] = 0;
  o[12] = p[0]; o[13] = p[1]; o[14] = p[2]; o[15] = 1;
  return o;
};
// A place on a circle around the visitor: 0 is straight ahead, positive is to
// the right. `facing` turns whatever stands there towards them.
export const around = (a, r, y) => [Math.sin(a) * r, y, -Math.cos(a) * r];
export const facing = (a, tilt = 0) => times(yaw(-a), pitch(-tilt));
