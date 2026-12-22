import { fbm3 } from './noise.js';
import { sampleZone } from './zones.js';
import { CHAPTERS } from './content.js';

// Single source of ground-height truth (see docs/GAME_EXPANSION_PLAN.md). Every
// consumer that needs "how tall is the terrain here" — ground mesh, decor
// placement, ramps — calls terrainHeight() so visuals never drift apart.
//
// Physics uses a CANNON.Heightfield sampled from this same function (built in
// groundPhysics.js), so hills are actually felt while driving, not just decoration.
export const WORLD = { GROUND_SIZE: 520, BOUNDARY_R: 230 };

const GROUND_HALF = WORLD.GROUND_SIZE * 0.5;
export const HUB_POS = [0, -4];

// Map layout (World Revamp plan §1.1): Highlands (apt) and Quarry (helmet) up
// top, Market (capstone) and Coast (contact) down below, a ring road linking
// the four outer zones in a loop plus the usual hub spokes. This order is
// the ring's visiting order, used for both the ring-road segments and the
// regions of the map.
export const RING_ORDER = ['apt', 'helmet', 'contact', 'capstone'];

function chapterPos(id) {
  const ch = CHAPTERS.find((c) => c.id === id);
  return ch ? ch.pos : null;
}

// Every road segment in the world, in one place — hub spokes plus the outer
// ring. Previously flatMask only knew about spokes (hand-rolled inline) while
// world.js's road meshes and decor clearance each rebuilt their own segment
// lists; all three now read this one array, so they can't silently drift
// apart the way flatMask and the ring road would have otherwise.
export const SPOKE_SEGMENTS = CHAPTERS.filter((c) => c.id !== 'intro').map((c) => [HUB_POS, c.pos]);
export const RING_SEGMENTS = RING_ORDER.map((id, i) => [chapterPos(id), chapterPos(RING_ORDER[(i + 1) % RING_ORDER.length])]);
export const ROAD_SEGMENTS = [...SPOKE_SEGMENTS, ...RING_SEGMENTS];

// Flat pads: perfectly level circular areas (with a smooth skirt blending
// into the surrounding relief) for structures that need real flush ground —
// currently just the stunt park, whose ramps used to sit on sloped terrain
// with a floating/clipping edge once the heightfield landed.
export const FLAT_PADS = [
  { x: 35, z: -23, r: 26, label: 'stunt-park' },
];

function distToSeg(px, pz, x0, z0, x1, z1) {
  const dx = x1 - x0, dz = z1 - z0;
  const len2 = dx * dx + dz * dz || 1;
  let t = ((px - x0) * dx + (pz - z0) * dz) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x0 + dx * t), pz - (z0 + dz * t));
}

// 0 fully inside radius `r`, ramping linearly to 1 over the next `r * 0.6`.
function smoothMask(d, r) {
  const t = (d - r) / (r * 0.6);
  return Math.max(0, Math.min(1, t));
}

const HUB_FLAT_R = 30;
const TOTEM_FLAT_R = 16;
const ROAD_FLAT_HALF = 8;

// 0 = terrain forced flat (roads, hub, stop bases, flat pads), 1 = full
// relief. Ground height is multiplied by this, so the roads you actually
// drive on are always dead level regardless of what the surrounding hills
// are doing.
export function flatMask(x, z) {
  let m = smoothMask(Math.hypot(x - HUB_POS[0], z - HUB_POS[1]), HUB_FLAT_R);
  for (const ch of CHAPTERS) {
    if (ch.id === 'intro') continue;
    m = Math.min(m, smoothMask(Math.hypot(x - ch.pos[0], z - ch.pos[1]), TOTEM_FLAT_R));
  }
  for (const [a, b] of ROAD_SEGMENTS) {
    m = Math.min(m, smoothMask(distToSeg(x, z, a[0], a[1], b[0], b[1]), ROAD_FLAT_HALF));
  }
  for (const pad of FLAT_PADS) {
    m = Math.min(m, smoothMask(Math.hypot(x - pad.x, z - pad.z), pad.r));
  }
  return m;
}

// Raw relief (meters) before flatMask is applied — biome-shaped: sharper
// highlands, terraced quarry (quantized steps read as an open-pit mine),
// near-flat coast, gentle everywhere else, plus a dune wall climbing toward
// the boundary hills so the play area reads as a bowl.
export function terrainHeightRaw(x, z) {
  const { zone } = sampleZone(x, z);
  const base = fbm3(x * 0.008, z * 0.008, 11.3, { seed: 4242, octaves: 4 }); // 0..1
  let h;
  // Amplitudes softened from an earlier pass (highlands was 9, quarry base 6,
  // rim bump 12) — cannon-es's Heightfield + RaycastVehicle combination is a
  // documented rough ride on steep grids (see GAME_EXPANSION_PLAN.md's G1b
  // notes), and the original amplitudes produced local slopes steep enough
  // to momentarily stall the car off-road. Gentler relief everywhere still
  // reads as real hills while staying comfortably drivable.
  if (zone.id === 'apt') {
    h = Math.pow(base, 1.3) * 6;
  } else if (zone.id === 'helmet') {
    const raw = base * 4.5;
    h = Math.round(raw / 1.5) * 1.5 * 0.85; // terraces
  } else if (zone.id === 'contact') {
    h = base * 1.8;
  } else if (zone.id === 'capstone') {
    h = base * 3;
  } else {
    h = base * 3.2; // hub + default
  }
  const r = Math.hypot(x, z);
  const rim = Math.max(0, Math.min(1, (r - GROUND_HALF * 0.68) / (GROUND_HALF * 0.32)));
  h += rim * rim * 8;
  return h;
}

// Final drivable-safe height at (x, z): relief clamped flat near roads/hub/stops.
export function terrainHeight(x, z) {
  return terrainHeightRaw(x, z) * flatMask(x, z);
}
