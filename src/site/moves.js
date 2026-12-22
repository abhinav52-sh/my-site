// The parts of a shape that move, shared by the page (field.js) and VR (vr.js).
import { N } from './shapes.js';
import { METAL, SIZE } from './demos/robot-sim.js';

// Which way the eye and the lamp are, seen from a turned shape. A dot on a side
// that faces away is not drawn, and one in shade is drawn larger, like print.
export const eye = [0, 0, 1], lamp = [0, 0, 1];
export const aim = (yaw, pitch) => {
  const c1 = Math.cos(yaw), s1 = Math.sin(yaw), c2 = Math.cos(pitch), s2 = Math.sin(pitch);
  for (const [v, x, y, z] of [[eye, 0, 0, 1], [lamp, -0.45, 0.75, 0.48]]) { const b = z * c2 - y * s2; v[0] = x * c1 - b * s1; v[1] = y * c2 + z * s2; v[2] = x * s1 + b * c1; }
};
const shade = (x, y, z) => { const e = x * eye[0] + y * eye[1] + z * eye[2]; return e < -0.04 ? 0 : 1.28 - 0.62 * Math.max(0, x * lamp[0] + y * lamp[1] + z * lamp[2]); };

// Shapes with moving parts. Each frame they write out where their dots belong.
export const MOVES = {
  tickets(a, o, part, t) {
    for (let n = 0; n < N; n++) if (part[n]) { const p = n * 5, i = part[n]; o[p + 1] = a[p + 1] + Math.sin(t * 0.8 + i * 1.7) * 0.035; o[p] = a[p] + Math.cos(t * 0.6 + i) * 0.02; }
  },
  thesis(a, o, part, t) { // what the clients share goes to the middle and back
    for (let n = 0; n < N; n++) if (part[n]) {
      const p = n * 5, side = part[n] === 2 ? 1 : -1, u = (a[p] + t * (0.16 + a[p + 2] * 0.08)) % 1, wide = 0.02 + 0.07 * Math.sin(u * Math.PI) * a[p + 2];
      o[p] = side * (0.27 - u * 0.25); o[p + 1] = Math.sin(a[p + 1]) * wide; o[p + 2] = Math.cos(a[p + 1]) * wide;
    }
  },
  helmet(a, o, part, t, el) {
    const gas = el?.gas ?? 0.12, beat = el?.pulse ? (performance.now() - el.pulse) / 900 : t % 1;
    for (let n = 0; n < N; n++) {
      const p = n * 5;
      if (!part[n] && a[p + 1] > -0.125 && a[p] > -0.75) { // the shell
        const x = a[p] / 0.64, y = (a[p + 1] + 0.12) / 0.52, z = a[p + 2] / 0.38, l = Math.hypot(x, y, z); o[p + 4] = a[p + 4] * shade(x / l, y / l, z / l);
      } else if (part[n] === 1) {
        const k = n * 0.7; o[p] = a[p] + Math.sin(t * 0.35 + k) * 0.16; o[p + 1] = a[p + 1] + Math.sin(t * 0.5 + k * 1.3) * 0.12; o[p + 2] = a[p + 2] + Math.cos(t * 0.4 + k) * 0.16;
        o[p + 4] = ((n * 0.618) % 1) < 0.06 + gas ? a[p + 4] * (0.7 + gas * 0.9) : 0;
      } else if (part[n] === 2) { // radio rings leaving the aerial
        const u = (beat + a[p]) % 1, r = u * 0.42; o[p] = -0.88 + Math.cos(a[p + 1]) * r; o[p + 1] = 0.78 + Math.sin(a[p + 1]) * r; o[p + 2] = 0.1; o[p + 4] = 0.75 * (1 - u);
      }
    }
  },
  robot(a, o, part, t, el) {
    const r = el?.sim, x = r?.x || 0, z = r?.z || 0, h = r ? r.a : 0.5, c = Math.cos(h), s = Math.sin(h), path = r?.path || [], Y = -0.3;
    const put = (p, f, y, d) => { o[p] = x + (f * c + d * s) * SIZE; o[p + 1] = Y + y * SIZE; o[p + 2] = z + (d * c - f * s) * SIZE; };
    for (let n = 0; n < N; n++) {
      const p = n * 5, q = part[n], ax = a[p], ay = a[p + 1], az = a[p + 2];
      const lit = (f, y, d) => { o[p + 4] = a[p + 4] * shade(f * c + d * s, y, d * c - f * s); };
      if (q === 1) {
        put(p, ax, ay, az);
        const bx = ax / 0.22, by = (ay - 0.12) / 0.06, bz = az / 0.135, m = Math.max(Math.abs(bx), Math.abs(by), Math.abs(bz));
        if (ay < 0.181) lit(Math.abs(bx) === m ? Math.sign(bx) : 0, Math.abs(bx) !== m && Math.abs(by) === m ? Math.sign(by) : 0, Math.abs(bx) !== m && Math.abs(by) !== m ? Math.sign(bz) : 0);
      }
      else if (q === 2) { const v = r?.pan || 0, cc = Math.cos(v), ss = Math.sin(v); put(p, 0.15 + ax * cc + az * ss, 0.25 + ay, 0.02 - ax * ss + az * cc); }
      else if (q < 7) {
        const front = q < 5 ? 0.14 : -0.14, side = q % 2 ? 1 : -1, w = -(r?.wheel[side > 0 ? 1 : 0] || 0), cc = Math.cos(w), ss = Math.sin(w);
        put(p, front + ax * cc - ay * ss, 0.115 + ax * ss + ay * cc, side * (0.185 + az));
        const rim = az < 0.0355 && Math.hypot(ax, ay) > 0.111;
        if (rim) lit((ax * cc - ay * ss) / 0.112, (ax * ss + ay * cc) / 0.112, 0); else { lit(0, 0, side); if (o[p + 4]) o[p + 4] = a[p + 4]; }
      } else if (q === 7) { o[p + 1] = Y; } else if (q === 8) {
        const m = path[Math.floor((ax / 400) * path.length)]; o[p] = m ? m[0] : x; o[p + 1] = Y + 0.005; o[p + 2] = m ? m[1] : z; o[p + 4] = m ? 0.95 : 0;
      } else if (q === 9) {
        const m = METAL[ax], found = r?.found[ax], lift = found && r.near === ax ? 0.03 + 0.03 * Math.sin(t * 9 + ay * 20) : 0;
        o[p] = m[0] + ay; o[p + 1] = Y + lift; o[p + 2] = m[1] + az; o[p + 4] = found ? 1.15 : 0;
      }
    }
  },
};
