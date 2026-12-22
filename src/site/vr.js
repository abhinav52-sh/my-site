// The same 3,999 dots at life size. A small WebXR room with no library: one
// buffer of dots, one lectern to read and press, and your hands.
// Fetched only when the browser reports a headset (main.js).
import { N, helmet, robot, word } from './shapes.js';
import { MOVES, eye, lamp } from './moves.js';
import { createRobot } from './demos/robot-sim.js';
import { federation, predict } from './fed-core.js';

const DOTS_V = `#version 300 es
in vec4 a;in vec4 c;uniform mat4 v,p;uniform float h;out vec4 k;
void main(){vec4 e=v*vec4(a.xyz,1.);gl_Position=p*e;gl_PointSize=min(a.w*h*p[1][1]/max(gl_Position.w,.05),64.);k=c*clamp(1.2+e.z*.11,.25,1.);}`;
const DOTS_F = `#version 300 es
precision mediump float;in vec4 k;out vec4 o;void main(){float l=length(gl_PointCoord-.5),e=fwidth(l);o=vec4(k.rgb*k.a,k.a)*(1.-smoothstep(.5-e*1.5,.5,l));}`;
const FLAT_V = `#version 300 es
in vec2 a;uniform mat4 v,p,m;out vec2 u;void main(){u=a+.5;gl_Position=p*v*m*vec4(a,0.,1.);}`;
const FLAT_F = `#version 300 es
precision mediump float;in vec2 u;uniform sampler2D t;out vec4 o;void main(){o=texture(t,vec2(u.x,1.-u.y));}`;

const GROUND = [0.055, 0.157, 0.188], INK = [0.918, 0.949, 0.937];
const COLOUR = { tickets: [1, 0.624, 0.776], discountmate: [0.455, 0.776, 0.973], iot: [1, 0.541, 0.361], thesis: [0.733, 0.659, 1], helmet: [1, 0.804, 0.259], robot: [0.545, 0.859, 0.565] };
const ORDER = ['portrait', 'tickets', 'discountmate', 'iot', 'thesis', 'helmet', 'robot', 'hello'];
const TRY = {
  portrait: 'Hold the trigger, or pinch, to gather dots in your hand. Let go to throw them.',
  tickets: 'Tickets are flying around you. Catch some, or buy one.',
  discountmate: 'Hold the trigger on a white bar and pull it up or down. The blue ones are the forecast.',
  iot: 'You are standing inside the dataset. Point at the devices, or read one.',
  thesis: 'The two are training now, in this headset.',
  helmet: 'You are wearing it. Hold the trigger to let gas in.',
  robot: 'Point at the floor and hold the trigger. The robot drives there.',
  hello: 'Take the headset off and write to me.',
};
// Where each shape stands, in metres, and how large it is.
const PLACE = { portrait: [0, 1.72, -2.3, 1.15, 0], helmet: [0, 1.62, 0, 1.5, Math.PI / 2], robot: [0.15, 0.42, -2.0, 1.3, 0], hello: [0, 1.8, -2.4, 1.5, 0] };
const DESK = { robot: [-0.85, 1.0, -0.85, 0.72] };
const FOOT = 0.95, RISE = 1.35; // the price bars: where they stand and how tall they get
const PW = 1.02, PH = 0.6, TW = 1360, TH = 800; // the lectern, in metres and in pixels
const PAST = [3.0, 3.1, 3.4, 3.3, 3.6, 3.5, 3.9, 3.8, 4.1, 4.2], NEXT = 4, ARC = 1.95;

// Buying a ticket, as the real app does it: nothing is booked until the check comes back.
const PAY = [[0, 'Making a payment page.'], [1.3, 'The server asks: was it paid?'], [2.8, 'Yes. Your ticket is booked.']];
// Sample fields, each with the source it would come from.
const FIELDS = ['Door lock (sample). Its maker: from the app listing.', 'Door lock (sample). Asks for location: from its Android app.', 'Camera (sample). Uses the microphone: from its Android app.', 'Camera (sample). Updates end in 2026: from a public source.', 'Light bulb (sample). Uses Zigbee: from the app listing.', 'Light bulb (sample). End of updates: no source says.'];

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const TAU = Math.PI * 2, spiral = (k) => k * 2.399963;

