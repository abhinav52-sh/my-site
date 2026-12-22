import { BoxGeometry, BufferGeometry, CircleGeometry, EdgesGeometry, Group, IcosahedronGeometry, LineBasicMaterial, LineSegments, MathUtils, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, RingGeometry, Vector3, WebGLRenderTarget } from 'three';
import { GROUND_2, HUE, INK, WHITE, css } from '../palette.js';
import { solid } from '../look/solid.js';
import { at, ball, box, cylinder, puck } from '../look/forms.js';
import { NECK, WHEELS, WHEEL_R, flag, grass, mine, pine, roverBody, roverHead, wheelOf } from '../look/models.js';
import { card, font, isUpright, makeStageCamera, pocketKit } from './common.js';

// Robot: a field, the robot, its remote and its control centre. Left alone it
// keeps to its saved path. The arrow keys or a drag drive it with the same five
// words the real remote sent, and with no word it stops. Its live video is the
// same field drawn from its own camera, with a frame round any mock landmine;
// buried metal is found only by the sensor under it, when it drives over some.
//
// The field and what is in it are an illustration (the hint says so).

const MINES = [[-7.4, -2.2], [6.4, -4.4], [4.6, 5.6]], METAL = [[-5.6, 4.6], [0.6, 3.4], [8.8, 2.2], [-0.8, -4]];
const STONES = [[-10.4, -5.6, 1.2], [-10.2, 1.6, 0.7], [-3.4, 0.3, 1.5], [3.4, -0.9, 1.1], [11.2, -1.2, 0.8], [1.8, 7.4, 0.9]];
const RX = 8.6, RZ = 4.6, X_MAX = 12.2, Z_MAX = 7.7;
const RANGE = 7.5, HALF_VIEW = 0.5, SPEED = 3.6, TURN = 1.9;
const DEMO = [['in', 9], ['forward', 1.3], ['left', 0.75], ['forward', 1], ['right', 0.75], ['forward', 0.8]];

// A rounded rectangle, 0..1 once round.
function onPath(s, out) {
  const x = Math.cos(s * Math.PI * 2), z = Math.sin(s * Math.PI * 2);
  return out.set(Math.sign(x) * Math.sqrt(Math.abs(x)) * RX, 0, Math.sign(z) * Math.sqrt(Math.abs(z)) * RZ);
}

