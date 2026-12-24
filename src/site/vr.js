// The site in VR: a place to stand in, with the page's 3,999 dots, things to
// pick up and sound around you. WebXR with no library.
// Fetched only when the browser reports a headset (main.js).
//   vr/rooms.js   what happens in each of the eight places
//   vr/models.js  the solid things    vr/solid.js  drawing them
//   vr/panel.js   screens             vr/sound.js  every sound
import { N, helmet, robot, word } from './shapes.js';
import { MOVES, eye, lamp } from './moves.js';
import * as M from './vr/models.js';
import { program, solids } from './vr/solid.js';
import { FONT, css, panels } from './vr/panel.js';
import { makeSound, tone } from './vr/sound.js';
import { ribbons } from './vr/draw.js';
import { ORDER, makeRooms } from './vr/rooms.js';
import { NONE, TAU, add, around, back, clamp, facing, len, matrix, mix, pitch, smooth, spiral, sub, times, towards, turn, yaw } from './vr/math.js';

const DOTS_V = `#version 300 es
in vec4 a;in vec4 c;uniform mat4 v,p;uniform float h,lamp,dim;uniform vec3 look;out vec4 k;
void main(){vec4 e=v*vec4(a.xyz,1.);gl_Position=p*e;gl_PointSize=min(a.w*h*p[1][1]/max(gl_Position.w,.05),64.);
float cone=smoothstep(.72,.95,dot(normalize(e.xyz),look));k=c*mix(clamp(1.2+e.z*.11,.25,1.),(.12+cone*.75)*clamp(1.15+e.z*.12,.1,1.),lamp)*dim;}`;
const DOTS_F = `#version 300 es
precision mediump float;in vec4 k;out vec4 o;void main(){float l=length(gl_PointCoord-.5),e=fwidth(l);o=vec4(k.rgb*k.a,k.a)*(1.-smoothstep(.5-e*1.5,.5,l));}`;
const { INK, COLOUR, GROUND, TABLE } = M, LIST = Object.values(COLOUR);
const LEFT = [-1.95, -0.55], RIGHT = [0.98, 2.12]; // where the two tables begin and end

