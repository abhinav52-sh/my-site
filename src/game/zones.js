import { fbm3 } from './noise.js';
import { CHAPTERS } from './content.js';

// Five zones shape the ground's height (see terrainHeightRaw in terrain.js):
// sharper hills around the thesis, terraces around the helmet, nearly flat by
// the lake. What each place looks like is a separate matter, look/ground.js.
const centreOf = (id) => CHAPTERS.find((c) => c.id === id).pos;
export const ZONES = [
  { id: 'hub', center: [0, -4] },
  ...['apt', 'helmet', 'capstone', 'contact'].map((id) => ({ id, center: centreOf(id) })),
];

// Moves the sample point about a little (two noise lookups), so borders
// wander instead of running straight.
export function warpPoint(x, z) {
  const n1 = fbm3(x * 0.01, z * 0.01, 7.7, { seed: 99, octaves: 2 });
  const n2 = fbm3(x * 0.01, z * 0.01, 3.3, { seed: 151, octaves: 2 });
  return [x + (n1 - 0.5) * 42, z + (n2 - 0.5) * 42];
}

// The zone (x, z) belongs to: the one whose centre is nearest.
export function sampleZone(x, z) {
  const [wx, wz] = warpPoint(x, z);
  let zone = ZONES[0], best = Infinity;
  for (const zn of ZONES) {
    const d = (wx - zn.center[0]) ** 2 + (wz - zn.center[1]) ** 2;
    if (d < best) { best = d; zone = zn; }
  }
  return { zone };
}