export function buildRobot(ctx) {
  const kit = pocketKit('robot', ctx);
  const { scene, c } = kit;
  const upright = isUpright();
  kit.slab(27.4, 18.4, 2.2);
  kit.sunlight(0, 0, 0, 17);
  const field = upright ? STONES.filter(([x]) => x > -9) : STONES, side = upright ? 7 : 7.4;
  kit.model(field.map(([x, z, r], i) => [new IcosahedronGeometry(r, 0).scale(1.2, 0.85, 1).rotateY(i * 1.3).translate(x, r * 0.3, z), WHITE]));
  kit.model([
    ...[...(upright ? [] : [[-11.4, 6.6, 1.7], [-9.7, 7.4, 1.1]]), [11.6, 6.7, 1.5], [12.1, -7, 1.2]].flatMap(([x, z, k]) => pine(c.deep, k).map(([g, col]) => [at(g, [x, 0, z]), col])),
    ...[[-1, -3], [5.6, 1.6], [4, 7.2], [-11.8, -1], [-6.4, 2.6], [1.4, 3.4]].flatMap(([x, z]) => grass(c.deep).map(([g, col]) => [at(g, [x, 0, z], [0, x, 0], 1.3), col])),
  ]);

  // --- The path it has worn into the grass.
  const lane = [], near = new Vector3(), ahead = new Vector3();
  for (let i = 0; i <= 90; i++) { onPath(i / 90, near); onPath((i + 0.5) / 90, ahead); lane.push([near.x, near.z, Math.atan2(ahead.x - near.x, ahead.z - near.z)]); }
  const rut = (o) => { const pts = []; for (let i = 0; i < 90; i++) for (const [k, w] of [[0, -0.2], [0, 0.2], [1, 0.2], [0, -0.2], [1, 0.2], [1, -0.2]]) { const [x, z, a] = lane[i + k]; pts.push(new Vector3(x + Math.cos(a) * (o + w), 0.012, z - Math.sin(a) * (o + w))); } return pts; };
  scene.add(new Mesh(kit.track(solid([new BufferGeometry().setFromPoints([...rut(-0.9), ...rut(0.9)]), c.hue])), kit.mat(c.white, { twoSided: true })));

  // Hills and trees round the field, for the robot's camera only.
  const far = kit.model(Array.from({ length: 26 }, (_, i) => { const a = (i / 26) * Math.PI * 2, r = 21 + (i % 3) * 4; return i % 2 ? pine(c.deep, 3 + (i % 5) * 0.4).map(([g, col]) => [at(g, [Math.cos(a) * r, -0.5, Math.sin(a) * r]), col]) : [[at(ball(7 + (i % 4), 14, 0, 1), [Math.cos(a) * 32, -4, Math.sin(a) * 32]), c.lift]]; }).flat());
  far.layers.set(2); far.userData.hidden = true;

  // --- The robot.
  const robot = new Group(), rover = new Group(), paint = kit.mat(c.white);
  rover.rotation.y = Math.PI; // the model faces +z, the driving below -z
  robot.add(rover);
  const head = kit.model(roverHead(), ...NECK);
  rover.add(kit.model(roverBody(c.hue)), head);
  const wheels = WHEELS.map(([x, z], i) => { const m = new Mesh(kit.track(solid(...wheelOf(i))), paint); m.position.set(x, WHEEL_R, z); rover.add(m); return m; });
  scene.add(robot);

  // What its camera sees, laid on the field ahead of it, and the sensor's reach.
  const view = new Group();
  const wedge = new Mesh(kit.track(new CircleGeometry(RANGE, 24, Math.PI / 2 - HALF_VIEW, HALF_VIEW * 2).rotateX(-Math.PI / 2)), kit.basic(c.white, 0.4));
  wedge.position.y = 0.03; wedge.layers.set(3); view.add(wedge); robot.add(view);
  const sense = new Mesh(kit.track(new RingGeometry(1.5, 1.68, 40).rotateX(-Math.PI / 2)), kit.basic(HUE.helmet, 0.95));
  sense.position.y = 0.05; sense.visible = false; robot.add(sense);

  // --- Mock landmines on the ground, and metal under it.
  const mineGeo = kit.track(solid(...mine())), flagGeo = kit.track(solid(...flag(HUE.pipeline))), metalFlag = kit.track(solid(...flag(HUE.helmet)));
  const frameGeo = kit.track(new EdgesGeometry(new BoxGeometry(1.8, 1.1, 1.8))), frameMat = kit.track(new LineBasicMaterial({ color: c.ink, toneMapped: false }));
  const scrap = kit.track(solid([at(puck(0.62, 0.2, 0.05, 8), [0, 0.12, 0]), HUE.helmet], [at(cylinder(0.24, 0.24, 0.24, 6), [0, 0.13, 0]), GROUND_2]));
  const spots = [...MINES.map((p) => [...p, 'mine']), ...METAL.map((p) => [...p, 'metal'])].map(([x, z, kind]) => {
    const thing = new Mesh(kind === 'mine' ? mineGeo : scrap, paint), pin = new Mesh(kind === 'mine' ? flagGeo : metalFlag, paint);
    thing.position.set(x, 0, z); thing.visible = kind === 'mine';
    pin.position.set(x + 0.8, 0, z - 0.5); pin.visible = false;
    const frame = kind === 'mine' && new LineSegments(frameGeo, frameMat); // only the video shows it
    if (frame) { frame.position.set(x, 0.45, z); frame.layers.set(2); frame.visible = false; scene.add(frame); }
    scene.add(thing, pin);
    return { x, z, kind, thing, pin, frame, found: false, seen: 0, rise: 0 };
  });

  const rig = makeStageCamera({
    pos: [0, 19.5, 22], look: [0, 1.6, -1.2], fov: 44, yaw: 0.25, pitch: 0.12,
    portrait: { pos: [25.5, 31, 0], look: [-4, 0, 0] },
  });
  rig.camera.layers.enable(3); // the screens are on layer 3, so the robot never films them
  const eye = new PerspectiveCamera(62, 1.6, 0.1, 60), gaze = new Group();
  eye.layers.enable(2);
  eye.position.set(0, NECK[1] + 0.9, -NECK[2] - 0.6);
  gaze.add(eye); robot.add(gaze);
  const named = kit.label('Mock landmine', 0, 1.5, 0, { size: 0.4, button: true });
  named.layers.set(2); named.visible = false;

  // --- The control centre at the edge of the field: live video, a Raspberry Pi
  // and the remote, which shows the word it is sending.
  const video = kit.track(new WebGLRenderTarget(512, 312, { depthBuffer: true, samples: 4 }));
  const foot = (x) => [[at(box(0.35, 1.2, 0.35, 0.06), [x, 0.6, 0]), INK], [at(box(0.9, 0.2, 1.5, 0.07), [x, 0.1, 0]), INK]];
  const desk = new Group();
  const glass = new Mesh(kit.track(new PlaneGeometry(7.8, 4.75)), kit.track(new MeshBasicMaterial({ map: video.texture, toneMapped: false })));
  glass.position.set(0, 3.7, 0.27);
  const pi = kit.model([
    [at(box(2.5, 0.16, 1.7, 0.05), [0, 1.1, 0]), HUE.robot], [at(box(2.9, 1, 2.1, 0.12), [0, 0.5, 0]), INK], [at(box(0.6, 0.12, 0.6, 0.03), [-0.2, 1.22, 0]), INK],
    ...[0, 1, 2].map((i) => [at(box(0.5, 0.36, 0.42, 0.04), [1, 1.34, -0.52 + i * 0.52]), WHITE]), [at(box(1.7, 0.16, 0.18, 0.02), [-0.2, 1.24, -0.68]), GROUND_2],
  ]);
  pi.position.set(side, 0, 0.4);
  let word = 'stop', source = 'Remote';
  const remote = kit.screen(3.7, 480, 340, (g, w, h) => {
    card(g, w, h, 40, HUE.pipeline);
    g.textAlign = 'center'; g.fillStyle = css(INK);
    for (const [x, k] of [[96, 0], [w - 96, 1]]) {
      g.beginPath(); g.arc(x, 130, 62, 0, 7); g.fill();
      const dx = k ? { left: -22, right: 22 }[word] || 0 : 0, dy = k ? 0 : { forward: -22, backward: 22 }[word] || 0;
      g.fillStyle = css(WHITE); g.beginPath(); g.arc(x + dx, 130 + dy, 34, 0, 7); g.fill(); g.fillStyle = css(INK);
    }
    g.font = font(650, 34); g.fillText(source, w / 2, 130);
    g.beginPath(); g.roundRect(40, 222, w - 80, 86, 43); g.fill();
    g.fillStyle = css(WHITE); g.font = font(800, 46); g.fillText(word, w / 2, 267);
  });
  remote.mesh.position.set(-side, 2.5, 0.3);
  desk.add(kit.model([[at(box(8.4, 5.3, 0.5, 0.18), [0, 3.7, 0]), INK], ...foot(-2.6), ...foot(2.6), [at(box(0.3, 1.3, 0.3, 0.05), [-side, 0.6, 0.1]), INK]]), glass, pi, remote.mesh);
  if (upright) { desk.position.set(-11.6, 0, 0); desk.rotation.y = Math.PI / 2; } else desk.position.set(0, 0, -7.4);
  scene.add(desk);
  desk.traverse((m) => m.layers.set(3));
  const sign = (text, x, y) => { const p = new Vector3(x, y, 0).applyEuler(desk.rotation).add(desk.position); kit.label(text, p.x, p.y, p.z, { size: upright ? 0.7 : 0.6 }).layers.set(3); };
  sign('Live video', 0, upright ? 6.9 : 7.1); sign('Raspberry Pi', side, upright ? 2.4 : 2.7);

  // --- Where you drove, as it is saved.
  const DOTS = 220, trailGeo = kit.geo(at(ball(0.13, 8, 0, 1), [0, 0.02, 0])), trailMat = kit.mat(c.ink);
  const trail = Array.from({ length: DOTS }, () => { const m = new Mesh(trailGeo, trailMat); m.visible = false; scene.add(m); return m; });
  let dots = 0;
  const clearTrail = () => { trail.forEach((m) => { m.visible = false; }); dots = 0; };

  // --- Driving. mode: path (the worn one), hand, play (a list of words), back, tape, seek.
  let mode = 'path', s = 0.02, clock = 0, heading = 0, frame = 0, quiet = 0, tilt = 0, sweep = 0, showing = 0, drove = false;
  let queue = [], tape = [], step = 0, goal = null, stuck = 0, beep = 0;
  const home = { x: 0, z: 0, a: 0 }, pos = onPath(s, new Vector3()), was = new Vector3();
  const say = (w, from) => { if (w !== word || from !== source) { word = w; source = from; remote.redraw(); } };
  const go = (cmd, dt) => {
    heading += ({ left: TURN, right: -TURN }[cmd] || 0) * dt;
    const v = ({ forward: SPEED, backward: -SPEED * 0.8 }[cmd] || 0) * dt;
    pos.x -= Math.sin(heading) * v; pos.z -= Math.cos(heading) * v;
  };
  const blocked = () => {
    let hit = false;
    for (const [x, z, r] of field) { const dx = pos.x - x, dz = pos.z - z, d = Math.hypot(dx, dz) || 0.01, keep = r * 1.1 + 1.15; if (d < keep) { pos.x = x + (dx / d) * keep; pos.z = z + (dz / d) * keep; hit = true; } }
    const x = MathUtils.clamp(pos.x, upright ? -8.4 : -X_MAX, upright ? 9 : X_MAX), z = MathUtils.clamp(pos.z, upright ? -6 : -5.2, upright ? 6 : Z_MAX);
    hit ||= x !== pos.x || z !== pos.z; pos.x = x; pos.z = z;
    return hit;
  };
  const record = (cmd, dt) => {
    if (!tape.length) { Object.assign(home, { x: pos.x, z: pos.z, a: heading }); clearTrail(); }
    if (tape.length > 2400) return;
    tape.push([cmd, dt]);
    const last = trail[dots - 1];
    if (dots < DOTS && (!last || last.position.distanceTo(pos) > 0.55)) { trail[dots].position.set(pos.x, 0, pos.z); trail[dots++].visible = true; }
  };
  const play = (list) => { tape = []; queue = list.map((q) => [...q]); mode = 'play'; };
  const seek = (kind) => {
    const left = spots.filter((p) => p.kind === kind && !p.found), all = left.length ? left : spots.filter((p) => p.kind === kind);
    goal = all.reduce((a, b) => (Math.hypot(a.x - pos.x, a.z - pos.z) < Math.hypot(b.x - pos.x, b.z - pos.z) ? a : b));
    mode = 'seek'; stuck = 0;
  };

  const parts = kit.parts({
    drive() { rig.focus(); play(DEMO); },
    camera() { sweep = 8; showing = 8; if (!upright) rig.focus([0, 1.8, -2.6], 0.8); play([['in', 9]]); },
    vision() { seek('mine'); rig.focus(); return false; },
    metal() { seek('metal'); rig.focus(); return false; },
    repeat() {
      rig.focus();
      if (tape.reduce((n, [cmd, len]) => n + (cmd === 'forward' || cmd === 'backward' ? len : 0), 0) < 0.6) { play([...DEMO, ['repeat', 0]]); return; }
      mode = 'back'; step = tape.length - 1;
    },
  });

  return {
    scene, camera: rig.camera, parts,
    onPointerDown(ray) {
      if (ray.intersectObject(robot, true)[0]) { parts.pick('drive'); return; }
      ray.layers.enable(3);
      const hit = ray.intersectObjects([glass, remote.mesh, pi])[0]?.object;
      ray.layers.disable(3);
      if (hit) parts.pick(hit === glass ? 'camera' : hit === pi ? 'vision' : 'drive');
    },
    hud() {
      if (mode === 'hand' && source === 'SD card') return { hint: 'That was the same path again.' };
      if (mode === 'hand') return { hint: word === 'stop' ? 'No signal, so it stopped.' : 'You are driving. Every word is being saved.' };
      if (mode === 'seek') return { hint: goal.kind === 'mine' ? 'Driving until the video shows one.' : 'Driving over the ground with the metal sensor on.' };
      if (sweep > 0) return { hint: 'Watch the live video.' };
      if (mode === 'back') return { hint: 'Going back to where you started.' };
      if (mode === 'tape') return { hint: 'Driving the saved path by itself.' };
      if (parts.all) return { hint: 'That is all of it. Keep driving if you like.' };
      return { hint: `${matchMedia('(pointer: coarse)').matches ? 'Drag to drive it' : 'Drive it with the arrow keys'}, or pick a part below. The field is made up.` };
    },
    update(dt, t, io) {
      clock += dt;
      rig.update(null, dt);
      if (showing > 0 && (showing -= dt) <= 0) rig.focus();
      was.copy(pos);
      const steer = io?.steer || 0, throttle = io?.throttle || 0;
      if (Math.abs(steer) > 0.3 || Math.abs(throttle) > 0.3) {
        if (mode !== 'hand') { if (mode !== 'play' || drove) tape = []; mode = 'hand'; rig.focus(); }
        const cmd = Math.abs(throttle) >= Math.abs(steer) ? (throttle > 0 ? 'forward' : 'backward') : steer < 0 ? 'left' : 'right';
        record(cmd, dt); go(cmd, dt); blocked(); say(cmd, 'Remote'); quiet = 0;
        if (!drove) { drove = true; if (!parts.has('drive')) parts.pick('drive'); mode = 'hand'; queue = []; }
      } else if (mode === 'hand') {
        say('stop', source);
        if ((quiet += dt) > 12) mode = 'path';
      } else if (mode === 'play') {
        const next = queue[0];
        if (!next) { mode = 'hand'; quiet = 4; } else if (next[0] === 'in') { // turn to face the field first
          const off = Math.atan2(pos.x, pos.z) - heading, turn = Math.atan2(Math.sin(off), Math.cos(off)), cmd = turn > 0 ? 'left' : 'right';
          const len = Math.min(dt, Math.abs(turn) / TURN);
          if (len > 0.001) { record(cmd, len); go(cmd, len); say(cmd, 'Remote'); }
          if (Math.abs(turn) < 0.12) { if (queue.length === 1) say('stop', 'Remote'); queue.shift(); }
        } else if (next[0] === 'repeat') { queue = []; mode = 'back'; step = tape.length - 1; } else {
          record(next[0], dt); go(next[0], dt); blocked(); say(next[0], 'Remote');
          if ((next[1] -= dt) <= 0) queue.shift();
        }
      } else if (mode === 'back') { // the tape run backwards, quickly
        for (let i = 0; i < 4 && step >= 0; i++, step--) go(tape[step][0], -tape[step][1]);
        say('going back', 'SD card');
        if (step < 0) { pos.set(home.x, 0, home.z); heading = home.a; step = 0; mode = 'tape'; }
      } else if (mode === 'tape') {
        if (step < tape.length) { const [cmd, len] = tape[step++]; go(cmd, len); blocked(); say(cmd, 'SD card'); } else { say('stop', 'SD card'); mode = 'hand'; quiet = 6; }
      } else if (mode === 'seek') {
        const dx = goal.x - pos.x, dz = goal.z - pos.z, d = Math.hypot(dx, dz), off = Math.atan2(-dx, -dz) - heading, turn = Math.atan2(Math.sin(off), Math.cos(off));
        const stop = goal.kind === 'mine' ? 4.2 : 0.35;
        if (stuck > 0) { stuck -= dt; go(stuck > 0.55 ? 'left' : 'forward', dt); blocked(); say(stuck > 0.55 ? 'left' : 'forward', 'Remote'); }
        else if (Math.abs(turn) > 0.09 && d > stop * 0.8) { const cmd = turn > 0 ? 'left' : 'right'; heading += Math.sign(turn) * Math.min(Math.abs(turn), TURN * dt); say(cmd, 'Remote'); }
        else if (d > stop) { go('forward', dt); say('forward', 'Remote'); if (blocked()) stuck = 1.25; }
        else { say('stop', 'Remote'); if (goal.found) { parts.done(goal.kind === 'mine' ? 'vision' : 'metal'); mode = 'hand'; quiet = goal.kind === 'mine' ? 4 : 7; } }
      } else {
        say('patrol', 'SD card');
        onPath(s, near); onPath((s + 0.012) % 1, ahead);
        const far = Math.hypot(near.x - pos.x, near.z - pos.z);
        if (far > 1.6) { // drive back to the path first
          let best = Infinity;
          for (let i = 0; i < 80; i++) { const d = onPath(i / 80, near).distanceToSquared(pos); if (d < best) { best = d; s = i / 80; } }
          onPath(s, near); ahead.copy(near);
        }
        if (far < 2.4) s = (s + dt * 0.04) % 1;
        const off = Math.atan2(-(ahead.x - pos.x), -(ahead.z - pos.z)) - heading;
        heading += Math.atan2(Math.sin(off), Math.cos(off)) * Math.min(1, dt * 4);
        near.sub(pos); const d = near.length();
        if (d > 0.01) pos.addScaledVector(near, Math.min(1, (SPEED * dt) / d, dt * 2.5));
      }
      robot.position.copy(pos);
      const turned = heading - robot.rotation.y;
      robot.rotation.y = heading;
      const run = -(pos.x - was.x) * Math.sin(heading) - (pos.z - was.z) * Math.cos(heading);
      wheels.forEach((w, i) => { w.rotation.x += (run - turned * (WHEELS[i][0] > 0 ? -1 : 1) * 1.1) / WHEEL_R; });

      // The camera on its mount: a slow look about, or a wide sweep when asked.
      if (sweep > 0) sweep = Math.max(0, sweep - dt);
      const wide = Math.min(1, sweep), look = goal?.kind === 'mine' && mode === 'seek' ? 0 : Math.sin(clock * (wide ? 1.7 : 0.9)) * (0.3 + wide * 0.6);
      tilt += ((wide ? Math.sin(clock * 2.6) * 0.28 : 0.08) - tilt) * Math.min(1, dt * 5);
      const pan = head.rotation.y + (look - head.rotation.y) * Math.min(1, dt * 6);
      head.rotation.set(tilt, pan, 0, 'YXZ');
      gaze.rotation.y = view.rotation.y = pan;
      eye.rotation.x = -0.2 - tilt;

      const fx = -Math.sin(heading + pan), fz = -Math.cos(heading + pan);
      let nearest = null, over = false;
      for (const it of spots) {
        const dx = it.x - pos.x, dz = it.z - pos.z, d = Math.hypot(dx, dz);
        const hit = it.kind === 'mine' ? d < RANGE && d > 1.2 && (dx * fx + dz * fz) / d > Math.cos(HALF_VIEW) : d < 1.5;
        if (it.frame) { it.frame.visible = hit; if (hit && (!nearest || d < nearest.d)) nearest = { it, d }; } else over ||= hit;
        it.seen = hit ? it.seen + dt : 0;
        if (!it.found && it.seen > (it.frame ? 0.6 : 0.05)) {
          it.found = it.pin.visible = it.thing.visible = true;
          if (it.frame ? parts.active === 'vision' : parts.active === 'metal') parts.done(parts.active);
        }
        if (it.found && it.rise < 1) {
          it.rise = Math.min(1, it.rise + dt * 2.6);
          it.pin.scale.setScalar(Math.max(0.01, 1 + 2.7 * (it.rise - 1) ** 3 + 1.7 * (it.rise - 1) ** 2));
          if (!it.frame) { it.thing.position.y = Math.sin(it.rise * Math.PI) * 1.1; it.thing.rotation.y = it.rise * 5; }
        }
      }
      beep = over ? beep + dt * 3 : 0;
      sense.visible = over || parts.active === 'metal';
      sense.scale.setScalar(over ? 1 + (beep % 1) * 0.5 : 1);
      kit.finish(rig.camera);

      if ((frame++ & 1) === 0) {
        named.visible = !!nearest;
        robot.updateMatrixWorld(true);
        if (nearest) { named.position.set(nearest.it.x, 1.75, nearest.it.z); eye.getWorldQuaternion(named.quaternion); named.updateMatrixWorld(); }
        ctx.renderer.setRenderTarget(video);
        ctx.renderer.render(scene, eye);
        ctx.renderer.setRenderTarget(null);
      }
    },
    dispose: kit.dispose,
  };
}
