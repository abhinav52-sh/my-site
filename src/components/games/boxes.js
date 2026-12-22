// A small WebGL2 renderer for Snake and Tetris: rounded boxes, one light, and
// shadows flattened onto the board. No library.
//
//   const scene = createBoxes(canvas)          null without WebGL2
//   scene.draw({ boxes, floor, yaw, pitch, bounds, plane, shade })
//     boxes   [x, y, z, half width, half height, half depth, r, g, b, corner]
//             per box, colours 0..255; the first `floor` of them cast no shadow
//     bounds  [x0, x1, y0, y1, z0, z1], always kept in view
//     plane   ['y', 0] or ['z', 0], where the shadows fall
//     clip    [x0, x1, y0, y1], where a shadow may fall (optional)
//     shade   [r, g, b, strength] of the shadow
const VERT = `#version 300 es
layout(location=0) in vec3 s;layout(location=1) in vec3 o;
layout(location=2) in vec3 at;layout(location=3) in vec3 h;layout(location=4) in vec4 c;
uniform mat4 m;uniform vec4 plane;uniform vec3 sun;uniform float flatten;
out vec3 n;out vec3 col;out vec3 w;
void main(){float r=min(c.w,min(h.x,min(h.y,h.z)));n=normalize(o);vec3 p=at+s*(h-r)+n*r;
if(flatten>0.){p-=sun*((dot(p,plane.xyz)-plane.w)/dot(sun,plane.xyz));}
col=c.rgb;w=p;gl_Position=m*vec4(p,1.);}`;
const FRAG = `#version 300 es
precision highp float;in vec3 n;in vec3 col;in vec3 w;uniform vec4 clip;uniform vec3 sun;uniform float flatten;uniform vec4 shade;out vec4 f;
void main(){if(flatten>0.){if(w.x<clip.x||w.x>clip.y||w.y<clip.z||w.y>clip.w)discard;f=vec4(shade.rgb*shade.a,shade.a);return;}
vec3 v=normalize(n);float d=max(0.,dot(v,sun));f=vec4(col*(.66+.42*d+.06*v.y),1.);}`;

// One rounded box: s picks the corner, o the way the surface bends there.
const mesh = () => {
  const T = Math.tan(Math.PI / 8), line = [[-1, -1], [-1, -T], [-1, 0], [1, 0], [1, T], [1, 1]], v = [], idx = [];
  for (let axis = 0; axis < 3; axis++) for (const side of [-1, 1]) {
    const base = v.length / 6;
    for (const [sa, oa] of line) for (const [sb, ob] of line) {
      const s = [0, 0, 0], o = [0, 0, 0], a = (axis + 1) % 3, b = (axis + 2) % 3;
      s[axis] = side; o[axis] = side; s[a] = sa; o[a] = oa; s[b] = sb; o[b] = ob;
      v.push(...s, ...o);
    }
    for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
      const p = base + i * 6 + j, q = [p, p + 6, p + 7, p, p + 7, p + 1];
      idx.push(...(side > 0 ? q : q.reverse()));
    }
  }
  return [new Float32Array(v), new Uint16Array(idx)];
};
const MAX = 720;
const SUN = (() => { const v = [-0.42, 0.78, 0.55], l = Math.hypot(...v); return v.map((x) => x / l); })();