// ── shapes made only for this room, written straight in metres ──
const TICKETS = 43, EACH = 93; // 43 x 93 = 3,999
const ROOM = {
  tickets(o, t, st) {
    const got = smooth(t - st.pay - PAY[2][0]), big = 1 + got * 1.1; // the one you bought comes to you
    for (let n = 0; n < N; n++) {
      const i = Math.floor(n / EACH), k = n - i * EACH, p = n * 5, r = 1.15 + ((i * 0.618) % 1) * 1.5, a = i * 2.4 + t * (0.1 + 0.08 * ((i * 0.37) % 1)) * (i % 2 ? 1 : -1), tilt = Math.sin(t * 0.7 + i) * 0.5;
      const col = k % 13, row = Math.floor(k / 13), x = k < 91 ? (col / 12 - 0.5) * 0.36 : 0.1, y = k < 91 ? (row / 6 - 0.5) * 0.17 : (k - 91.5) * 0.02;
      const mine = i ? 0 : got, u = x * Math.cos(tilt) - y * Math.sin(tilt), w = x * Math.sin(tilt) + y * Math.cos(tilt), turn = a + Math.sin(t * 0.5 + i * 2) * 0.6;
      o[p] = Math.sin(a) * r + Math.cos(turn) * u; o[p + 1] = 0.55 + ((i * 0.733) % 1) * 1.75 + Math.sin(t * 0.6 + i * 1.9) * 0.08 + w; o[p + 2] = -Math.cos(a) * r + Math.sin(turn) * u;
      if (mine) { o[p] += (x * big - o[p]) * mine; o[p + 1] += (1.62 + y * big - o[p + 1]) * mine; o[p + 2] += (-1.15 - o[p + 2]) * mine; }
      o[p + 3] = col === 9 ? 0 : 1; o[p + 4] = (col === 0 || col === 12) && row === 3 ? 0 : 1.25 + mine * 1.1;
    }
  },
  discountmate(o, t, st) {
    const all = [...st.past, ...st.next], per = Math.floor(N / all.length), W = 0.105;
    for (let n = 0; n < N; n++) {
      const p = n * 5, i = Math.min(all.length - 1, Math.floor(n / per)), k = n - i * per, a = (i / (all.length - 1) - 0.5) * 2.5, high = clamp((all[i] - 2) / 4, 0.02, 1) * RISE;
      const top = k % 5 === 0, q = k * 0.618034 % 1, v = ((k * 7) % per) / per, side = Math.floor(q * 4), f = (q * 4 - side) * 2 - 1;
      const x = top ? f * W : side === 0 ? W : side === 1 ? -W : f * W, z = top ? (v * 2 - 1) * W : side === 2 ? W : side === 3 ? -W : f * W;
      const r = ARC + z; o[p] = Math.sin(a) * r + Math.cos(a) * x; o[p + 1] = FOOT + (top ? high : v * high); o[p + 2] = -Math.cos(a) * r + Math.sin(a) * x;
      o[p + 3] = i >= st.past.length ? 1 : 0; o[p + 4] = i === st.bar ? 1.7 : top ? 1.3 : 0.95;
    }
  },
  iot(o, t, st) {
    for (let n = 0; n < N; n++) {
      const p = n * 5, y = 1 - (2 * (n + 0.5)) / N, q = Math.sqrt(1 - y * y), a = spiral(n) + t * 0.03, dx = Math.cos(a) * q, dz = Math.sin(a) * q;
      let r = 1.9, size = 1.35; // each one leans towards the hand that points at it
      for (const h of st.hands) { const d = dx * h.dir[0] + y * h.dir[1] + dz * h.dir[2]; if (d > 0.9) { const g = (d - 0.9) * 10; r -= g * g * 0.75; size += g * 1.1; } }
      o[p] = dx * r; o[p + 1] = Math.max(0.03, 1.6 + y * r); o[p + 2] = dz * r; o[p + 3] = 0.72 + 0.28 * Math.sin(n * 12.9898); o[p + 4] = size;
    }
  },
  thesis(o, t, st) {
    for (let n = 0; n < N; n++) {
      const p = n * 5;
      if (n < 3200) {
        const c = n < 1600 ? 0 : 1, k = n - c * 1600, r = Math.sqrt((k + 0.5) / 1600), a = spiral(k), x = Math.cos(a) * r, y = Math.sin(a) * r, side = c ? 1 : -1;
        const yes = st.answer[n], z = Math.sqrt(1 - r * r) * 0.5, turn = -side * 0.42;
        o[p] = side * 1.0 + (x * Math.cos(turn) + z * Math.sin(turn)) * 0.66; o[p + 1] = 1.62 + y * 0.66; o[p + 2] = -1.75 + (z * Math.cos(turn) - x * Math.sin(turn)) * 0.66;
        o[p + 3] = yes; o[p + 4] = 0.55 + yes * 1.1;
      } else {
        const k = n - 3200, side = k % 2 ? 1 : -1, u = (k * 0.618 + t * 0.22) % 1, w = 0.02 + 0.09 * Math.sin(u * Math.PI);
        o[p] = side * (0.36 - u * 0.36); o[p + 1] = 1.62 + Math.sin(k) * w; o[p + 2] = -1.85 + Math.cos(k * 1.7) * w; o[p + 3] = 1; o[p + 4] = 1;
      }
    }
  },
};

