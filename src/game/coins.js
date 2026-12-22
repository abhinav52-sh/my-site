import { CylinderGeometry, InstancedMesh, Object3D } from 'three';
import { terrainHeight, SPOKE_SEGMENTS, RING_SEGMENTS } from './terrain.js';
import { CHAPTERS } from './content.js';
import { makeRng } from './noise.js';
import { INK, SUNNY } from './palette.js';
import { solid, solidMaterial } from './look/solid.js';

// 40 coins to pick up: strings of them beside each road (worth a swerve), a
// few near the ramps and the skittles, the rest scattered around the outer
// roads. The layout is fixed, because which ones a visitor has already found
// is remembered in localStorage by position in this list.

const HOVER_H = 0.85;
const BOB_AMT = 0.12;
const PICK_R = 2;
const TOTAL_TARGET = 40;
const TOTEM_SKIP_R = 12;
const STORE_KEY = 'courier_shards';

function loadStore(total) {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { collected: [] };
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.collected) && parsed.total === total) return parsed;
  } catch { /* private-mode / corrupt JSON — start fresh, don't crash */ }
  return { collected: [] };
}
function saveStore(collected, total) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify({ collected, total })); } catch { /* private mode */ }
}

export function buildCoins(scene, { pois, env }) {
  const rng = makeRng(0x5AAADE);
  const specs = []; // {x, z}; the id is the place in the finished list

  const addAlongSegment = (a, b, count) => {
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    const nx = -dz / len, nz = dx / len;
    for (let i = 0; i < count; i++) {
      const t = 0.18 + (i / Math.max(1, count - 1)) * 0.64; // stay off both ends (stop/hub)
      const side = i % 2 === 0 ? 1 : -1;
      const cx = a[0] + dx * t, cz = a[1] + dz * t;
      specs.push({ x: cx + nx * 2.5 * side, z: cz + nz * 2.5 * side });
    }
  };
  for (const [a, b] of SPOKE_SEGMENTS) addAlongSegment(a, b, 3 + Math.floor(rng() * 3)); // strings of 3-5

  // Stunt pad: near the two facing launch ramps (pois.ramps[0]/[1] — see
  // world.js's rampSpots, the first two are the head-on launch ramps).
  for (const r of (pois.ramps || []).slice(0, 2)) {
    specs.push({ x: r.x + (rng() - 0.5) * 3, z: r.z - 3 });
    specs.push({ x: r.x + (rng() - 0.5) * 3, z: r.z + 3 });
  }

  // Behind the bowling pins — continue past the lane apex, away from the pad.
  {
    const dx = pois.bowlingLane.x - pois.stuntPad.x, dz = pois.bowlingLane.z - pois.stuntPad.z;
    const len = Math.hypot(dx, dz) || 1;
    const dirx = dx / len, dirz = dz / len;
    specs.push({ x: pois.bowlingLane.x + dirx * 3, z: pois.bowlingLane.z + dirz * 3 });
    specs.push({ x: pois.bowlingLane.x + dirx * 5, z: pois.bowlingLane.z + dirz * 5 });
  }

  // A ring of three out in the west.
  for (let i = 0; i < 3; i++) {
    const ang = (i / 3) * Math.PI * 2;
    specs.push({ x: pois.bouncyBall.x + Math.cos(ang) * 1.8, z: pois.bouncyBall.z + Math.sin(ang) * 1.8 });
  }

  // Fill the rest scattered near (not on) the ring road.
  let remaining = TOTAL_TARGET - specs.length;
  let guard = remaining * 20;
  while (remaining > 0 && guard-- > 0) {
    const [a, b] = RING_SEGMENTS[(rng() * RING_SEGMENTS.length) | 0];
    const t = 0.1 + rng() * 0.8;
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    const nx = -dz / len, nz = dx / len;
    const cx = a[0] + dx * t, cz = a[1] + dz * t;
    const off = (5 + rng() * 6) * (rng() < 0.5 ? 1 : -1);
    const x = cx + nx * off, z = cz + nz * off;
    if (CHAPTERS.some((ch) => Math.hypot(x - ch.pos[0], z - ch.pos[1]) < TOTEM_SKIP_R)) continue;
    specs.push({ x, z });
    remaining--;
  }

  specs.forEach((s, i) => { s.id = i; });
  const TOTAL = specs.length;

  const geo = solid(
    [new CylinderGeometry(0.46, 0.46, 0.12, 14).rotateX(Math.PI / 2), SUNNY],
    [new CylinderGeometry(0.26, 0.26, 0.15, 10).rotateX(Math.PI / 2), INK],
  );
  const mat = solidMaterial(env);

  const store = loadStore(TOTAL);
  const collectedSet = new Set(store.collected.filter((id) => id >= 0 && id < TOTAL));

  // One InstancedMesh: each coin keeps a plain Object3D for its transform, and
  // a coin that has been taken is scaled to nothing.
  const inst = new InstancedMesh(geo, mat, TOTAL);
  inst.frustumCulled = false;
  const items = specs.map((s) => {
    const mesh = new Object3D();
    const y = terrainHeight(s.x, s.z) + HOVER_H;
    mesh.position.set(s.x, y, s.z);
    mesh.rotation.y = s.id * 0.7;
    return { id: s.id, x: s.x, z: s.z, y, mesh, taken: collectedSet.has(s.id), phase: s.id * 0.7 };
  });
  const write = () => {
    items.forEach((it, i) => {
      it.mesh.scale.setScalar(it.taken ? 0 : 1);
      it.mesh.updateMatrix();
      inst.setMatrixAt(i, it.mesh.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
  };
  write();
  scene.add(inst);

  let t = 0;
  const persist = () => saveStore([...collectedSet], TOTAL);

  return {
    total: TOTAL,
    getState() { return { collected: collectedSet.size, total: TOTAL }; },
    // Advances spin/bob, checks pickup range, returns newly-collected
    // {id,x,y,z} entries this frame (usually []) so the caller can burst
    // particles / update the HUD without this module owning either.
    update(dt, carPos, reducedMotion) {
      t += dt;
      const picked = [];
      for (const it of items) {
        if (it.taken) continue;
        if (!reducedMotion) {
          it.mesh.rotation.y += dt * 1.6;
          it.mesh.position.y = it.y + Math.sin(t * 2.2 + it.phase) * BOB_AMT;
        }
        if (Math.hypot(it.x - carPos.x, it.z - carPos.z) < PICK_R) {
          it.taken = true;
          collectedSet.add(it.id);
          picked.push({ id: it.id, x: it.x, y: it.mesh.position.y, z: it.z });
        }
      }
      if (!reducedMotion || picked.length) write();
      if (picked.length) persist();
      return picked;
    },
    reset() {
      collectedSet.clear();
      for (const it of items) it.taken = false;
      write();
      persist();
    },
    positions() { return items.map((it) => ({ x: it.x, z: it.z, taken: it.taken })); },
    dispose() {
      scene.remove(inst);
      inst.dispose();
      geo.dispose();
      mat.dispose();
    },
  };
}
