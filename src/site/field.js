// 3,999 dots that rearrange themselves as the page scrolls. One WebGL canvas,
// fixed behind the text; every element with [data-shape] is a scene.
import * as shapes from './shapes.js';
import { MOVES, aim } from './moves.js';

const { N } = shapes;
const VERT = `attribute vec3 a;attribute vec4 c;uniform vec2 r;varying vec4 v;
void main(){gl_Position=vec4(a.x/r.x*2.-1.,1.-a.y/r.y*2.,0,1);gl_PointSize=a.z+1.5;v=vec4(c.rgb,c.a);}`;
const FRAG = `#extension GL_OES_standard_derivatives:enable
precision mediump float;varying vec4 v;
void main(){float l=length(gl_PointCoord-.5),e=fwidth(l);gl_FragColor=vec4(v.rgb,1.)*v.a*(1.-smoothstep(.5-e*1.6,.5,l));}`;

// Resting turn (yaw, pitch), how far it sways, and size on the page.
const POSE = {
  portrait: [0, 0, 0, 1], tickets: [-0.2, 0.05, 0.07, 1], discountmate: [0.16, 0.1, 0.05, 1], iot: [0.3, 0.45, 0.25, 0.92],
  thesis: [0, 0.04, 0.1, 1], helmet: [-0.5, 0.16, 0.28, 0.98], robot: [0.32, 0.6, 0.03, 1], rest: [0, 0, 0.05, 1.2], hello: [0, 0, 0.12, 1],
};
// The same condition as in site.css: one column, one phone.
const NARROW = matchMedia('(max-width: 860px), (max-height: 500px), (max-width: 1100px) and (max-aspect-ratio: 9/10)');
const DEPTH = 0.24; // perspective: a point at z is drawn 1 / (1 - z * DEPTH) as large

const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255);
const clamp = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };

