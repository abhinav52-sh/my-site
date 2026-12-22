// The 3,999 dots behind the desktop: one WebGL draw, one spring per dot.
// (The home page has its own engine, src/site/field.js, tied to scrolling.)
//
//   const field = createField(canvas, { reduced })     throws without WebGL
//   field.show(key)              'clock', 'scatter', 'sound' or a key of shapes.js
//   field.place({ x, y, r, a })  centre, unit size in pixels, opacity
//   field.colours({ ink, tint, mark, dark })   hex; mark is the colour of the seconds
//   field.listen(fn)             fn(levels) fills 93 levels from 0 to 1
//   field.run(on) · field.resize() · field.destroy()
import { N, PER_SECOND, SECONDS_AT, SOUND, SPAN, clock, flat, pose, scatter, shape, sound } from './shapes';

const VERT = `attribute vec3 a;attribute vec4 c;uniform vec2 r;varying vec4 v;
void main(){gl_Position=vec4(a.x/r.x*2.-1.,1.-a.y/r.y*2.,0,1);gl_PointSize=a.z+1.5;v=c;}`;
const FRAG = `#extension GL_OES_standard_derivatives:enable
precision mediump float;varying vec4 v;
void main(){float l=length(gl_PointCoord-.5),e=fwidth(l);gl_FragColor=vec4(v.rgb,1.)*v.a*(1.-smoothstep(.5-e*1.6,.5,l));}`;

// Where the light comes from, seen from the front: up and to the left.
const LAMP = [-0.45, 0.75, 0.48];
const POSE = { clock: [-0.24, 0.12], scatter: [0, 0], sound: [0, 0.5] };
const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255);
const digits = (now) => {
  const text = now.toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit', hourCycle: hour12 ? 'h12' : 'h23' }).replace(/\D/g, '');
  return text.padStart(4, '0').slice(0, 4);
};
// 12 or 24 hours, as this visitor's own clock has it.
const hour12 = (() => { try { return new Intl.DateTimeFormat([], { hour: 'numeric' }).resolvedOptions().hour12 === true; } catch { return false; } })();