export const createBoxes = (canvas) => {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' });
  if (!gl) return null;
  const data = new Float32Array(MAX * 10);
  let u, count, instances;
  const setup = () => {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return false;
    gl.useProgram(p);
    u = Object.fromEntries(['m', 'plane', 'sun', 'flatten', 'shade', 'clip'].map((k) => [k, gl.getUniformLocation(p, k)]));
    const [verts, idx] = mesh(); count = idx.length;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
    for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    instances = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, instances); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    for (const i of [2, 3, 4]) { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1); }
    gl.enable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    return true;
  };
  const from = (first) => [[2, 3, 0], [3, 3, 12], [4, 4, 24]].forEach(([i, n, off]) => gl.vertexAttribPointer(i, n, gl.FLOAT, false, 40, first * 40 + off));
  if (!setup()) return null;

  // Turn, then stand just far enough back for the bounds to fit, centred.
  const FOV = 2.6;
  const camera = (yaw, pitch, b, W, H) => {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), mid = [(b[0] + b[1]) / 2, (b[2] + b[3]) / 2, (b[4] + b[5]) / 2];
    const R = [cy, 0, sy, sp * sy, cp, -sp * cy, -cp * sy, sp, cp * cy]; // rows: right, up, towards the eye
    const turn = (p) => [0, 1, 2].map((r) => R[r * 3] * (p[0] - mid[0]) + R[r * 3 + 1] * (p[1] - mid[1]) + R[r * 3 + 2] * (p[2] - mid[2]));
    const corners = Array.from({ length: 8 }, (_, i) => turn([b[i & 1], b[2 + ((i >> 1) & 1)], b[4 + (i >> 2)]]));
    const aspect = W / H, sx = FOV / Math.max(1, aspect), sY = sx * aspect;
    let lo = 1, hi = 400, box = [0, 0, 0, 0];
    for (let i = 0; i < 26; i++) {
      const d = (lo + hi) / 2; box = [9, -9, 9, -9];
      let bad = false;
      for (const [x, y, z] of corners) { const w = d - z; if (w < 0.5) { bad = true; break; } const px = (x * sx) / w, py = (y * sY) / w; box = [Math.min(box[0], px), Math.max(box[1], px), Math.min(box[2], py), Math.max(box[3], py)]; }
      if (bad || box[1] - box[0] > 1.97 || box[3] - box[2] > 1.97) lo = d; else hi = d;
    }
    const d = hi, near = 0.5, far = d + 80, k = (far + near) / (far - near), q = (2 * far * near) / (far - near);
    const ox = (box[0] + box[1]) / 2, oy = (box[2] + box[3]) / 2, m = new Float32Array(16);
    for (let c = 0; c < 4; c++) {
      const g = (r) => (c < 3 ? R[r * 3 + c] : -(R[r * 3] * mid[0] + R[r * 3 + 1] * mid[1] + R[r * 3 + 2] * mid[2]));
      const w = (c === 3 ? d : 0) - g(2);
      m[c * 4] = sx * g(0) - ox * w; m[c * 4 + 1] = sY * g(1) - oy * w; m[c * 4 + 2] = k * w - (c === 3 ? q : 0); m[c * 4 + 3] = w;
    }
    return m;
  };

  const onLost = (e) => e.preventDefault();
  const onBack = () => setup();
  canvas.addEventListener('webglcontextlost', onLost); canvas.addEventListener('webglcontextrestored', onBack);
  return {
    draw({ boxes, floor = 0, yaw = 0, pitch = 0, bounds, plane = ['y', 0], clip = [-999, 999, -999, 999], shade }) {
      const dpr = Math.min(2, window.devicePixelRatio || 1), W = Math.round(canvas.clientWidth * dpr), H = Math.round(canvas.clientHeight * dpr);
      if (!W || !H || gl.isContextLost()) return;
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      const n = Math.min(MAX, boxes.length);
      for (let i = 0; i < n; i++) { const b = boxes[i], o = i * 10; for (let j = 0; j < 10; j++) data[o + j] = j > 5 && j < 9 ? b[j] / 255 : b[j]; }
      gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.bindBuffer(gl.ARRAY_BUFFER, instances); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * 10);
      gl.uniformMatrix4fv(u.m, false, camera(yaw, pitch, bounds, W, H)); gl.uniform3fv(u.sun, SUN);
      gl.uniform1f(u.flatten, 0); gl.disable(gl.BLEND); from(0); gl.drawElementsInstanced(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0, n);
      if (n > floor) { // every shadow lies in one plane, so the depth test keeps them from adding up
        const [axis, at] = plane;
        gl.uniform1f(u.flatten, 1); gl.uniform4f(u.plane, axis === 'x' ? 1 : 0, axis === 'y' ? 1 : 0, axis === 'z' ? 1 : 0, at);
        gl.uniform4fv(u.clip, clip); gl.uniform4f(u.shade, shade[0] / 255, shade[1] / 255, shade[2] / 255, shade[3]);
        gl.enable(gl.BLEND); gl.disable(gl.CULL_FACE); from(floor); gl.drawElementsInstanced(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0, n - floor); gl.enable(gl.CULL_FACE);
      }
    },
    dispose() {
      canvas.removeEventListener('webglcontextlost', onLost); canvas.removeEventListener('webglcontextrestored', onBack);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
};
