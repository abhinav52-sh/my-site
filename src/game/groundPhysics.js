import { Body, Heightfield, Plane } from 'cannon-es';
import { terrainHeight } from './terrain.js';

// --- Ground physics: a CANNON.Heightfield sampled from the same
// terrainHeight() the visual mesh uses, so hills are actually felt while
// driving — not just decoration you clip through. Grid: 4m spacing over
// ±255 (comfortably past BOUNDARY_R's soft clamp), matching the plan's G1b
// milestone. A Heightfield's local frame stores height along local Z with
// the grid in local X/Y; rotating the body -90° about X (the same rotation
// the old flat CANNON.Plane used) maps local X->world X, local Z(height)->
// world Y, local Y->world -Z, which is why worldZ(j) counts DOWN below.
// look/ground.js draws the land from the same samples (`hf`), so what you
// see is exactly what you drive on.
export function buildGroundPhysics(world, groundMaterial) {
  const HF_HALF = 255;
  const HF_STEP = 4;
  const HF_N = Math.round((HF_HALF * 2) / HF_STEP) + 1;
  const hfMatrix = [];
  for (let i = 0; i < HF_N; i++) {
    const wx = -HF_HALF + i * HF_STEP;
    const row = [];
    for (let j = 0; j < HF_N; j++) {
      const wz = HF_HALF - j * HF_STEP;
      row.push(terrainHeight(wx, wz));
    }
    hfMatrix.push(row);
  }
  const hfShape = new Heightfield(hfMatrix, { elementSize: HF_STEP });
  const groundBody = new Body({ mass: 0, material: groundMaterial });
  groundBody.addShape(hfShape);
  groundBody.position.set(-HF_HALF, 0, HF_HALF);
  groundBody.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
  world.addBody(groundBody);

  // Safety net far below the heightfield — protects against ever falling
  // through a sampling edge case rather than an infinite fall.
  const safetyNetBody = new Body({ mass: 0, material: groundMaterial });
  safetyNetBody.addShape(new Plane());
  safetyNetBody.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
  safetyNetBody.position.set(0, -30, 0);
  world.addBody(safetyNetBody);

  return { groundBody, safetyNetBody, hf: { matrix: hfMatrix, half: HF_HALF, step: HF_STEP, n: HF_N } };
}
