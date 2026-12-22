import { ROAD_SEGMENTS, HUB_POS } from './terrain.js';

// Drives the car to a journey stop along the roads, for the map's
// "pick a place". It plans a route over the road graph (hub spokes plus
// the ring), follows it with a pure-pursuit steer, slows for bends and for the
// stop, and returns ordinary { throttle, steer, brake, boost } controls, so
// the vehicle and its handling are untouched. It never has to succeed on the
// first try: if the car stops making progress it backs out, and if that fails
// a few times it asks the engine to set the car back on the route.

const STOP_SHORT = 6.5;     // park this far from the stop (its ring is 11 m)
const BYPASS_R = 9;         // swing this wide around a stop that is only on the way
const CRUISE = 17;          // m/s
const STUCK_SPEED = 0.9;
const STUCK_AFTER = 1.5;    // s below STUCK_SPEED before backing out
const REVERSE_FOR = 1.3;    // s
const MAX_RETRIES = 3;

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export function createAutopilot(chapters) {
  // Graph: node 0 is the hub, then one node per chapter.
  const nodes = [{ id: 'hub', pos: HUB_POS }, ...chapters.map((c) => ({ id: c.id, pos: c.pos }))];
  const indexOfPos = (p) => nodes.findIndex((n) => n.pos[0] === p[0] && n.pos[1] === p[1]);
  const edges = ROAD_SEGMENTS.map(([a, b]) => [indexOfPos(a), indexOfPos(b)]).filter(([a, b]) => a >= 0 && b >= 0);
  // The intro stop stands on the hub plaza (flat ground, no road of its own).
  const intro = nodes.findIndex((n) => n.id === 'intro');
  if (intro > 0) edges.push([0, intro]);

  let route = null;      // [[x, z], ...] ending at the stop point
  let seg = 0;           // current segment index into route
  let targetId = null;
  let stuckT = 0, reverseT = 0, reverseSteer = 0, retries = 0, age = 0;
  let wantsLift = null;  // { x, z, heading } once: the engine places the car there

  function plan(targetNode, car) {
    // Join the network at the nearest point on any edge.
    let best = null;
    for (const [a, b] of edges) {
      const A = nodes[a].pos, B = nodes[b].pos;
      const dx = B[0] - A[0], dz = B[1] - A[1];
      const len2 = dx * dx + dz * dz;
      const t = Math.max(0, Math.min(1, ((car[0] - A[0]) * dx + (car[1] - A[1]) * dz) / len2));
      const P = [A[0] + dx * t, A[1] + dz * t];
      const d = dist(car, P);
      if (!best || d < best.d) best = { d, P, a, b };
    }
    // Shortest path from the join point. Passing a stop that is not the
    // target costs extra (it means a detour around its plinth).
    const N = nodes.length;
    const cost = new Array(N).fill(Infinity), prev = new Array(N).fill(-1), done = new Array(N).fill(false);
    cost[best.a] = dist(best.P, nodes[best.a].pos);
    cost[best.b] = dist(best.P, nodes[best.b].pos);
    for (let it = 0; it < N; it++) {
      let u = -1;
      for (let i = 0; i < N; i++) if (!done[i] && (u < 0 || cost[i] < cost[u])) u = i;
      if (u < 0 || cost[u] === Infinity) break;
      done[u] = true;
      if (u === targetNode) break;
      const through = u === 0 ? 0 : 40;
      for (const [a, b] of edges) {
        const v = a === u ? b : b === u ? a : -1;
        if (v < 0 || done[v]) continue;
        const c = cost[u] + through + dist(nodes[u].pos, nodes[v].pos);
        if (c < cost[v]) { cost[v] = c; prev[v] = u; }
      }
    }
    const chain = [];
    for (let u = targetNode; u >= 0; u = prev[u]) chain.unshift(u);

    // Waypoints: car -> join point -> nodes -> stop point.
    const pts = [car.slice(), best.P];
    for (let i = 0; i < chain.length - 1; i++) {
      const node = nodes[chain[i]];
      const before = pts[pts.length - 1];
      const after = nodes[chain[i + 1]].pos;
      if (chain[i] === 0) { pts.push(node.pos); continue; }
      // A stop on the way: enter BYPASS_R out, go round the side, leave BYPASS_R out.
      const inD = dist(before, node.pos) || 1, outD = dist(after, node.pos) || 1;
      const ia = [(before[0] - node.pos[0]) / inD, (before[1] - node.pos[1]) / inD];
      const oa = [(after[0] - node.pos[0]) / outD, (after[1] - node.pos[1]) / outD];
      let mx = ia[0] + oa[0], mz = ia[1] + oa[1];
      const ml = Math.hypot(mx, mz);
      if (ml < 0.2) { mx = -ia[1]; mz = ia[0]; } else { mx /= ml; mz /= ml; }
      if (inD > BYPASS_R) pts.push([node.pos[0] + ia[0] * BYPASS_R, node.pos[1] + ia[1] * BYPASS_R]);
      pts.push([node.pos[0] + mx * BYPASS_R, node.pos[1] + mz * BYPASS_R]);
      pts.push([node.pos[0] + oa[0] * BYPASS_R, node.pos[1] + oa[1] * BYPASS_R]);
    }
    const goal = nodes[targetNode].pos;
    const last = pts[pts.length - 1];
    const gd = dist(last, goal);
    if (gd > STOP_SHORT) pts.push([goal[0] + ((last[0] - goal[0]) / gd) * STOP_SHORT, goal[1] + ((last[1] - goal[1]) / gd) * STOP_SHORT]);
    // Drop waypoints that sit on top of each other.
    return pts.filter((p, i) => i === 0 || dist(p, pts[i - 1]) > 0.5);
  }

  function remaining(car) {
    let d = dist(car, route[Math.min(seg + 1, route.length - 1)]);
    for (let i = seg + 1; i < route.length - 1; i++) d += dist(route[i], route[i + 1]);
    return d;
  }

  return {
    get active() { return route !== null; },
    get targetId() { return targetId; },
    get route() { return route; },

    // Returns false if there is nothing to do (unknown stop, or already there).
    start(id, carX, carZ) {
      const node = nodes.findIndex((n) => n.id === id && n.id !== 'hub');
      if (node < 0) return false;
      if (dist([carX, carZ], nodes[node].pos) < STOP_SHORT + 2) return false;
      route = plan(node, [carX, carZ]);
      if (route.length < 2) { route = null; return false; }
      seg = 0; targetId = id; stuckT = 0; reverseT = 0; retries = 0; age = 0; wantsLift = null;
      return true;
    },
    cancel() { route = null; targetId = null; wantsLift = null; },

    // One-shot: where the engine should set the car down (after repeated
    // failures or a roll-over). Null almost always.
    takeLift() { const l = wantsLift; wantsLift = null; return l; },

    // car: { x, z, fx, fz (unit forward), speed, upY }. Returns controls, or
    // null when it has arrived (and has cancelled itself).
    update(dt, car) {
      if (!route) return null;
      age += dt;
      const pos = [car.x, car.z];

      // Advance along the route: move to the next segment once past this one's end.
      while (seg < route.length - 2) {
        const A = route[seg], B = route[seg + 1];
        const dx = B[0] - A[0], dz = B[1] - A[1];
        const t = ((pos[0] - A[0]) * dx + (pos[1] - A[1]) * dz) / (dx * dx + dz * dz);
        if (t > 1 || dist(pos, B) < 4) seg++; else break;
      }
      const end = route[route.length - 1];
      const left = remaining(pos);
      if (seg >= route.length - 2 && dist(pos, end) < 2.6) {
        if (car.speed < 1.2) { this.cancel(); return null; }
        return { throttle: 0, steer: 0, brake: true, boost: false };
      }

      // Rolled over, or stuck too many times: ask for a lift back to the route.
      if ((car.upY < 0.25 && age > 1) || retries >= MAX_RETRIES) {
        const A = route[seg], B = route[seg + 1];
        const dx = B[0] - A[0], dz = B[1] - A[1];
        const len = Math.hypot(dx, dz) || 1;
        const t = Math.max(0, Math.min(1, ((pos[0] - A[0]) * dx + (pos[1] - A[1]) * dz) / (len * len)));
        wantsLift = { x: A[0] + dx * t, z: A[1] + dz * t, fx: dx / len, fz: dz / len };
        retries = 0; stuckT = 0; reverseT = 0; age = 0;
        return { throttle: 0, steer: 0, brake: true, boost: false };
      }

      // Backing out of something.
      if (reverseT > 0) {
        reverseT -= dt;
        return { throttle: -1, steer: reverseSteer, brake: false, boost: false };
      }

      // Pure pursuit: aim at a point a speed-dependent distance along the route.
      let look = 6 + car.speed * 0.55;
      let i = seg;
      let from = pos;
      let aim = route[seg + 1];
      {
        // start from the projection of the car onto the current segment
        const A = route[seg], B = route[seg + 1];
        const dx = B[0] - A[0], dz = B[1] - A[1];
        const t = Math.max(0, Math.min(1, ((pos[0] - A[0]) * dx + (pos[1] - A[1]) * dz) / (dx * dx + dz * dz)));
        from = [A[0] + dx * t, A[1] + dz * t];
      }
      while (i < route.length - 1) {
        const B = route[i + 1];
        const d = dist(from, B);
        if (d >= look) { aim = [from[0] + ((B[0] - from[0]) / d) * look, from[1] + ((B[1] - from[1]) / d) * look]; break; }
        look -= d; from = B; aim = B; i++;
      }
      let ax = aim[0] - pos[0], az = aim[1] - pos[1];
      const al = Math.hypot(ax, az) || 1;
      ax /= al; az /= al;
      const cross = car.fx * az - car.fz * ax;   // > 0: the aim point is to the right
      const dot = car.fx * ax + car.fz * az;
      const err = Math.atan2(cross, dot);
      let steer = Math.max(-1, Math.min(1, err * 1.9));

      // Keep clear of any stop plinth that is close and ahead.
      for (const n of nodes) {
        if (n.id === 'hub') continue;
        const tx = n.pos[0] - pos[0], tz = n.pos[1] - pos[1];
        const ahead = tx * car.fx + tz * car.fz;
        if (ahead < 0 || ahead > 9) continue;
        const lateral = car.fx * tz - car.fz * tx; // > 0: plinth is to the right
        if (Math.abs(lateral) < 3.4) {
          const side = Math.abs(lateral) < 0.2 ? (cross >= 0 ? 1 : -1) : -Math.sign(lateral);
          steer = Math.max(-1, Math.min(1, steer + side * (1 - Math.abs(lateral) / 3.4) * 1.6));
        }
      }

      // Speed: cruise, slower the more it has to turn, and never faster than
      // it can shed before the stop.
      let want = CRUISE * (1 - Math.min(0.72, Math.abs(err) * 0.95));
      want = Math.min(want, Math.sqrt(2 * 5 * Math.max(0, left - 1.5)) + 1.5);
      let throttle = 0;
      if (car.speed < want - 0.5) throttle = 1;
      else if (car.speed > want + 2.5) throttle = -0.7;

      // Not moving although it is trying to: back out, steering the other way.
      if (age > 1.2 && car.speed < STUCK_SPEED && throttle > 0) {
        stuckT += dt;
        if (stuckT > STUCK_AFTER) {
          stuckT = 0; retries++;
          reverseT = REVERSE_FOR;
          reverseSteer = steer >= 0 ? -0.8 : 0.8;
        }
      } else {
        stuckT = Math.max(0, stuckT - dt * 0.5);
      }
      return { throttle, steer, brake: false, boost: false };
    },
  };
}