const line = (past, weeks) => { // least squares, carried forward, as on the page
  const n = past.length, mx = (n - 1) / 2, my = past.reduce((a, b) => a + b) / n;
  const m = past.reduce((a, y, x) => a + (x - mx) * (y - my), 0) / past.reduce((a, _, x) => a + (x - mx) ** 2, 0);
  return Array.from({ length: weeks }, (_, i) => my + m * (n + i - mx));
};
const turnBy = (q, x, y, z) => { // a direction turned by a quaternion
  const tx = 2 * (q.y * z - q.z * y), ty = 2 * (q.z * x - q.x * z), tz = 2 * (q.x * y - q.y * x);
  return [x + q.w * tx + q.y * tz - q.z * ty, y + q.w * ty + q.z * tx - q.x * tz, z + q.w * tz + q.x * ty - q.y * tx];
};

export default async function enter({ reduced }) {
  const session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'hand-tracking'] });
  const root = document.documentElement, canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { xrCompatible: true, alpha: false, antialias: true });
  if (!gl) { session.end(); throw new Error('no webgl2'); }
  root.classList.add('in-vr');
  session.addEventListener('end', () => {
    root.classList.remove('in-vr'); document.dispatchEvent(new Event('vr-end')); sound?.close();
    gl.getExtension('WEBGL_lose_context')?.loseContext(); canvas.remove();
    document.getElementById(ORDER[now])?.scrollIntoView({ behavior: 'instant', block: 'start' }); // carry on where you were
  });
  let sound, now = 0, before = 0, moved = -10, time = 0, stamp = 0;
  try { sound = new AudioContext(); } catch { /* silent */ }
  const beep = (f, len = 0.09) => { if (!sound) return; const o = sound.createOscillator(), g = sound.createGain(), t = sound.currentTime; o.frequency.value = f; g.gain.setValueAtTime(0.06, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(sound.destination); o.start(t); o.stop(t + len); };

  await gl.makeXRCompatible?.();
  const layer = new XRWebGLLayer(session, gl, { antialias: true });
  if ('fixedFoveation' in layer) layer.fixedFoveation = 0.4;
  session.updateRenderState({ baseLayer: layer, depthNear: 0.05, depthFar: 30 });
  if (session.supportedFrameRates?.includes?.(72)) session.updateTargetFrameRate(72).catch(() => {}); // steady beats fast
  let space = await session.requestReferenceSpace('local-floor').catch(async () => (await session.requestReferenceSpace('local')).getOffsetReferenceSpace(new XRRigidTransform({ x: 0, y: -1.6, z: 0 })));

  // ── drawing ──
  const program = (v, f) => {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); }
    gl.bindAttribLocation(p, 0, 'a'); gl.bindAttribLocation(p, 1, 'c'); gl.linkProgram(p);
    const at = {}; for (const u of ['v', 'p', 'm', 'h', 't']) at[u] = gl.getUniformLocation(p, u);
    return { p, at };
  };
  const dots = program(DOTS_V, DOTS_F), flat = program(FLAT_V, FLAT_F);
  const EXTRA = 44, vb = new Float32Array((N + EXTRA) * 8); // the dots, then two pointers
  const dotArray = gl.createVertexArray(), dotBuffer = gl.createBuffer(); gl.bindVertexArray(dotArray); gl.bindBuffer(gl.ARRAY_BUFFER, dotBuffer); gl.bufferData(gl.ARRAY_BUFFER, vb.byteLength, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16);
  const quad = gl.createVertexArray(); gl.bindVertexArray(quad); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const texture = (w, h) => { const c = document.createElement('canvas'), t = gl.createTexture(); c.width = w; c.height = h; return { c, g: c.getContext('2d'), send(mip) { gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); if (mip) gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); for (const s of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, s, gl.CLAMP_TO_EDGE); }, use: () => gl.bindTexture(gl.TEXTURE_2D, t) }; };
  const floor = texture(256, 256), desk = texture(TW, TH);
  { const r = floor.g.createRadialGradient(128, 128, 4, 128, 128, 128); r.addColorStop(0, 'rgba(56,104,116,.55)'); r.addColorStop(0.35, 'rgba(38,78,90,.4)'); r.addColorStop(1, 'rgba(14,40,48,0)'); floor.g.fillStyle = r; floor.g.fillRect(0, 0, 256, 256); floor.send(); }
  const FLOOR = new Float32Array([9, 0, 0, 0, 0, 0, -9, 0, 0, 1, 0, 0, 0, 0, 0, 1]);

  // ── the room's state ──
  const hands = new Map(), sim = createRobot(), gas = { gas: 0.12 };
  const st = { hands: [], past: [...PAST], next: line(PAST, NEXT), bar: -1, answer: new Float32Array(3200), run: null, round: 0, share: 'base', heart: 78, found: 0, pay: Infinity, step: -1, field: -1 };
  const words = ORDER.map((id) => { const el = document.getElementById(id); return { title: el?.querySelector('.scene__h')?.textContent, say: el?.querySelector('.scene__line')?.textContent }; });
  words[0] = { title: 'Abhinav Sharma', say: document.querySelector('.hero__say')?.textContent };
  words[7] = { title: 'Say hello', say: document.querySelector('.contact__mail')?.textContent };
  const answers = () => { for (let n = 0; n < 3200; n++) { const c = n < 1600 ? 0 : 1, k = n - c * 1600, r = Math.sqrt((k + 0.5) / 1600), a = spiral(k); st.answer[n] = clamp((predict(st.run.clients[c].w, Math.cos(a) * r, Math.sin(a) * r) - 0.5) * 5 + 0.5); } };
  const train = (share) => { st.share = share; st.run = federation(share, 7); st.round = 0; answers(); };

  // Ready-made shapes, in their own units, placed by PLACE.
  const bytes = new Uint8Array(await (await fetch('/img/dots.bin')).arrayBuffer());
  const pack = (pts) => { const f = new Float32Array(N * 5), part = new Uint8Array(N); pts.sort((a, b) => a[0] - b[0]).forEach((p, i) => { for (let j = 0; j < 5; j++) f[i * 5 + j] = p[j]; part[i] = p[5] || 0; }); return { still: f, now: f.slice(), part }; };
  const face = () => Array.from({ length: N }, (_, i) => {
    const x = (bytes[i * 3] * 2 - 256) / 256, y = (250 - bytes[i * 3 + 1] * 2) / 256, l = bytes[i * 3 + 2] / 255;
    return [x, y, 0.62 * Math.exp(-(((x - 0.02) / 0.42) ** 2) - ((y - 0.32) / 0.6) ** 2) - 0.25, 0, 0.42 + 0.72 * l];
  });
  const MADE = { portrait: face, helmet, robot, hello: () => word('hello') }, made = {};
  const world = {}; // each scene's dots, in metres
  const head = [0, 1.6, 0];
  const build = (id) => {
    const o = (world[id] ||= new Float32Array(N * 5));
    if (ROOM[id]) { ROOM[id](o, time, st); return o; }
    const it = (made[id] ||= pack(MADE[id]())), [cx, cy, cz, s, yaw] = PLACE[id], c = Math.cos(yaw), q = Math.sin(yaw);
    if (id === 'robot') { // which sides of it you can see depends on where you stand
      const v = [head[0] - cx - sim.x * s, head[1] - cy, head[2] - cz - sim.z * s], l = Math.hypot(...v); v.forEach((x, i) => { eye[i] = x / l; }); lamp[0] = -0.45; lamp[1] = 0.8; lamp[2] = 0.4;
    }
    MOVES[id]?.(it.still, it.now, it.part, time, id === 'robot' ? { sim } : gas);
    for (let n = 0; n < N; n++) {
      const p = n * 5, x = it.now[p] * s, z = it.now[p + 2] * s;
      o[p] = cx + x * c + z * q; o[p + 1] = cy + it.now[p + 1] * s; o[p + 2] = cz + z * c - x * q; o[p + 3] = it.now[p + 3];
      o[p + 4] = (id === 'helmet' && !it.part[n] ? it.still[p + 4] : it.now[p + 4]) * (id === 'robot' ? 1.05 : id === 'portrait' ? 1.5 : 1.25);
    }
    return o;
  };

  // ── the lectern ──
  const BUTTONS = () => [['back', 'Back', 60, 210], ['next', 'Next', 290, 260], ...(ORDER[now] === 'thesis' ? [['do', st.share === 'base' ? 'Share everything' : 'Keep a layer private', 570, 460]] : ORDER[now] === 'robot' ? [['do', 'Repeat my path', 570, 400]] : ORDER[now] === 'tickets' ? [['do', 'Buy a ticket', 570, 400]] : ORDER[now] === 'iot' ? [['do', 'Read a device', 570, 400]] : []), ['leave', 'Leave', 1090, 210]];
  const BY = 640, BH = 112;
  let drawn = '', hover = '', spot = [...(DESK[ORDER[0]] || [0, 0.96, -0.86, 0])];
  const reading = () => {
    const id = ORDER[now];
    if (id === 'tickets') return st.step < 0 ? '' : PAY[st.step][1];
    if (id === 'iot') return FIELDS[st.field] || '';
    if (id === 'discountmate') return `In four weeks, about $${st.next[3].toFixed(2)}`;
    if (id === 'thesis' && st.run) return `${st.round < 40 ? `Round ${st.round} of 40. ` : ''}Threats found: ${st.run.scores().map((v) => `${Math.round(v * 100)}%`).join(' and ')}`;
    if (id === 'helmet') return `Methane ${Math.round(gas.gas * 95)}. Heart rate ${Math.round(st.heart)}. ${gas.gas > 0.62 ? 'Gas alert.' : 'All clear.'}`;
    if (id === 'robot') return sim.near >= 0 ? 'Metal found under the robot.' : `${sim.found.filter(Boolean).length} of 4 pieces of metal found.`;
    return '';
  };
  const css = (c, a = 1) => `rgba(${c.map((x) => Math.round(x * 255)).join()},${a})`;
  const paintDesk = () => {
    const text = reading(), key = [now, hover, text, st.share].join('|'); if (key === drawn) return; drawn = key;
    const { g } = desk, id = ORDER[now], accent = COLOUR[id] || INK;
    g.clearRect(0, 0, TW, TH); g.fillStyle = css([0.086, 0.212, 0.247], 0.94); g.beginPath(); g.roundRect(0, 0, TW, TH, 56); g.fill();
    g.textBaseline = 'alphabetic'; g.fillStyle = css(INK); g.font = "800 104px 'Site Sans', sans-serif"; g.fillText(words[now].title || '', 60, 142, TW - 120);
    const wrap = (s, y, step, limit) => { let row = ''; for (const w of `${s}`.split(/\s+/)) { if (g.measureText(`${row} ${w}`).width > TW - 120) { g.fillText(row, 60, y); y += step; row = w; if (!--limit) return y; } else row = row ? `${row} ${w}` : w; } g.fillText(row, 60, y); return y + step; };
    g.font = "500 45px 'Site Sans', sans-serif"; let y = wrap(words[now].say || '', 222, 58, 4);
    g.fillStyle = css(accent); g.font = "650 43px 'Site Sans', sans-serif"; y = wrap(TRY[id], y + 16, 54, 2);
    if (text) { g.fillStyle = css(INK); g.fillText(text, 60, Math.max(y + 14, 590)); }
    for (const [name, label, x, w] of BUTTONS()) {
      g.fillStyle = hover === name ? css(accent) : name === 'next' ? css(INK) : css([0.2, 0.36, 0.4]); g.beginPath(); g.roundRect(x, BY, w, BH, 56); g.fill();
      g.fillStyle = hover === name || name === 'next' ? css(GROUND) : css(INK); g.font = "700 44px 'Site Sans', sans-serif"; g.textAlign = 'center'; g.fillText(label, x + w / 2, BY + 72); g.textAlign = 'left';
    }
    desk.send(true);
  };
  const TILT = 0.45, tc = Math.cos(TILT), ts = Math.sin(TILT);
  const deskMatrix = new Float32Array(16);
  const axes = () => { const c = Math.cos(spot[3]), s = Math.sin(spot[3]); return { r: [c, 0, -s], u: [-s * ts, tc, -c * ts], n: [s * tc, ts, c * tc] }; };
  const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const buttonAt = (p) => { const { r, u } = axes(), d = [p[0] - spot[0], p[1] - spot[1], p[2] - spot[2]], x = (dot3(d, r) / PW + 0.5) * TW, y = (0.5 - dot3(d, u) / PH) * TH; return { over: x > 0 && x < TW && y > 0 && y < TH, name: BUTTONS().find(([, , bx, w]) => x > bx - 15 && x < bx + w + 15 && y > BY - 25 && y < BY + BH + 30)?.[0] || '' }; };
  const aimAt = (h) => { const { n } = axes(), k = dot3(h.dir, n); if (k > -0.02) return null; const t = dot3([spot[0] - h.from[0], spot[1] - h.from[1], spot[2] - h.from[2]], n) / k; if (t < 0 || t > 4) return null; const p = [0, 1, 2].map((i) => h.from[i] + h.dir[i] * t), hit = buttonAt(p); return hit.over ? { ...hit, p, t } : null; };

  // ── moving between projects ──
  const go = (to) => {
    before = now; now = (to + ORDER.length) % ORDER.length; moved = time; st.bar = -1; st.pay = Infinity; st.step = st.field = -1;
    const id = ORDER[now]; if (id === 'thesis') train('base'); if (id === 'robot') { sim.reset(); st.found = 0; } if (id === 'helmet') gas.gas = 0.12;
    beep(520, 0.12);
  };
  const press = (name) => {
    if (!name || time - moved < 0.5) return;
    if (name === 'next') go(now + 1); else if (name === 'back') go(now - 1); else if (name === 'leave') session.end();
    else if (ORDER[now] === 'thesis') { train(st.share === 'base' ? 'all' : 'base'); beep(420); }
    else if (ORDER[now] === 'tickets') { st.pay = time; st.step = -1; beep(420); } else if (ORDER[now] === 'iot') { st.field = (st.field + 1) % FIELDS.length; beep(420); } else { beep(420); sim.patrol(); }
  };
  const handOf = (src) => { if (!hands.has(src)) hands.set(src, { src, from: [0, 0, 0], dir: [0, 0, -1], at: [0, 1, 0], vel: [0, 0, 0], held: false, pose: false, flick: false, poke: false }); return hands.get(src); };
  const buzz = (h, power = 0.4, ms = 40) => { try { h.src.gamepad?.hapticActuators?.[0]?.pulse?.(power, ms); } catch { /* none */ } };
  const readHand = (h, frame) => {
    const ray = frame.getPose(h.src.targetRaySpace, space); h.pose = !!ray; if (!ray) return;
    const { position: p, orientation: q } = ray.transform; h.from = [p.x, p.y, p.z]; h.dir = turnBy(q, 0, 0, -1);
    const grip = h.src.gripSpace && frame.getPose(h.src.gripSpace, space), at = grip ? [grip.transform.position.x, grip.transform.position.y, grip.transform.position.z] : h.src.targetRayMode === 'tracked-pointer' ? h.from : h.from.map((x, i) => x + h.dir[i] * 0.6);
    h.vel = at.map((x, i) => (h.seen ? x - h.at[i] : 0)); h.at = at; h.seen = true;
  };
  const down = (e) => { const h = handOf(e.inputSource); readHand(h, e.frame); const on = aimAt(h); if (on) { if (on.name) buzz(h); press(on.name); } else { h.held = true; buzz(h, 0.2, 20); } };
  const up = (e) => { const h = handOf(e.inputSource); if (h.held) h.thrown = 6; h.held = false; };
  for (const t of ['select', 'squeeze']) { session.addEventListener(`${t}start`, down); session.addEventListener(`${t}end`, up); }
  session.addEventListener('inputsourceschange', (e) => e.removed.forEach((s) => hands.delete(s)));

  // ── every frame ──
  const pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), late = new Float32Array(N);
  for (let i = 0; i < N; i++) { late[i] = Math.random(); const a = Math.random() * TAU, r = 2 + Math.random() * 3; pos[i * 3] = Math.sin(a) * r; pos[i * 3 + 1] = Math.random() * 3; pos[i * 3 + 2] = Math.cos(a) * r; }
  let placed = false, learnt = 0, last = 0;

  const live = (dt) => { // what each project does while you are in it
    const id = ORDER[now], held = st.hands.filter((h) => h.held);
    if (id === 'thesis' && st.run && st.round < 40 && time - moved > 1.5 && (learnt += dt) > 0.13) { learnt = 0; st.round++; st.run.round(); answers(); if (st.round === 40) beep(760, 0.25); }
    if (id === 'tickets') { const step = PAY.filter(([at]) => time - st.pay >= at).length - 1; if (step > st.step) { st.step = step; if (step === 2) { beep(980, 0.25); st.hands.forEach((h) => buzz(h, 0.8, 120)); } } }
    if (id === 'helmet') { gas.gas = clamp(gas.gas + (held.length ? 0.28 : -0.16) * dt, 0.08, 1); st.heart += (76 + gas.gas * 55 - st.heart) * dt * 0.7; if (Math.floor(time) !== last) { last = Math.floor(time); gas.pulse = performance.now(); if (gas.gas > 0.62) beep(880); } }
    if (id === 'discountmate') {
      st.bar = -1;
      for (const h of st.hands) { // where the pointer meets the ring the bars stand on
        const a = h.dir[0] ** 2 + h.dir[2] ** 2, b = h.from[0] * h.dir[0] + h.from[2] * h.dir[2], c = h.from[0] ** 2 + h.from[2] ** 2 - (ARC - 0.1) ** 2, k = (-b + Math.sqrt(Math.max(0, b * b - a * c))) / (a || 1);
        const x = h.from[0] + h.dir[0] * k, y = h.from[1] + h.dir[1] * k, z = h.from[2] + h.dir[2] * k, i = Math.round((Math.atan2(x, -z) / 2.5 + 0.5) * (PAST.length + NEXT - 1));
        if (!h.held) h.bar = i >= 0 && i < PAST.length ? i : -1;
        if (h.bar >= 0) { st.bar = h.bar; if (h.held) { st.past[h.bar] = 2 + clamp((y - FOOT) / RISE, 0.02, 1) * 4; st.next = line(st.past, NEXT); } }
      }
    }
    if (id === 'robot') {
      const [cx, cy, cz, s] = PLACE.robot, ground = cy - 0.3 * s;
      for (const h of st.hands) {
        const axis = h.src.gamepad?.axes || [], sx = axis[2] || 0, sy = axis[3] || 0;
        if (Math.max(Math.abs(sx), Math.abs(sy)) > 0.4) { sim.send(Math.abs(sy) > Math.abs(sx) ? (sy < 0 ? 'forward' : 'backward') : sx < 0 ? 'left' : 'right'); break; }
        if (h.held && h.dir[1] < -0.05) {
          const k = (ground - h.from[1]) / h.dir[1], x = (h.from[0] + h.dir[0] * k - cx) / s - sim.x, z = (h.from[2] + h.dir[2] * k - cz) / s - sim.z;
          let turn = Math.atan2(-z, x) - sim.a; turn = Math.atan2(Math.sin(turn), Math.cos(turn));
          if (Math.hypot(x, z) > 0.12) sim.send(Math.abs(turn) > 0.14 ? (turn > 0 ? 'left' : 'right') : 'forward');
        }
      }
      sim.step(Math.min(dt, 0.04));
      const f = sim.found.filter(Boolean).length; if (f > st.found) { st.found = f; beep(980, 0.2); st.hands.forEach((h) => buzz(h, 0.9, 160)); }
    } else {
      for (const h of st.hands) { const x = h.src.gamepad?.axes?.[2] || 0; if (Math.abs(x) > 0.7 && !h.flick) { h.flick = true; go(now + Math.sign(x)); } else if (Math.abs(x) < 0.3) h.flick = false; }
    }
  };

  const move = (dt) => {
    const go_ = reduced ? 1 : clamp((time - moved) / 2.6), A = go_ < 1 ? build(ORDER[before]) : null, B = build(ORDER[now]), ca = COLOUR[ORDER[before]] || INK, cb = COLOUR[ORDER[now]] || INK;
    const step = dt * 60, stiff = (1 - Math.exp(-dt * 60 * 0.075)) * 0.55, drag = Math.exp(-dt * 60 * 0.2), pull = st.hands.filter((h) => h.held && ORDER[now] !== 'robot' && ORDER[now] !== 'discountmate' && ORDER[now] !== 'helmet');
    for (let n = 0; n < N; n++) {
      const p = n * 5, q = n * 3, o = n * 8, e = A ? smooth((go_ - late[n] * 0.35) / 0.65) : 1;
      let x = B[p], y = B[p + 1], z = B[p + 2], tint = B[p + 3], size = B[p + 4];
      if (A && e < 1) {
        x = A[p] + (x - A[p]) * e; y = A[p + 1] + (y - A[p + 1]) * e; z = A[p + 2] + (z - A[p + 2]) * e; tint = A[p + 3] + (tint - A[p + 3]) * e; size = A[p + 4] + (size - A[p + 4]) * e;
        const lift = Math.sin(e * Math.PI), a = lift * (1.1 + late[n] * 1.5) * (n % 2 ? 1 : -1), c = Math.cos(a), s = Math.sin(a), far = 1 + lift * 0.35; // they sweep around you on the way
        [x, z] = [(x * c + z * s) * far, (z * c - x * s) * far]; y += lift * (late[n] - 0.35) * 0.9;
      }
      let k = stiff, mine = null;
      for (let i = 0; i < pull.length; i++) if (late[(n * 7) % N] > i * 0.3 && late[(n * 7) % N] < i * 0.3 + 0.24) mine = pull[i];
      if (mine) { const a = spiral(n) + time * 2, v = Math.sin(n * 1.7), w = Math.sqrt(1 - v * v) * 0.16; x = mine.at[0] + Math.cos(a) * w; y = mine.at[1] + 0.04 + v * 0.16; z = mine.at[2] + Math.sin(a) * w; k *= 1.7; size *= 0.45; }
      for (const h of st.hands) {
        const dx = pos[q] - h.at[0], dy = pos[q + 1] - h.at[1], dz = pos[q + 2] - h.at[2], d2 = dx * dx + dy * dy + dz * dz;
        if (h.thrown && d2 < 0.12) { vel[q] += h.vel[0] * (0.7 + late[n]) * 0.9; vel[q + 1] += h.vel[1] * (0.7 + late[n]) * 0.9; vel[q + 2] += h.vel[2] * (0.7 + late[n]) * 0.9; }
        else if (!mine && d2 < 0.05) { const d = Math.sqrt(d2) || 0.01, g = (1 - d / 0.224) * 0.022 * step; vel[q] += (dx / d) * g; vel[q + 1] += (dy / d) * g; vel[q + 2] += (dz / d) * g; } // brushed aside
      }
      for (let j = 0, t = x; j < 3; j++, t = j === 1 ? y : z) { vel[q + j] = (vel[q + j] + (t - pos[q + j]) * k) * drag; pos[q + j] += vel[q + j] * step; }
      // never closer to the eyes than is comfortable
      const hx = pos[q] - head[0], hy = pos[q + 1] - head[1], hz = pos[q + 2] - head[2], near = Math.hypot(hx, hy, hz), out = near < 0.42 && near > 0.001 ? 0.42 / near : 1;
      vb[o] = head[0] + hx * out; vb[o + 1] = head[1] + hy * out; vb[o + 2] = head[2] + hz * out; vb[o + 3] = Math.max(0, size) * 0.0165;
      for (let j = 0; j < 3; j++) vb[o + 4 + j] = INK[j] + ((ca[j] + (cb[j] - ca[j]) * e) - INK[j]) * clamp(tint);
      vb[o + 7] = size > 0.01 ? 0.95 : 0;
    }
    vb.fill(0, N * 8);
    let o = N * 8; hover = '';
    for (const h of st.hands.slice(0, 2)) {
      if (h.thrown) h.thrown--;
      const on = aimAt(h), touch = buttonAt(h.at), gap = Math.abs(dot3([h.at[0] - spot[0], h.at[1] - spot[1], h.at[2] - spot[2]], axes().n));
      if (on?.name) hover = on.name;
      if (touch.name && gap < 0.03) { hover = touch.name; if (!h.poke) { h.poke = true; buzz(h); press(touch.name); } } else if (gap > 0.07) h.poke = false;
      if (h.src.targetRayMode !== 'tracked-pointer') continue;
      const reach = on ? on.t : 1.6;
      for (let i = 0; i < 22; i++, o += 8) { const t = (i / 21) * reach; for (let j = 0; j < 3; j++) { vb[o + j] = h.from[j] + h.dir[j] * t; vb[o + 4 + j] = INK[j]; } vb[o + 3] = i === 21 && on ? 0.022 : 0.006; vb[o + 7] = i === 21 && on ? 1 : 0.75 * (1 - i / 24); }
    }
  };

  const draw = (t, frame) => {
    session.requestAnimationFrame(draw);
    let pose = frame.getViewerPose(space); if (!pose) return;
    if (!placed) { // face the way you face, wherever you stand
      const { position: p, orientation: r } = pose.transform, d = turnBy(r, 0, 0, -1), a = Math.atan2(-d[0], -d[2]); placed = true;
      const eyes = p.y > 0.4 ? p.y : 1.6; // sitting down, the room comes down with you
      space = space.getOffsetReferenceSpace(new XRRigidTransform({ x: p.x, y: Math.min(0, eyes - 1.6), z: p.z }, { x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) }));
      pose = frame.getViewerPose(space); if (!pose) return;
    }
    const dt = Math.min(0.034, (t - stamp) / 1000 || 0.014); stamp = t; time += dt;
    const q = pose.transform.position; head[0] = q.x; head[1] = q.y; head[2] = q.z;
    st.hands = []; for (const src of session.inputSources) { const h = handOf(src); readHand(h, frame); if (h.pose) st.hands.push(h); }
    const want = DESK[ORDER[now]] || [0, 0.96, -0.86, 0]; for (let i = 0; i < 4; i++) spot[i] += (want[i] - spot[i]) * Math.min(1, dt * 4);
    live(dt); move(dt); paintDesk();
    const { r, u, n } = axes(); deskMatrix.set([r[0] * PW, r[1] * PW, r[2] * PW, 0, u[0] * PH, u[1] * PH, u[2] * PH, 0, n[0], n[1], n[2], 0, spot[0], spot[1], spot[2], 1]);

    gl.bindFramebuffer(gl.FRAMEBUFFER, layer.framebuffer);
    gl.clearColor(...GROUND, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindBuffer(gl.ARRAY_BUFFER, dotBuffer); gl.bufferSubData(gl.ARRAY_BUFFER, 0, vb);
    for (const view of pose.views) {
      const port = layer.getViewport(view); if (!port) continue;
      const v = view.transform.inverse.matrix, p = view.projectionMatrix; gl.viewport(port.x, port.y, port.width, port.height);
      const sheet = (tex, m) => { gl.useProgram(flat.p); gl.bindVertexArray(quad); tex.use(); gl.uniformMatrix4fv(flat.at.v, false, v); gl.uniformMatrix4fv(flat.at.p, false, p); gl.uniformMatrix4fv(flat.at.m, false, m); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
      const points = (from, count) => { gl.useProgram(dots.p); gl.bindVertexArray(dotArray); gl.uniformMatrix4fv(dots.at.v, false, v); gl.uniformMatrix4fv(dots.at.p, false, p); gl.uniform1f(dots.at.h, port.height / 2); gl.drawArrays(gl.POINTS, from, count); };
      sheet(floor, FLOOR); points(0, N); sheet(desk, deskMatrix); points(N, EXTRA);
    }
  };
  train('base');
  session.requestAnimationFrame(draw);
}
