// The robot's rules, after its Arduino code: five commands, it stops when no
// signal has come for 100 ms, it records the path it was driven, and it can
// drive that path again. An inductive sensor under it notices buried metal.
export const SIZE = 1.55; // of the robot, against its drawing
export const FIELD = { w: 1.5, d: 0.95 };
export const METAL = [[0.9, 0.45], [-0.95, 0.5], [0.55, -0.6], [-0.45, -0.55]];

export const createRobot = () => {
  const r = { x: 0, z: 0, a: 0.5, wheel: [0, 0], pan: 0, cmd: 'stop', path: [], found: METAL.map(() => false), near: -1, replay: false, moving: false };
  let heard = -1, now = 0, at = 0, tape = [];
  const start = { x: 0, z: 0, a: 0.5 };
  const move = (cmd, dt) => {
    const v = { forward: 0.55, backward: -0.4 }[cmd] || 0, t = { left: 1.9, right: -1.9 }[cmd] || 0;
    r.a += t * dt;
    const x = r.x + Math.cos(r.a) * v * dt, z = r.z - Math.sin(r.a) * v * dt;
    const free = Math.abs(x) < FIELD.w - 0.3 && Math.abs(z) < FIELD.d - 0.27;
    if (free) { r.x = x; r.z = z; }
    r.wheel[0] += ((free ? v : 0) - t * 0.18) * dt * 5; r.wheel[1] += ((free ? v : 0) + t * 0.18) * dt * 5;
    r.moving = cmd !== 'stop';
    const last = r.path[r.path.length - 1];
    if (!r.replay && (!last || Math.hypot(r.x - last[0], r.z - last[1]) > 0.035)) { r.path.push([r.x, r.z]); if (r.path.length > 260) r.path.shift(); }
    r.near = METAL.findIndex(([mx, mz]) => Math.hypot(mx - r.x, mz - r.z) < 0.27);
    if (r.near >= 0) r.found[r.near] = true;
  };
  r.send = (cmd) => { if (cmd !== 'stop' && r.replay) r.replay = false; r.cmd = cmd; heard = now; };
  r.patrol = () => { if (!tape.length) return false; Object.assign(r, start); at = 0; r.replay = true; return true; };
  r.recorded = () => tape.length > 0;
  r.reset = () => { Object.assign(r, start, { path: [], cmd: 'stop', replay: false, near: -1 }); r.found.fill(false); tape = []; };
  r.step = (dt) => {
    now += dt; r.pan = Math.sin(now * 0.9) * 0.55;
    if (r.replay) { const [cmd, len] = tape[at]; move(cmd, len); if (++at >= tape.length) { Object.assign(r, start); at = 0; } return; } // patrols until told otherwise
    const cmd = now - heard > 0.1 ? 'stop' : r.cmd;
    move(cmd, dt);
    if (cmd !== 'stop') { tape.push([cmd, dt]); if (tape.length > 3600) tape.shift(); }
  };
  return r;
};