export default async function mount(canvas, { reduced }) {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, powerPreference: 'low-power' });
  if (!gl || !gl.getExtension('OES_standard_derivatives')) throw new Error('no webgl');
  const bytes = new Uint8Array(await fetch('/img/dots.bin').then((r) => { if (!r.ok) throw new Error('no dots'); return r.arrayBuffer(); }));
  // Only the last word needs the typeface, so the portrait does not wait for it.
  document.fonts.load("850 40px 'Site Sans'").then(() => { delete cache.hello; delete cache['hello-narrow']; }).catch(() => {});

  const cache = {};
  const compile = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const vb = new Float32Array(N * 7), root = document.documentElement;
  let uRes;
  const setup = () => {
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.bindAttribLocation(p, 0, 'a'); gl.bindAttribLocation(p, 1, 'c');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('shader');
    gl.useProgram(p); uRes = gl.getUniformLocation(p, 'r');
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, vb.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  };
  setup();

  // ── scenes ──
  const light = () => root.dataset.theme === 'light';
  const portrait = () => {
    const off = light() ? N * 3 : 0;
    return Array.from({ length: N }, (_, i) => {
      const x = (bytes[off + i * 3] * 2 - 256) / 256, y = (250 - bytes[off + i * 3 + 1] * 2) / 256, l = bytes[off + i * 3 + 2] / 255;
      const z = 0.55 * Math.exp(-(((x - 0.02) / 0.42) ** 2) - ((y - 0.32) / 0.6) ** 2) - 0.25;
      return [x, y, z, 0, light() ? 1.1 - 0.62 * l : 0.42 + 0.72 * l];
    });
  };
  // Neighbours travel together: every shape is ordered from left to right.
  const pack = (pts) => {
    const o = pts.map((p) => [p[0] + Math.random() * 0.12, p]).sort((a, b) => a[0] - b[0]);
    const f = new Float32Array(N * 5), part = new Uint8Array(N);
    o.forEach(([, p], i) => { f.set(p.slice(0, 5), i * 5); part[i] = p[5] || 0; });
    return { still: f, now: f.slice(), part };
  };
  const shape = (s) => {
    const key = phone ? `${s.name}-narrow` : s.name;
    const it = (cache[key] ||= pack(s.name === 'portrait' ? portrait() : s.name === 'hello' ? shapes.word('hello') : shapes[s.name](phone)));
    MOVES[s.name]?.(it.still, it.now, it.part, reduced ? 0 : time, s.demo);
    return it.now;
  };
  const scenes = [...document.querySelectorAll('[data-shape]')].map((el) => ({ el, name: el.dataset.shape, side: +(el.dataset.side || 1), alpha: +(el.dataset.alpha || 1), mid: 0, frame: el.querySelector('[data-frame]'), rig: el.querySelector('[data-rig]'), demo: el.querySelector('[data-demo]'), flat: 0 }));

  let W, H, dpr, phone, flatOut, ink;
  const colours = () => {
    const css = getComputedStyle(root);
    ink = hex(css.getPropertyValue('--text').trim());
    scenes.forEach((s) => { s.colour = hex((css.getPropertyValue(`--d-${s.name}`) || css.getPropertyValue('--text')).trim()); });
  };
  const measure = () => {
    dpr = Math.min(2, devicePixelRatio || 1); W = canvas.clientWidth; H = canvas.clientHeight; phone = NARROW.matches; flatOut = phone && W > H;
    canvas.width = W * dpr; canvas.height = H * dpr; gl.viewport(0, 0, canvas.width, canvas.height);
    scenes.forEach((s) => { const r = s.el.getBoundingClientRect(); s.mid = r.top + scrollY + r.height / 2;
      // where the words start once the scene is centred
      const words = s.el.querySelector('.scene__text');
      s.room = words ? words.getBoundingClientRect().top - r.top + (s === scenes[0] ? r.top + scrollY : (H - r.height) / 2) : H * 0.7;
    });
    scenes.forEach((s) => {
      if (!s.frame) return;
      let x = 0, y = 0; for (let n = s.frame; n; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; } // free of any 3D turn
      s.box = [x + s.frame.offsetWidth / 2, y + s.frame.offsetHeight / 2, s.frame.offsetHeight / 2]; s.mid = phone ? s.box[1] : s.mid;
    });
    scenes[0].mid = Math.min(scenes[0].mid, H / 2);
    const end = scenes[scenes.length - 1]; end.mid = Math.min(end.mid, root.scrollHeight - H / 2);
  };
  const place = (s, y) => {
    if (s.box) return [s.box[0], s.box[1] - y + H / 2, s.box[2]];
    const [px, py, r] = spot(s); // travels with its words
    return [px, s.name === 'rest' ? py : py + s.mid - y, r];
  };
  const spot = (s) => {
    if (s.name === 'rest') return [W / 2, H / 2, Math.max(W, H) * 0.42];
    if (flatOut && s.name === 'portrait') return [W * 0.78, H * 0.56, Math.min(W * 0.21, H * 0.43)];
    if (flatOut) return [W * 0.5, H * 0.31, Math.min(W * 0.3, H * 0.44)];
    if (phone && s.name !== 'hello') { // fit the room between the top bar and the words
      const room = s.room - 116;
      return [W / 2, 112 + room * 0.5, Math.min(W * 0.43, room * (s.name === 'portrait' ? 0.5 : 0.46), H * 0.27)];
    }
    if (phone) return [W / 2, H * 0.31, Math.min(W * 0.43, H * 0.255)];
    if (s.name === 'hello') return [W * 0.5, H * 0.32, Math.min(W * 0.3, H * 0.5)];
    const big = s.name === 'portrait';
    return [W * (0.5 + s.side * (big ? 0.225 : 0.215)), H * (big ? 0.54 : 0.52), Math.min(W * (big ? 0.27 : 0.235), H * (big ? 0.46 : 0.4))];
  };

  // ── pointer: move to push the dots, drag to turn the shape ──
  const at = { x: -1e4, y: -1e4, on: 0, stir: 0 }, turn = { x: 0, y: 0, vx: 0, vy: 0, held: false }, look = { x: 0, y: 0 };
  let last = null;
  // Dots are stirred by movement, so a resting pointer lets the picture heal.
  addEventListener('pointermove', (e) => {
    if (at.on) at.stir = Math.min(1, at.stir + Math.hypot(e.clientX - at.x, e.clientY - at.y) / 160);
    at.x = e.clientX; at.y = e.clientY; at.on = 1;
    if (turn.held && last) { turn.vx = (e.clientX - last[0]) * 0.008; turn.vy = (e.clientY - last[1]) * 0.006; turn.x += turn.vx; turn.y += turn.vy; }
    last = [e.clientX, e.clientY]; wake();
  }, { passive: true });
  addEventListener('pointerdown', (e) => {
    at.x = e.clientX; at.y = e.clientY; at.on = 1; last = [e.clientX, e.clientY];
    if (e.pointerType === 'mouse' && e.button === 0 && !e.target.closest('a, button, p, h1, h2, h3, li, dd, dt, img, .top, [data-demo]')) { turn.held = true; root.classList.add('is-turning'); e.preventDefault(); }
  });
  const drop = (e) => { turn.held = false; root.classList.remove('is-turning'); if (e.pointerType !== 'mouse') at.on = 0; };
  addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
  root.addEventListener('pointerleave', () => { at.on = 0; });

  // A paid ticket is worth a small celebration.
  let burst = 0;
  document.addEventListener('burst', () => { if (!reduced) burst = 1; });

  // ── motion ──
  const pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), late = new Float32Array(N);
  for (let i = 0; i < N; i++) late[i] = Math.random();
  // The dots gather once, for someone new. Coming back from another page, or
  // part way down this one, they are already in place.
  const known = document.referrer.startsWith(location.origin) || performance.getEntriesByType('navigation')[0]?.type !== 'navigate' || scrollY > 100;
  const loose = known ? 0 : 0.55;
  let settled = false, time = 0, before = 0, frame = 0;

  const draw = (now) => {
    frame = 0; if (root.classList.contains('in-vr')) return;
    const dt = Math.min(0.034, (now - before) / 1000 || 0.016); before = now; time += dt;
    const y = scrollY + H / 2;
    let i = 0; while (i < scenes.length - 2 && y > scenes[i + 1].mid) i++;
    const A = scenes[i], B = scenes[i + 1], f = clamp((y - A.mid) / (B.mid - A.mid));
    // On a phone the words lie between two shapes: change over while they pass, and faintly.
    // A recreation fades before its dots leave, and returns once they have arrived.
    let go = clamp((f - 0.3) / 0.4), nearA = 1 - clamp((f - 0.16) / 0.12), nearB = clamp((f - 0.72) / 0.12);
    if (phone && B.box) {
      const from = A.box ? A.box[1] + A.box[2] + H * 0.05 : A.mid + H * 0.12, to = B.box[1] - B.box[2] - H * 0.3;
      const long = Math.max(H * 0.3, to - from); go = clamp((y - from) / long);
      nearA = 1 - clamp((y - from) / (H * 0.06) + 1); nearB = clamp((y - from - long) / (H * 0.1));
    }
    if (reduced) go = +(go > 0.5);
    const k = smooth(go);
    const sa = shape(A), sb = shape(B), pa = place(A, y), pb = place(B, y), qa = POSE[A.name], qb = POSE[B.name];
    const mix = (a, b) => a + (b - a) * k;
    const cx = mix(pa[0], pb[0]), cy = mix(pa[1], pb[1]), R = mix(pa[2] * qa[3], pb[2] * qb[3]), alpha = mix(A.alpha, B.alpha) * (phone && B.box ? 1 - 0.78 * Math.sin(go * Math.PI) ** 0.6 : 1);

    if (!turn.held) { turn.x += turn.vx; turn.y += turn.vy; turn.vx *= 0.94; turn.vy *= 0.94; turn.x *= 0.985; turn.y *= 0.97; }
    // Only a pointer close to the shape turns it; anywhere else it is left alone.
    const close = at.on && !phone ? 1 - smooth((Math.hypot(at.x - cx, at.y - cy) / R - 0.9) / 0.5) : 0;
    look.x += (close * (at.x - cx) / W - look.x) * 0.05; look.y += (close * (at.y - cy) / H - look.y) * 0.05;
    const calm = reduced ? 0 : 1;
    let yaw = mix(qa[0], qb[0]) + calm * (Math.sin(time * 0.5) * mix(qa[2], qb[2]) + look.x * 0.55) + turn.x;
    let pitch = mix(qa[1], qb[1]) + calm * look.y * 0.35 + turn.y;
    // Whatever sits inside a shape turns with it, and lies flat while it is used.
    for (const [s, near] of [[A, nearA], [B, nearB]]) {
      if (!s.rig) continue;
      const used = s.rig.matches(':hover') || s.rig.contains(document.activeElement);
      s.flat += ((used || phone ? 1 : 0) - s.flat) * (reduced ? 1 : 0.12);
      s.rig.style.opacity = near;
      s.rig.style.visibility = near > 0.02 ? '' : 'hidden';
    }
    const flat = A.flat + (B.flat - A.flat) * k;
    yaw *= 1 - flat; pitch *= 1 - flat;
    const lead = k < 0.5 ? A : B;
    if (lead.rig) lead.rig.style.transform = flat > 0.995 ? '' : `perspective(${(R / DEPTH).toFixed(1)}px) rotateX(${(-pitch).toFixed(4)}rad) rotateY(${yaw.toFixed(4)}rad)`;
    aim(yaw, pitch); // for the next frame
    const c1 = Math.cos(yaw), s1 = Math.sin(yaw), c2 = Math.cos(pitch), s2 = Math.sin(pitch);
    const mx = (at.x - cx) / R, my = -(at.y - cy) / R, over = lead.rig?.matches(':hover'), push = at.on && !reduced && !turn.held && !over ? at.stir : 0, reach = phone ? 0.34 : 0.26;
    at.stir *= Math.exp(-dt * 5);
    const stiff = 1 - Math.exp(-dt * 60 * 0.075), drag = Math.exp(-dt * 60 * 0.2), step = dt * 60;
    const gentle = A.name === 'portrait' ? 1 - k : 0;
    const dot = Math.max(1.05, R * 0.0148) * dpr;

    const pop = burst; burst = 0;
    for (let n = 0; n < N; n++) {
      const p = n * 5, q = n * 3, o = n * 7;
      if (pop && sa[p + 3]) { vel[q] += (late[n] - 0.5) * 0.3; vel[q + 1] += Math.sin(n) * 0.16 + 0.05; vel[q + 2] += Math.cos(n) * 0.2; }
      const e = reduced ? k : smooth((go - late[n] * 0.35) / 0.65), swirl = calm * Math.sin(e * Math.PI) * 0.35;
      let x = sa[p] + (sb[p] - sa[p]) * e, y0 = sa[p + 1] + (sb[p + 1] - sa[p + 1]) * e, z = sa[p + 2] + (sb[p + 2] - sa[p + 2]) * e;
      if (swirl) { x += Math.sin(late[n] * 40) * swirl; y0 += Math.cos(late[n] * 57) * swirl; }
      // The springs work before the turn, so a turning shape is rigid and never trails its screen.
      if (!settled) { const a = late[n] * 6283, r = loose * (0.25 + ((late[n] * 97) % 1)); pos[q] = x + Math.cos(a) * r; pos[q + 1] = y0 + Math.sin(a) * r; pos[q + 2] = z; }
      let u = pos[q], v = pos[q + 1], w = pos[q + 2];
      if (reduced) { u = pos[q] = x; v = pos[q + 1] = y0; w = pos[q + 2] = z; } else {
        if (push > 0.01) {
          const dx = u * c1 + w * s1 - mx, dy = v * c2 - (w * c1 - u * s1) * s2 - my, d2 = dx * dx + dy * dy;
          if (d2 < reach * reach) { const d = Math.sqrt(d2) || 0.001, g = (1 - d / reach) * (0.02 - 0.012 * gentle) * push * (0.4 + late[n] * 1.2) * step; const gx = (dx / d) * g, gy = (dy / d) * g, gz = g * 0.6, back = gz * c2 - gy * s2; vel[q] += gx * c1 - back * s1; vel[q + 1] += gy * c2 + gz * s2; vel[q + 2] += gx * s1 + back * c1; }
        }
        for (let j = 0, t = x; j < 3; j++, t = j === 1 ? y0 : z) {
          vel[q + j] = (vel[q + j] + (t - pos[q + j]) * stiff * 0.55) * drag;
          pos[q + j] += vel[q + j] * step;
        }
        u = pos[q]; v = pos[q + 1]; w = pos[q + 2];
      }
      const x1 = u * c1 + w * s1, z1 = w * c1 - u * s1, y1 = v * c2 - z1 * s2, z2 = v * s2 + z1 * c2;
      const s = 1 / (1 - z2 * DEPTH), tint = sa[p + 3] + (sb[p + 3] - sa[p + 3]) * e;
      vb[o] = (cx + x1 * R * s) * dpr; vb[o + 1] = (cy - y1 * R * s) * dpr;
      vb[o + 2] = dot * s * (sa[p + 4] + (sb[p + 4] - sa[p + 4]) * e);
      for (let j = 0; j < 3; j++) { const col = A.colour[j] + (B.colour[j] - A.colour[j]) * e; vb[o + 3 + j] = ink[j] + (col - ink[j]) * tint; }
      vb[o + 6] = alpha * clamp(0.8 + z2 * 0.55);
    }
    settled = true;
    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT); gl.bufferSubData(gl.ARRAY_BUFFER, 0, vb); gl.drawArrays(gl.POINTS, 0, N);
    if (!reduced) wake();
  };
  function wake() { if (!frame && !document.hidden && !gl.isContextLost()) frame = requestAnimationFrame(draw); }

  colours(); measure(); wake();
  addEventListener('scroll', wake, { passive: true });
  document.addEventListener('visibilitychange', wake); document.addEventListener('vr-end', wake);
  const sized = new ResizeObserver(() => { measure(); wake(); }); // a recreation arriving moves its shape
  sized.observe(document.body); document.querySelectorAll('[data-demo]').forEach((el) => sized.observe(el));
  addEventListener('resize', () => { measure(); wake(); });
  new MutationObserver(() => { delete cache.portrait; delete cache['portrait-narrow']; colours(); wake(); }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => { setup(); measure(); wake(); });
}
