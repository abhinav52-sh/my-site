// Lines drawn in the air: a flat ribbon, always wide enough to see.
import { cross, sub, unit } from './math.js';

const MOST = 6000; // corners, oldest forgotten first
export const ribbons = (gl) => {
  const data = new Float32Array(MOST * 9), vao = gl.createVertexArray(), buffer = gl.createBuffer(); let n = 0, dirty = false, tip = null;
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12); }
  return {
    mesh: { vao, get n() { return n; } },
    // `tip` carries on a stroke; a new hand or a new press starts another
    draw(pen, at, eye, colour, wide = 0.011) {
      const last = pen.last; if (!last) { pen.last = { at, a: null, b: null }; return 0; }
      const go = sub(at, last.at), far = Math.hypot(...go); if (far < 0.008) return 0;
      const side = unit(cross(go, sub(eye, at))).map((x) => x * wide), a = at.map((x, i) => x + side[i]), b = at.map((x, i) => x - side[i]), p = last.a || last.at.map((x, i) => x + side[i]), q = last.b || last.at.map((x, i) => x - side[i]), up = unit(sub(eye, at));
      if (n + 6 > MOST) { data.copyWithin(0, 1800 * 9, n * 9); n -= 1800; }
      for (const c of [p, q, b, p, b, a]) { data.set(c, n * 9); data.set(up, n * 9 + 3); data.set(colour, n * 9 + 6); n++; }
      pen.last = { at, a, b }; dirty = true; tip = at; return far;
    },
    send() { if (!dirty) return; dirty = false; gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * 9); },
    clear() { n = 0; tip = null; },
    get any() { return n > 0; }, get tip() { return tip; },
  };
};