export default async function enter({ reduced }) {
  const session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'hand-tracking'] });
  const root = document.documentElement, canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { xrCompatible: true, alpha: false, antialias: true });
  if (!gl) { session.end(); throw new Error('no webgl2'); }
  root.classList.add('in-vr');
  const sound = makeSound();
  session.addEventListener('end', () => {
    root.classList.remove('in-vr'); document.dispatchEvent(new Event('vr-end')); sound.close();
    gl.getExtension('WEBGL_lose_context')?.loseContext(); canvas.remove();
    document.getElementById(ORDER[now])?.scrollIntoView({ behavior: 'instant', block: 'start' }); // carry on where you were
  });
  session.addEventListener('visibilitychange', () => sound.rest(session.visibilityState === 'hidden'));
  let now = 0, before = 0, stamp = 0;

  await gl.makeXRCompatible?.();
  const layer = new XRWebGLLayer(session, gl, { antialias: true });
  if ('fixedFoveation' in layer) layer.fixedFoveation = 0.4;
  session.updateRenderState({ baseLayer: layer, depthNear: 0.05, depthFar: 60 });
  if (session.supportedFrameRates?.includes?.(72)) session.updateTargetFrameRate(72).catch(() => {}); // steady beats fast
  let space = await session.requestReferenceSpace('local-floor').catch(async () => (await session.requestReferenceSpace('local')).getOffsetReferenceSpace(new XRRigidTransform({ x: 0, y: -1.6, z: 0 })));

  // ── drawing ──
  const dots = program(gl, DOTS_V, DOTS_F, ['a', 'c'], ['v', 'p', 'h', 'lamp', 'dim', 'look']), solid = solids(gl), flat = panels(gl), lines = ribbons(gl);
  const EXTRA = 44, vb = new Float32Array((N + EXTRA) * 8); // the dots, then two pointers
  const dotArray = gl.createVertexArray(), dotBuffer = gl.createBuffer(); gl.bindVertexArray(dotArray); gl.bindBuffer(gl.ARRAY_BUFFER, dotBuffer); gl.bufferData(gl.ARRAY_BUFFER, vb.byteLength, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16);
  const shadow = gl.createTexture();
  { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 32); r.addColorStop(0, 'rgba(4,16,20,.5)'); r.addColorStop(1, 'rgba(4,16,20,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); gl.bindTexture(gl.TEXTURE_2D, shadow); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); }

  // ── what every room can use ──
  const hands = new Map(), DESK = [0, 0.96, -0.86, 0], TILT = 0.45;
  let blink = null, dimmed = 1, dark = 0, under = false; // under: in the mine
  const vr = {
    time: 0, moved: -10, hands: [], head: [0, 1.6, 0], look: [0, 0, -1], done: new Set(), sound, lines, room: null,
    mesh: solid.mesh, panel: flat.make,
    descend(on) { under = on; },
    buzz(h, power = 0.4, ms = 40) { try { h.src.gamepad?.hapticActuators?.[0]?.pulse?.(power, ms); } catch { /* none */ } },
    blink(then) { blink ||= { t: 0, then }; },
    finish(id) { if (vr.done.has(id)) return; vr.done.add(id); sound.chord([10, 12, 14, 17], { vol: 0.05, delay: 0.7, at: small.find((t) => t.id === id).p }); },
    thing: ({ from, home, ...rest }) => ({ s: 1, shown: 0, lit: 0, vel: [0, 0, 0], loose: false, held: null, socket: null, tint: null, bounce: 0.35, q: home.q, p: [...(from || home.p)], home, first: home, ...rest, go(to) { this.home = to; this.loose = false; } }),
    remove(t) { if (t?.held) { t.held.hold = null; t.held = null; } },
    view(w, h) { // a picture of the room from somewhere else
      const tex = gl.createTexture(), fb = gl.createFramebuffer(), depth = gl.createRenderbuffer(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); for (const s of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, s, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); gl.bindRenderbuffer(gl.RENDERBUFFER, depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      const it = { tex, fb, w, h, fov: 1.15, want: null }; views.push(it); return it;
    },
  };
  const views = [];
  // Bare hands have no trigger and no stick, so they are told to pinch.
  const BARE = [['Pick up the remote and push the stick, or point at the ground and hold the trigger.', 'Point at the ground, then pinch and hold to drive there.'], ['Pull the trigger', 'Pinch'], ['Hold the trigger on a', 'Pinch a'], ['Hold the trigger and', 'Pinch and'], ['Hold the trigger', 'Pinch and hold']];
  const bare = () => vr.hands.some((h) => h.src.hand), say = (text) => (bare() ? BARE.reduce((t, [a, b]) => t.replace(a, b), text) : text);
  const words = ORDER.map((id) => document.getElementById(id)?.querySelector('.scene__line')?.textContent || '');
  words[0] = document.querySelector('.hero__say')?.textContent || ''; words[7] = document.querySelector('.contact__mail')?.textContent || '';

  // The six small ones: pick one up to look at it, tap it to go there.
  const small = Object.entries(M.small).map(([id, make], i) => { const a = 1.12 + i * 0.172, t = vr.thing({ mesh: solid.mesh(make()), home: { p: around(a, 0.7, TABLE.y + 0.092), q: yaw(-a) }, r: 0.066, float: true }); t.id = id; t.tap = () => go(ORDER.indexOf(id)); t.drop = () => { if (len(sub(t.p, spot)) > 0.4) return false; go(ORDER.indexOf(id)); t.go(t.first); return true; }; return t; });
  const rooms = makeRooms(vr); rooms.forEach((r) => { r.show = 0; });
  const mesh = { stage: solid.mesh(M.stage()), rim: solid.mesh(M.rim()), mine: solid.mesh(M.mine()), end: solid.mesh(M.endOfMine()), left: solid.mesh(M.table(...LEFT)), right: solid.mesh(M.table(...RIGHT)), easel: solid.mesh(M.easel(1.02, 0.675)), post: solid.mesh(M.post()), halo: solid.mesh(M.halo()), wand: solid.mesh(M.wand()), joint: solid.mesh(M.joint()) };

  // ── the desk: what this place is, and the way to the next ──
  let spot = [...DESK], sure = 0; const TW = 1360, TH = 900;
  const press = (name) => {
    if (!name || vr.time - vr.moved < 0.5) return;
    sound.note(tone(name === 'back' ? 5 : 7), { at: spot, vol: 0.07, long: 0.25 });
    if (name === 'next') go(now + 1); else if (name === 'back') go(now - 1); else if (name === 'leave') { if (vr.time < sure) session.end(); else sure = vr.time + 4; } else if (name === 'sound') { sound.toggle(); sound.note(tone(9), { vol: 0.08 }); } else vr.room.press(name.slice(2));
  };
  const desk = vr.panel({
    w: 1.02, h: 0.675, W: TW, H: TH, press, key: () => [now, vr.room.words?.() || '', say(vr.room.say), vr.room.buttons?.().join(), sound.on, vr.done.size, vr.time < sure].join('|'),
    paint(g, p) {
      const { room } = vr, accent = COLOUR[room.id] || INK; g.fillStyle = css([0.086, 0.212, 0.247]); g.beginPath(); g.roundRect(0, 0, TW, TH, 54); g.fill();
      g.fillStyle = css(INK); g.font = `800 96px ${FONT}`; g.fillText(room.title, 60, 134, 1000); g.font = `600 36px ${FONT}`; g.fillStyle = css([0.64, 0.74, 0.74]); g.textAlign = 'right'; g.fillText(`${vr.done.size} of 6 tried`, TW - 60, 128); g.textAlign = 'left';
      g.fillStyle = css(INK); g.font = `500 42px ${FONT}`; let y = p.wrap(words[now], 60, 208, TW - 120, 53, 4);
      g.fillStyle = css(accent); g.font = `700 42px ${FONT}`; y = p.wrap(say(room.say), 60, y + 14, TW - 120, 53, 3);
      const text = room.words?.(); if (text) { g.fillStyle = css(INK); g.font = `600 40px ${FONT}`; p.wrap(text, 60, y + 14, TW - 120, 50, 2); }
      const own = room.buttons?.() || []; own.forEach(([name, label], i) => { const w = own.length > 1 ? 612 : 1240; p.pill(`r:${name}`, label, 60 + i * 628, 650, w, 100, { fill: accent, ink: GROUND, hot: INK }); });
      p.pill('back', 'Back', 60, 768, 236, 100); p.pill('next', 'Next', 312, 768, 416, 100, { fill: INK, ink: GROUND }); p.pill('sound', sound.on ? 'Sound on' : 'Sound off', 744, 768, 306, 100); const ask = vr.time < sure; p.pill('leave', ask ? 'Press again' : 'Leave', 1066, 768, 234, 100, ask ? { fill: COLOUR.iot, ink: GROUND, size: 38 } : {});
    },
  });

  // ── moving between places ──
  const swap = (to) => {
    const old = vr.room; old?.leave?.(); before = now; now = to; vr.room = rooms[now]; vr.moved = vr.time;
    for (const h of hands.values()) { if (h.hold) { h.hold.held = null; h.hold.go(h.hold.first); h.hold = null; } h.free = false; h.last = null; h.bar = -1; }
    vr.room.start?.(); sound.pad(vr.room.pad);
  };
  const go = (to) => {
    to = (to + ORDER.length) % ORDER.length; if (to === now && vr.room) return; const jump = () => swap(to); if (under) vr.blink(jump); else jump();
    sound.air({ from: 240, to: 1100, long: 0.8, vol: 0.14, q: 0.6 }); sound.air({ from: 1100, to: 260, long: 1.4, vol: 0.12, delay: 0.7, q: 0.6 }); sound.chord([5, 8], { vol: 0.05, delay: 1.7 });
  };

  // ── hands ──
  const handOf = (src) => { if (!hands.has(src)) hands.set(src, { src, side: src.handedness, from: [0, 0, 0], dir: [0, 0, -1], at: [0, 1, 0], tip: [0, 1, 0], q: NONE, vel: [0, 0, 0], stick: [0, 0], free: false, hold: null, over: null, panel: null, poke: false, thrown: 0, joints: null }); return hands.get(src); };
  const xyz = (p) => [p.x, p.y, p.z], xyzw = (q) => [q.x, q.y, q.z, q.w];
  const readHand = (h, frame, dt) => {
    const ray = frame.getPose(h.src.targetRaySpace, space); h.pose = !!ray; if (!ray) return;
    h.from = xyz(ray.transform.position); h.dir = turn(xyzw(ray.transform.orientation), [0, 0, -1]);
    const grip = h.src.gripSpace && frame.getPose(h.src.gripSpace, space), at = grip ? xyz(grip.transform.position) : h.src.targetRayMode === 'tracked-pointer' ? h.from : add(h.from, h.dir, 0.6); h.q = xyzw((grip || ray).transform.orientation);
    if (dt) { const k = Math.min(1, dt * 18), v = h.seen ? sub(at, h.at).map((x) => x / dt) : [0, 0, 0]; h.vel = h.vel.map((x, i) => mix(x, v[i], k)); }
    h.at = at; h.tip = add(at, h.dir, 0.07); h.seen = true; const axes = h.src.gamepad?.axes || []; h.stick = [axes[2] || 0, axes[3] || 0];
    if (h.src.hand && frame.getJointPose) { h.joints ||= new Float32Array(100); h.count = 0; for (const [name, joint] of h.src.hand.entries()) { const j = frame.getJointPose(joint, space); if (!j || h.count > 24) continue; const p = j.transform.position; h.joints.set([p.x, p.y, p.z, Math.max(0.004, j.radius || 0.008)], h.count++ * 4); if (name === 'index-finger-tip') h.tip = xyz(p); } }
  };
  const things = () => (under ? vr.room.things || [] : [...(vr.room.things || []), ...small]).filter((t) => !t.hidden && t.shown > 0.6);
  const screens = () => [desk, ...(vr.room.panels || [])];
  const aim = (h) => { // what a hand is pointing at, or could take hold of
    h.panel = null; h.over = null; let best = 0.07;
    if (!h.hold) for (const t of things()) { const d = len(sub(t.p, h.at)) - t.r * 0.7; if (d < best) { best = d; h.over = t; h.near = true; } }
    if (h.over && !h.over.held) return; h.over = null; h.near = false;
    for (const p of screens()) { if (p.live || (p.owner && p.owner === h.hold)) continue; const hit = p.aim(h.from, h.dir); if (hit && (!h.panel || hit.t < h.panel.t)) h.panel = hit; }
    if (h.hold || h.panel?.name) return; let near = 9;
    for (const t of things()) { const v = sub(t.p, h.from), k = v[0] * h.dir[0] + v[1] * h.dir[1] + v[2] * h.dir[2]; if (k < 0.05 || k > 4.5 || (h.panel && h.panel.panel.owner !== t && k > h.panel.t)) continue; const off = len(sub(add(h.from, h.dir, k), t.p)) / (t.r + k * 0.02); if (off < 1 && off + k * 0.2 < near) { near = off + k * 0.2; h.over = t; } }
  };
  const take = (h, t, kind) => {
    if (t.held) t.held.hold = null; const q = back(h.q); Object.assign(t, { held: h, loose: false, touched: true, off: turn(q, sub(t.p, h.at)), offq: times(q, t.q) }); h.hold = t; h.kind = kind; h.since = vr.time; h.began = h.at;
    sound.note(tone(8), { at: t.p, vol: 0.06, long: 0.18 }); sound.air({ at: t.p, from: 2200, to: 900, long: 0.05, vol: 0.1 }); vr.buzz(h, 0.45, 30);
  };
  const let_ = (h) => {
    const t = h.hold; h.hold = null; if (!t) return; t.held = null; if (t.tap && vr.time - h.since < 0.3 && len(sub(h.at, h.began)) < 0.07) { t.go(t.home); t.tap(); return; }
    if (t.pull || t.drop?.()) return; t.vel = h.vel.map((x) => x * 1.15); t.turn = [h.vel[2] * 2, h.vel[0], -h.vel[0] * 2]; t.loose = true; t.rest = 0; t.age = 0; if (len(h.vel) > 0.9) sound.air({ at: t.p, from: 500, to: 1300, long: 0.22, vol: 0.07 });
  };
  const down = (kind) => (e) => {
    const h = handOf(e.inputSource); readHand(h, e.frame); aim(h);
    if (h.panel?.name) { vr.buzz(h, 0.35, 25); if (h.panel.panel !== desk) sound.note(tone(7), { at: h.panel.panel.p, vol: 0.06, long: 0.2 }); h.panel.panel.press?.(h.panel.name); } else if (h.hold) return; else if (h.over) take(h, h.over, kind); else if (!h.panel) { h.free = kind; vr.buzz(h, 0.2, 20); }
  };
  const up = (kind) => (e) => { const h = handOf(e.inputSource); if (h.hold && h.kind === kind) let_(h); if (h.free === kind) { if (vr.room.gather) { h.thrown = 6; if (len(h.vel) > 0.5) sound.air({ at: h.at, from: 400, to: 1500, long: 0.4, vol: 0.12 }); } h.free = false; } };
  for (const t of ['select', 'squeeze']) { session.addEventListener(`${t}start`, down(t)); session.addEventListener(`${t}end`, up(t)); }
  session.addEventListener('inputsourceschange', (e) => e.removed.forEach((s) => { const h = hands.get(s); if (h?.hold) { h.hold.held = null; h.hold.go(h.hold.home); } hands.delete(s); }));
  const spin = (way) => { const [x, , z] = vr.head, a = -way * TAU / 12, h = turn(yaw(a), [x, 0, z]), q = yaw(a); space = space.getOffsetReferenceSpace(new XRRigidTransform({ x: x - h[0], y: 0, z: z - h[2] }, { x: q[0], y: q[1], z: q[2], w: q[3] })); sound.air({ from: 900, to: 500, long: 0.08, vol: 0.06 }); };

  // ── the dots ──
  const bytes = new Uint8Array(await (await fetch('/img/dots.bin')).arrayBuffer());
  const pack = (pts) => { const f = new Float32Array(N * 5), part = new Uint8Array(N); pts.sort((a, b) => a[0] - b[0]).forEach((p, i) => { for (let j = 0; j < 5; j++) f[i * 5 + j] = p[j]; part[i] = p[5] || 0; }); return { still: f, now: f.slice(), part }; };
  const face = () => Array.from({ length: N }, (_, i) => {
    const x = (bytes[i * 3] * 2 - 256) / 256, y = (250 - bytes[i * 3 + 1] * 2) / 256, l = bytes[i * 3 + 2] / 255;
    return [x, y, 0.62 * Math.exp(-(((x - 0.02) / 0.42) ** 2) - ((y - 0.32) / 0.6) ** 2) - 0.25, 0, 0.42 + 0.72 * l];
  });
  const MADE = { portrait: face, helmet, robot, hello: () => word('hello') }, made = {}, world = {};
  const build = (room) => { // where a room wants its dots, in metres
    const { id } = room, o = (world[id] ||= new Float32Array(N * 5)); if (room.dots) { room.dots(o, vr.time); return o; }
    const it = (made[id] ||= pack(MADE[id]())), [cx, cy, cz, s, way] = room.place(), c = Math.cos(way), q = Math.sin(way);
    if (id === 'robot') { // which sides of it you can see depends on where you stand
      const { sim } = room, v = [vr.head[0] - cx - sim.x * s, vr.head[1] - cy, vr.head[2] - cz - sim.z * s], l = Math.hypot(...v); v.forEach((x, i) => { eye[i] = x / l; }); lamp[0] = -0.45; lamp[1] = 0.8; lamp[2] = 0.4;
    } else if (id === 'helmet') { const v = [vr.head[0] - cx, vr.head[1] - cy, vr.head[2] - cz], l = Math.hypot(...v); eye[0] = (v[0] * c - v[2] * q) / l; eye[1] = v[1] / l; eye[2] = (v[0] * q + v[2] * c) / l; lamp[0] = -0.45; lamp[1] = 0.8; lamp[2] = 0.4; }
    MOVES[id]?.(it.still, it.now, it.part, vr.time, room.state);
    const grow = id === 'robot' ? 1.05 : id === 'portrait' ? 1.5 * Math.sqrt(s / 1.15) : 1.25;
    for (let n = 0; n < N; n++) { const p = n * 5, x = it.now[p] * s, z = it.now[p + 2] * s; o[p] = cx + x * c + z * q; o[p + 1] = cy + it.now[p + 1] * s; o[p + 2] = cz + z * c - x * q; o[p + 3] = it.now[p + 3]; o[p + 4] = it.now[p + 4] * grow; }
    room.after?.(o, vr.time); return o;
  };
  const pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), late = new Float32Array(N);
  for (let i = 0; i < N; i++) { late[i] = Math.random(); const a = Math.random() * TAU, r = 2 + Math.random() * 3; pos[i * 3] = Math.sin(a) * r; pos[i * 3 + 1] = Math.random() * 3; pos[i * 3 + 2] = Math.cos(a) * r; }

  const move = (dt) => {
    const { time, head } = vr, go_ = reduced ? 1 : clamp((time - vr.moved) / 2.6), A = go_ < 1 ? build(rooms[before]) : null, B = build(vr.room), ca = COLOUR[ORDER[before]] || INK, cb = COLOUR[ORDER[now]] || INK;
    const step = dt * 60, stiff = (1 - Math.exp(-dt * 60 * 0.075)) * 0.55, drag = Math.exp(-dt * 60 * 0.2), pull = vr.room.gather ? vr.hands.filter((h) => h.free) : [], rgb = [0, 0, 0];
    for (const h of vr.hands) h.brush = 0;
    for (let n = 0; n < N; n++) {
      const p = n * 5, q = n * 3, o = n * 8, e = A ? smooth((go_ - late[n] * 0.35) / 0.65) : 1;
      let x = B[p], y = B[p + 1], z = B[p + 2], tint = B[p + 3], size = B[p + 4];
      if (A && e < 1) {
        x = A[p] + (x - A[p]) * e; y = A[p + 1] + (y - A[p + 1]) * e; z = A[p + 2] + (z - A[p + 2]) * e; tint = A[p + 3] + (tint - A[p + 3]) * e; size = A[p + 4] + (size - A[p + 4]) * e;
        const lift = Math.sin(e * Math.PI), a = lift * (1.1 + late[n] * 1.5) * (n % 2 ? 1 : -1), c = Math.cos(a), s = Math.sin(a), far = 1 + lift * 0.35, sx = (x * c + z * s) * far; // they sweep around you on the way
        z = (z * c - x * s) * far; x = sx; y += lift * (late[n] - 0.35) * 0.9;
      }
      let k = stiff, mine = null; const lot = late[(n * 7) % N];
      for (let i = 0; i < pull.length; i++) if (lot > i * 0.3 && lot < i * 0.3 + 0.24) mine = pull[i];
      if (mine) { const a = spiral(n) + time * 2, v = Math.sin(n * 1.7), w = Math.sqrt(1 - v * v) * 0.16; x = mine.at[0] + Math.cos(a) * w; y = mine.at[1] + 0.04 + v * 0.16; z = mine.at[2] + Math.sin(a) * w; k *= 1.7; size *= 0.45; }
      for (let i = 0; i < vr.hands.length; i++) {
        const h = vr.hands[i], dx = pos[q] - h.at[0], dy = pos[q + 1] - h.at[1], dz = pos[q + 2] - h.at[2], d2 = dx * dx + dy * dy + dz * dz; if (d2 > 0.12) continue;
        if (h.thrown) for (let j = 0; j < 3; j++) vel[q + j] += h.vel[j] * 0.0125 * (0.7 + late[n]);
        else if (!mine && d2 < 0.05) { h.brush++; const d = Math.sqrt(d2) || 0.01, g = (1 - d / 0.224) * 0.022 * step; vel[q] += (dx / d) * g; vel[q + 1] += (dy / d) * g; vel[q + 2] += (dz / d) * g; } // brushed aside
      }
      for (let j = 0, t = x; j < 3; j++, t = j === 1 ? y : z) { vel[q + j] = (vel[q + j] + (t - pos[q + j]) * k) * drag; pos[q + j] += vel[q + j] * step; }
      // never closer to the eyes than is comfortable
      const hx = pos[q] - head[0], hy = pos[q + 1] - head[1], hz = pos[q + 2] - head[2], near = Math.hypot(hx, hy, hz), out = near < 0.42 && near > 0.001 ? 0.42 / near : 1;
      vb[o] = head[0] + hx * out; vb[o + 1] = head[1] + hy * out; vb[o + 2] = head[2] + hz * out; vb[o + 3] = Math.max(0, size) * 0.0165;
      if (tint >= 1.99) { const c = LIST[Math.round(tint) - 2] || INK; for (let j = 0; j < 3; j++) rgb[j] = c[j]; } else for (let j = 0; j < 3; j++) rgb[j] = INK[j] + ((ca[j] + (cb[j] - ca[j]) * e) - INK[j]) * clamp(tint);
      vb[o + 4] = rgb[0]; vb[o + 5] = rgb[1]; vb[o + 6] = rgb[2]; vb[o + 7] = size > 0.01 ? 0.95 : 0;
    }
    vb.fill(0, N * 8); let o = N * 8;
    for (const h of vr.hands.slice(0, 2)) {
      if (h.thrown) h.thrown--;
      if (h.brush > 6 && len(h.vel) > 0.25 && time > (h.rang || 0)) { h.rang = time + 0.09; sound.note(tone(Math.round((h.at[1] - 0.7) * 11)), { at: h.at, vol: 0.02 + Math.min(0.05, len(h.vel) * 0.025), long: 0.6 }); vr.buzz(h, 0.1, 10); }
      if (h.src.targetRayMode !== 'tracked-pointer' || h.hold || h.near) continue;
      const end = h.panel ? h.panel.t : h.over ? len(sub(h.over.p, h.from)) - h.over.r : 0, reach = end || 1.4;
      for (let i = 0; i < 22; i++, o += 8) { const t = (i / 21) * reach, tip = i === 21 && end; for (let j = 0; j < 3; j++) { vb[o + j] = h.from[j] + h.dir[j] * t; vb[o + 4 + j] = INK[j]; } vb[o + 3] = tip ? 0.02 : 0.0055; vb[o + 7] = tip ? 1 : 0.7 * (1 - i / 24); }
    }
  };

  // ── solid things: held, thrown, or on their way home ──
  const ground = (p) => { const r = Math.hypot(p[0], p[2]), a = Math.atan2(p[0], -p[2]), on = (t) => a > t[0] && a < t[1] && r > TABLE.r0 && r < TABLE.r1; return p[1] > TABLE.y - 0.06 && !under && ((vr.room.table && on(LEFT)) || on(RIGHT)) ? TABLE.y : r < 3.6 ? 0 : -0.3; };
  const settle = (t, here, dt) => {
    t.shown += ((here && !t.hidden ? 1 : 0) - t.shown) * Math.min(1, dt * 7); t.lit += ((vr.hands.some((h) => h.over === t) ? 0.55 : t.hint && !t.touched ? 0.16 + 0.16 * Math.sin(vr.time * 3) : 0) - t.lit) * Math.min(1, dt * 14); if (!here) return;
    if (t.held) { const h = t.held; if (t.pull) { t.pull(h); return; } const reach = len(t.off), want = Math.min(reach, t.r * 0.75 + 0.02); t.off = t.off.map((x) => x * (1 - (1 - want / (reach || 1)) * Math.min(1, dt * 11))); t.p = add(h.at, turn(h.q, t.off)); t.q = times(h.q, t.offq); return; }
    if (t.loose) {
      t.age += dt; t.vel[1] -= 5.5 * dt; t.p = add(t.p, t.vel, dt); const w = len(t.turn) * dt; if (w > 0.0005) { const a = t.turn.map((x) => x * dt / w), s = Math.sin(w / 2); t.q = times([a[0] * s, a[1] * s, a[2] * s, Math.cos(w / 2)], t.q); }
      const floor = ground(t.p) + Math.min(t.r * 0.6, 0.07); if (t.p[1] < floor && t.vel[1] < 0) { const hit = -t.vel[1]; t.p[1] = floor; t.vel = [t.vel[0] * 0.72, hit > 0.5 ? hit * t.bounce : 0, t.vel[2] * 0.72]; t.turn = t.turn.map((x) => x * 0.5); if (hit > 0.5) { sound.air({ at: t.p, from: 420, to: 130, long: 0.09, vol: Math.min(0.3, hit * 0.08), type: 'lowpass' }); sound.note(170 + 60 / t.r / 10, { at: t.p, vol: Math.min(0.12, hit * 0.03), long: 0.1 }); } }
      if (len(t.vel) < 0.12) t.rest += dt; if (t.rest > 1.6 || t.age > 5) { t.loose = false; sound.air({ at: t.p, from: 500, to: 1200, long: 0.35, vol: 0.04 }); } return;
    }
    if (t.pull) return; const k = 1 - Math.exp(-dt * 7), bob = t.float ? Math.sin(vr.time * 1.4 + t.r * 90 + t.home.p[0] * 5) * 0.006 : 0; t.p = t.p.map((x, i) => mix(x, t.home.p[i] + (i === 1 ? bob : 0), k)); t.q = towards(t.q, t.home.q, k);
  };

  // ── one picture of the room ──
  const accent = [...INK], mm = new Float32Array(16), DOWN = pitch(-TAU / 4), pen = { draw: solid.draw };
  const paint = (e, forCamera) => {
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(false); solid.sky(e); gl.depthMask(true); solid.begin(e);
    if (under) { solid.draw(mesh.mine); solid.draw(mesh.end); } else { solid.draw(mesh.stage); solid.draw(mesh.rim, undefined, 0.8, accent, 1); }
    if (!under) {
      solid.draw(mesh.right); const s = leftUp; if (s > 0.01) solid.draw(mesh.left, matrix([0, (s - 1) * 0.95, 0], NONE, 1, mm));
      for (const t of small) { const on = vr.done.has(t.id), here = vr.room.id === t.id; solid.draw(mesh.halo, matrix([t.first.p[0], TABLE.y, t.first.p[2]], NONE, 1, mm), here ? 0.9 : on ? 0.5 : 0, here ? INK : on ? COLOUR[t.id] : [0.45, 0.56, 0.57], 1); solid.draw(t.mesh, matrix(t.p, t.q, Math.max(0.001, t.shown * (1 + t.lit * 0.18)), mm), t.lit); }
    }
    for (const r of rooms) if (r.show > 0.01) { r.draw?.(pen, r.show); for (const t of r.things || []) if (t.mesh && t.shown > 0.01) solid.draw(t.mesh, matrix(t.p, t.q, t.shown * (1 + (t.held ? 0 : t.lit * 0.12)), mm), t.lit, t.tint || INK, t.tint ? 0.85 : 0); }
    solid.draw(mesh.easel, matrix(desk.p, desk.q, 1, mm)); solid.draw(mesh.post, matrix([spot[0], 0, spot[2]], NONE, 1, mm));
    if (lines.any && !under) solid.draw(lines.mesh, undefined, 0.2);
    if (!forCamera) for (const h of vr.hands) { if (h.joints && h.count) solid.joints(mesh.joint, h.joints, h.count); else if (h.src.targetRayMode === 'tracked-pointer' && (!h.hold || h.hold.pull)) solid.draw(mesh.wand, matrix(h.at, h.q, 1, mm), 0.08); }
    flat.begin(e); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    if (!under) for (const t of [...small, ...(vr.room.things || [])]) if (t.shown > 0.5 && !t.hidden && t.mesh) { const y = ground([t.p[0], Math.max(t.p[1], 0), t.p[2]]), up = t.p[1] - y; if (up < 0.6) flat.sheet(shadow, [t.p[0], y + 0.003, t.p[2]], DOWN, t.r * (2.6 + up * 3), t.r * (2.6 + up * 3), e.dim); }
    gl.depthMask(true); if (forCamera) flat.draw(desk, e.dim); else for (const r of rooms) if (r.show > 0.01 && (!under || r === vr.room)) for (const p of r.panels || []) flat.draw(p, e.dim);
    if (!forCamera) flat.draw(desk, e.dim);
    gl.depthMask(false); gl.useProgram(dots.p); gl.bindVertexArray(dotArray); const u = dots.at; gl.uniformMatrix4fv(u.v, false, e.v); gl.uniformMatrix4fv(u.p, false, e.p); gl.uniform1f(u.h, e.h); gl.uniform1f(u.lamp, e.lamp); gl.uniform1f(u.dim, e.dim);
    const l = e.lookIn; gl.uniform3f(u.look, l[0], l[1], l[2]); gl.drawArrays(gl.POINTS, 0, forCamera ? N : N + EXTRA); gl.depthMask(true);
  };
  const flatten = (p, q) => { const b = back(q), t = turn(b, p); return matrix([-t[0], -t[1], -t[2]], b); };
  const camera = (it) => {
    const { p, q } = it.want; it.want = null; const f = 1 / Math.tan(it.fov / 2), near = 0.12, far = 60, v = flatten(p, q);
    const proj = new Float32Array([f * it.h / it.w, 0, 0, 0, 0, f, 0, 0, 0, 0, -(far + near) / (far - near), -1, 0, 0, (-2 * far * near) / (far - near), 0]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, it.fb); gl.viewport(0, 0, it.w, it.h); gl.clearColor(...GROUND, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); paint({ v, p: proj, eye: p, look: vr.look, lookIn: [0, 0, -1], far: haze, tint: accent, time: vr.time, lamp: 0, dim: 1, h: it.h / 2 }, true);
  };
  const haze = [0.07, 0.195, 0.23]; let placed = false, leftUp = 0;

  const draw = (t, frame) => {
    session.requestAnimationFrame(draw);
    let pose = frame.getViewerPose(space); if (!pose) return;
    if (!placed) { // face the way you face, wherever you stand
      const { position: p, orientation: r } = pose.transform, d = turn(xyzw(r), [0, 0, -1]), q = yaw(Math.atan2(-d[0], -d[2])); placed = true;
      const eyes = p.y > 0.4 ? p.y : 1.6; // sitting down, the room comes down with you
      space = space.getOffsetReferenceSpace(new XRRigidTransform({ x: p.x, y: Math.min(0, eyes - 1.6), z: p.z }, { x: q[0], y: q[1], z: q[2], w: q[3] })); pose = frame.getViewerPose(space); if (!pose) return;
    }
    const dt = Math.min(0.034, (t - stamp) / 1000 || 0.014); stamp = t; vr.time += dt;
    const face_ = xyzw(pose.transform.orientation); vr.head = xyz(pose.transform.position); vr.look = turn(face_, [0, 0, -1]); sound.listen(vr.head, vr.look, turn(face_, [0, 1, 0]));
    vr.hands = []; for (const src of session.inputSources) { const h = handOf(src); readHand(h, frame, dt); if (h.pose) vr.hands.push(h); }

    if (blink) { blink.t += dt; if (blink.t > 0.22 && blink.then) { blink.then(); blink.then = null; } dimmed = clamp(Math.abs(blink.t - 0.25) / 0.22); if (blink.t > 0.5) { blink = null; dimmed = 1; } }
    dark = under ? 1 : 0; const { room } = vr, hue = COLOUR[room.id] || INK; for (let i = 0; i < 3; i++) accent[i] += (hue[i] - accent[i]) * Math.min(1, dt * 2);
    const want = room.desk || DESK; for (let i = 0; i < 4; i++) spot[i] += (want[i] - spot[i]) * Math.min(1, dt * 4);
    desk.p = spot.slice(0, 3); desk.q = facing(-spot[3], TILT); leftUp += ((room.table ? 1 : 0) - leftUp) * Math.min(1, dt * 5);

    for (const h of vr.hands) {
      const was = h.over, on = h.panel?.name; aim(h);
      if (h.over && h.over !== was) { vr.buzz(h, 0.12, 12); sound.note(tone(12), { at: h.over.p, vol: 0.018, long: 0.08 }); } else if (h.panel?.name && h.panel.name !== on) { vr.buzz(h, 0.1, 10); sound.note(tone(11), { at: h.tip, vol: 0.014, long: 0.06 }); }
      let pokes = false; if (!h.hold) for (const p of screens()) { if (p.live) continue; const hit = p.touch(h.tip); if (hit.name && hit.gap < 0.025) { pokes = true; if (!h.poke) { h.poke = true; vr.buzz(h, 0.5, 30); if (p !== desk) sound.note(tone(7), { at: h.tip, vol: 0.07, long: 0.2 }); p.press?.(hit.name); } break; } if (hit.name && hit.gap < 0.06) pokes = true; } if (!pokes) h.poke = false;
      const drives = room.drives && (h.side !== 'right' || h.hold === room.things[0]), x = h.stick[0]; if (drives) continue; if (Math.abs(x) > 0.7 && !h.flick) { h.flick = true; spin(Math.sign(x)); } else if (Math.abs(x) < 0.3) h.flick = false;
    }
    for (const p of screens()) p.hover = vr.hands.find((h) => h.panel?.panel === p)?.panel.name || '';
    room.frame?.(dt); if (blink) for (const h of vr.hands) h.free = false;
    for (const r of rooms) { r.show += ((r === room ? 1 : 0) - r.show) * Math.min(1, dt * 6); if (r.show < 0.01) r.show = 0; for (const p of r.panels || []) if (!p.owner) p.show = r.show; for (const x of r.things || []) if (r.show || x.shown > 0.01) settle(x, r === room, dt); }
    for (const x of small) settle(x, true, dt);
    move(dt); lines.send(); for (const p of screens()) p.update();

    gl.bindBuffer(gl.ARRAY_BUFFER, dotBuffer); gl.bufferSubData(gl.ARRAY_BUFFER, 0, vb);
    for (const v of views) if (v.want) { if (room.id === 'robot') camera(v); else v.want = null; }
    gl.bindFramebuffer(gl.FRAMEBUFFER, layer.framebuffer); gl.clearColor(...GROUND, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    for (const view of pose.views) {
      const port = layer.getViewport(view); if (!port) continue; gl.viewport(port.x, port.y, port.width, port.height);
      const eyeAt = xyz(view.transform.position), l = turn(back(xyzw(view.transform.orientation)), vr.look);
      paint({ v: view.transform.inverse.matrix, p: view.projectionMatrix, eye: eyeAt, look: vr.look, lookIn: l, far: haze, tint: accent, time: vr.time, lamp: dark, dim: dimmed, h: port.height / 2 }, false);
    }
  };
  swap(0); vr.moved = -10;
  session.requestAnimationFrame(draw);
}