export function createField(canvas, { reduced }) {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, powerPreference: 'low-power' });
  if (!gl || !gl.getExtension('OES_standard_derivatives')) throw new Error('no webgl');
  const vb = new Float32Array(N * 7);
  let uRes;
  const compile = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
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

  let W = 1, H = 1, dpr = 1;
  const resize = () => {
    dpr = Math.min(2, window.devicePixelRatio || 1); W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = W * dpr; canvas.height = H * dpr; gl.viewport(0, 0, canvas.width, canvas.height); wake();
  };

  // ── what the dots are ──
  let name = '', from = null, to = null, since = -9, minute = '', second = -1;
  let ink = [0, 0, 0], tint = [0, 0, 0], mark = [0, 0, 0], dark = false, levels = null;
  const heard = new Float32Array(SOUND.cols), height = new Float32Array(N);
  const eye = { yaw: 0, pitch: 0 };
  let still = null; // the scattered dots, made once
  const build = (key) => {
    if (key === 'clock') return flat(clock(minute = digits(new Date())));
    if (key === 'scatter') return (still ||= flat(scatter()));
    return key === 'sound' ? flat(sound()) : shape(key);
  };
  const paintSeconds = () => {
    second = new Date().getSeconds();
    for (let i = SECONDS_AT; i < N; i++) {
      const s = Math.floor((i - SECONDS_AT) / PER_SECOND);
      to[i * SPAN + 3] = s <= second ? 1 : 0; to[i * SPAN + 4] = s === second ? 1.25 : s < second ? 0.95 : 0.55;
    }
  };
  const change = (next) => { from = to || next; to = next; since = time; };
  const show = (key) => {
    if (key === name) return;
    name = key; change(build(key)); height.fill(0);
    if (key === 'clock') paintSeconds();
    wake();
  };

  const goal = { x: 0, y: 0, r: 100, a: 1 }, at = { x: 0, y: 0, r: 0, a: 0 };
  let placed = false;
  const placeAt = (next) => { Object.assign(goal, next); if (!placed || reduced) { Object.assign(at, goal); if (!reduced) at.a = 0; placed = true; } wake(); };

  // ── pointer: moving stirs the dots, dragging the empty desktop turns them ──
  const hand = { x: -1e4, y: -1e4, on: false, stir: 0 }, turn = { x: 0, y: 0, vx: 0, vy: 0, held: false }, look = { x: 0, y: 0 };
  let seen = 0;
  const onMove = (e) => {
    const dx = e.clientX - hand.x, dy = e.clientY - hand.y;
    if (hand.on) hand.stir = Math.min(1, hand.stir + Math.hypot(dx, dy) / 160);
    if (turn.held) { turn.vx = dx * 0.008; turn.vy = dy * 0.006; turn.x += turn.vx; turn.y += turn.vy; }
    hand.x = e.clientX; hand.y = e.clientY; hand.on = true; seen = time; wake();
  };
  const onUp = (e) => { turn.held = false; if (e.pointerType !== 'mouse') hand.on = false; };
  const onLeave = () => { hand.on = false; };
  const grab = (e) => { turn.held = true; hand.x = e.clientX; hand.y = e.clientY; hand.on = true; };
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerup', onUp); window.addEventListener('pointercancel', onUp);
  document.documentElement.addEventListener('pointerleave', onLeave);

  // ── motion ──
  const pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), late = new Float32Array(N), skin = new Float32Array(N * 5);
  for (let i = 0; i < N; i++) {
    late[i] = Math.random();
    const a = Math.random() * 6.3, r = 1.4 + Math.random() * 1.8;
    pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = Math.sin(a) * r * 0.6; pos[i * 3 + 2] = Math.random() - 0.5;
  }
  let time = 0, before = 0, frame = 0, timer = 0, running = true, fresh = true, odd = false;

  const draw = (now) => {
    frame = 0;
    const dt = Math.min(0.034, (now - before) / 1000 || 0.016); before = now; time += dt;
    // Nobody has moved for a while: every second frame is enough.
    if (!reduced && !levels && time - seen > 12 && time - since > 3) { odd = !odd; if (odd) { wake(); before = now - dt * 1000; time -= dt; return; } }
    const step = Math.min(2, dt * 60);
    if (!to) return;
    if (name === 'clock') {
      const d = new Date();
      if (d.getSeconds() !== second) { if (digits(d) !== minute) change(build('clock')); paintSeconds(); }
    }
    const ease = 1 - Math.exp(-dt * 5.5);
    for (const k of ['x', 'y', 'r', 'a']) at[k] += (goal[k] - at[k]) * (reduced ? 1 : ease);
    if (!turn.held) { turn.x += turn.vx * step; turn.y += turn.vy * step; const f = 0.94 ** step; turn.vx *= f; turn.vy *= f; turn.x *= 0.988 ** step; turn.y *= 0.975 ** step; }
    const free = hand.on && !reduced;
    // Only a pointer close to the shape turns it.
    const near = free ? Math.min(1, Math.max(0, 2.6 - Math.hypot(hand.x - at.x, hand.y - at.y) / Math.max(1, at.r) * 1.7)) : 0;
    look.x += (near * (hand.x - at.x) / W - look.x) * 0.05 * step; look.y += (near * (hand.y - at.y) / H - look.y) * 0.05 * step;
    const [py, pp] = POSE[name] || pose(name), swing = reduced ? 0 : name === 'clock' ? 0.16 : name === 'sound' || name === 'scatter' ? 0.05 : 0.22;
    const turnTo = reduced ? 1 : 1 - Math.exp(-dt * 4);
    eye.yaw += (py - eye.yaw) * turnTo; eye.pitch += (pp - eye.pitch) * turnTo;
    const yaw = eye.yaw + Math.sin(time * 0.5) * swing + look.x * 0.32 + turn.x, pitch = eye.pitch + look.y * 0.3 + turn.y;
    const c1 = Math.cos(yaw), s1 = Math.sin(yaw), c2 = Math.cos(pitch), s2 = Math.sin(pitch);
    const R = Math.max(1, at.r), mx = (hand.x - at.x) / R, my = -(hand.y - at.y) / R, reach = 0.26, push = free && !turn.held ? hand.stir : 0;
    hand.stir *= Math.exp(-dt * 5);
    const stiff = (1 - Math.exp(-step * 0.075)) * 0.55, drag = Math.exp(-step * 0.2), skinTo = reduced || fresh ? 1 : 1 - Math.exp(-dt * 9);
    const dot = Math.max(1.05, Math.min(5.2, R * 0.0142)) * dpr, age = reduced ? 9 : time - since;

    if (name === 'sound' && levels) {
      heard.fill(0); levels(heard);
      // the newest row is at the front; the rest roll back over it
      const roll = Math.min(1, step * 0.5);
      for (let k = SOUND.rows - 1; k > 0; k--) for (let c = 0; c < SOUND.cols; c++) { const i = k * SOUND.cols + c; height[i] += (height[i - SOUND.cols] - height[i]) * roll; }
      for (let c = 0; c < SOUND.cols; c++) height[c] += (heard[c] - height[c]) * 0.6;
    }

    for (let n = 0; n < N; n++) {
      const p = n * SPAN, w = n * 5, q = n * 3, o = n * 7, wait = late[n] * 0.32, s0 = age < wait ? from : to;
      let y0 = s0[p + 1], tone = s0[p + 3], big = s0[p + 4];
      const x = s0[p], z = s0[p + 2];
      if (name === 'sound') { y0 += height[n] * 0.95; tone = Math.min(1, height[n] * 1.5); big += height[n] * 0.8; }
      const x1 = x * c1 + z * s1, z1 = z * c1 - x * s1, y1 = y0 * c2 - z1 * s2, z2 = y0 * s2 + z1 * c2;
      if (reduced) { pos[q] = x1; pos[q + 1] = y1; pos[q + 2] = z2; } else {
        if (age >= wait && age - dt < wait) { // a small kick, so a change swirls instead of sliding
          const a = late[n] * 251; vel[q] += Math.sin(a) * 0.03; vel[q + 1] += Math.cos(a) * 0.03; vel[q + 2] += Math.sin(a * 1.7) * 0.05;
        }
        if (push > 0.01) {
          const dx = pos[q] - mx, dy = pos[q + 1] - my, d2 = dx * dx + dy * dy;
          if (d2 < reach * reach) { const d = Math.sqrt(d2) || 0.001, g = (1 - d / reach) * 0.018 * push * (0.4 + late[n] * 1.2) * step; vel[q] += (dx / d) * g; vel[q + 1] += (dy / d) * g; vel[q + 2] += g * 0.6; }
        }
        for (let j = 0, t = x1; j < 3; j++, t = j === 1 ? y1 : z2) {
          vel[q + j] = (vel[q + j] + (t - pos[q + j]) * stiff * step) * drag;
          pos[q + j] += vel[q + j] * step;
        }
      }
      // Which way this bit of surface faces: hidden on the far side, printed
      // heavier in the shade (or in the light, on a dark ground).
      const nx = s0[p + 5], ny = s0[p + 6], nz = s0[p + 7];
      if (nx || ny || nz) {
        const a = nx * c1 + nz * s1, b = nz * c1 - nx * s1, c = ny * c2 - b * s2, d = ny * s2 + b * c2;
        const lit = Math.max(0, a * LAMP[0] + c * LAMP[1] + d * LAMP[2]);
        big *= Math.min(1, Math.max(0, (d + 0.03) * 9)) * (dark ? 0.62 + 0.62 * lit : 1.24 - 0.58 * lit);
      }
      const shine = name === 'clock' && n >= SECONDS_AT ? mark : tint;
      skin[w + 3] += (tone - skin[w + 3]) * skinTo; skin[w + 4] += (big - skin[w + 4]) * skinTo;
      const s = 1 / Math.max(0.3, 1 - pos[q + 2] * 0.24);
      vb[o] = (at.x + pos[q] * R * s) * dpr; vb[o + 1] = (at.y - pos[q + 1] * R * s) * dpr;
      vb[o + 2] = dot * s * skin[w + 4];
      for (let j = 0; j < 3; j++) { skin[w + j] += (shine[j] - skin[w + j]) * skinTo; vb[o + 3 + j] = ink[j] + (skin[w + j] - ink[j]) * skin[w + 3]; }
      vb[o + 6] = at.a * Math.min(1, Math.max(0.12, 0.84 + pos[q + 2] * 0.45)) * Math.min(1, skin[w + 4] * 4);
    }
    fresh = false;
    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT); gl.bufferSubData(gl.ARRAY_BUFFER, 0, vb); gl.drawArrays(gl.POINTS, 0, N);
    if (!reduced || levels) wake();
    else { clearTimeout(timer); timer = setTimeout(wake, 1000 - (Date.now() % 1000)); } // still, but the clock keeps time
  };
  function wake() { if (!frame && running && !document.hidden && !gl.isContextLost()) frame = requestAnimationFrame(draw); }

  const onLost = (e) => e.preventDefault();
  const onBack = () => { setup(); resize(); };
  document.addEventListener('visibilitychange', wake);
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onBack);
  resize();

  return {
    show, resize, grab, place: placeAt,
    colours(c) { ink = hex(c.ink); tint = hex(c.tint); mark = hex(c.mark); dark = c.dark; if (reduced) fresh = true; wake(); },
    listen(fn) { levels = fn; wake(); },
    run(on) { running = on; if (on) wake(); else { cancelAnimationFrame(frame); frame = 0; } },
    destroy() {
      running = false; cancelAnimationFrame(frame); clearTimeout(timer);
      window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); window.removeEventListener('pointercancel', onUp);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      document.removeEventListener('visibilitychange', wake);
      canvas.removeEventListener('webglcontextlost', onLost); canvas.removeEventListener('webglcontextrestored', onBack);
    },
  };
}
