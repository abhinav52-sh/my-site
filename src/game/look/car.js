import { Group, Mesh, Object3D } from 'three';
import { GROUND_2, HUE, INK, SUNNY, TEXT, WHITE } from '../palette.js';
import { at, box, extrude, puck } from './forms.js';
import { solid, solidMaterial } from './solid.js';

// The car: a small white van with dark windows and a yellow parcel on the
// roof. Only what you see; vehicle.js owns how it drives. It faces -Z.
export function buildCarVisual(env, { chassis: { w, h, l }, wheel, wheelCount }) {
  const group = new Group();
  const mat = solidMaterial(env);
  const front = -l / 2, back = l / 2, put = (bw, bh, bl, r, x, y, z) => at(box(bw, bh, bl, r), [x, y, z]);
  // The side of the van, drawn as (backward, up), and its windows.
  const side = [[front, -0.3], [front - 0.04, 0.02], [front + 0.12, 0.3], [front + 0.86, 0.42], [front + 1.32, 1.02], [front + 1.62, 1.12], [back - 0.3, 1.12], [back - 0.08, 0.98], [back, 0.36], [back, -0.3]];
  const glass = [[front + 1.02, 0.42], [front + 1.42, 0.94], [back - 0.28, 0.94], [back - 0.16, 0.42]];
  const turn = [0, -Math.PI / 2, 0]; // (x, y) becomes (z, y)
  const body = solid(
    [at(extrude(side, w, 0.09), [0, 0, 0], turn), WHITE],
    [at(extrude(glass, w + 0.02), [0, 0, 0], turn), INK],
    [at(extrude([[front + 0.93, 0.47], [front + 1.34, 1], [front + 1.3, 1.03], [front + 0.86, 0.47]], w * 0.84), [0, 0, 0], turn), INK],
    [put(w * 0.8, 0.42, 0.06, 0.03, 0, 0.68, back - 0.03), INK],
    // pillars, so the windows read as windows
    ...[1.92, 2.86].filter((z) => front + z < back - 0.3).map((z) => [put(w + 0.05, 0.6, 0.13, 0.02, 0, 0.68, front + z), WHITE]),
    // sill, bumpers and arches
    [put(w + 0.08, 0.2, l + 0.02, 0.06, 0, -0.3, 0), INK], [put(w + 0.14, 0.2, 0.26, 0.07, 0, -0.18, front - 0.03), GROUND_2], [put(w + 0.14, 0.2, 0.26, 0.07, 0, -0.18, back + 0.03), GROUND_2],
    // roof rack, the parcel and its string
    ...[-1, 1].map((k) => [put(0.07, 0.09, 1.7, 0.03, k * w * 0.34, 1.19, 0.38), INK]),
    [put(1.02, 0.6, 0.98, 0.07, 0, 1.53, 0.4), SUNNY], [put(1.05, 0.63, 0.13, 0.02, 0, 1.53, 0.4), INK], [put(0.13, 0.63, 1.01, 0.02, 0, 1.53, 0.4), INK],
    // lights, a number plate, mirrors
    ...[-1, 1].flatMap((k) => [
      [at(puck(0.17, 0.1, 0.03, 18), [k * w * 0.33, 0.06, front - 0.03], [Math.PI / 2, 0, 0]), SUNNY],
      [put(0.2, 0.34, 0.08, 0.03, k * w * 0.4, 0.14, back + 0.01), HUE.pipeline],
      [put(0.2, 0.2, 0.1, 0.03, k * (w / 2 + 0.12), 0.52, front + 1.12), INK],
    ]),
    [put(0.56, 0.18, 0.05, 0.02, 0, 0.04, back + 0.02), TEXT],
  );
  group.add(new Mesh(body, mat));

  const across = [0, 0, Math.PI / 2], tyre = wheel.radius, wide = wheel.width;
  const wheelGeo = solid(
    [at(puck(tyre, wide, tyre * 0.16, 26), [0, 0, 0], across), GROUND_2],
    [at(puck(tyre * 0.62, wide + 0.03, 0.03, 20), [0, 0, 0], across), TEXT],
    [at(puck(tyre * 0.22, wide + 0.07, 0.03, 12), [0, 0, 0], across), HUE.pipeline],
    ...[0, 1, 2, 3, 4].map((i) => [at(puck(tyre * 0.09, wide + 0.05, 0.01, 8), [0, Math.cos(i * 1.2566) * tyre * 0.42, Math.sin(i * 1.2566) * tyre * 0.42], across), INK]),
  );
  const wheelMeshes = Array.from({ length: wheelCount }, () => { const m = new Mesh(wheelGeo, mat); group.add(m); return m; });

  const exhaustTip = new Object3D();
  exhaustTip.position.set(w * 0.28, -h * 0.28, l / 2 + 0.06);
  group.add(exhaustTip);
  return { group, wheelMeshes, exhaustTip, disposables: [body, wheelGeo, mat] };
}
