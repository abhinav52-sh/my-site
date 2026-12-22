import { BoxGeometry, CylinderGeometry, Group, Mesh, MeshBasicMaterial, PlaneGeometry, Vector3 } from 'three';
import { Body, Cylinder } from 'cannon-es';
import { CHAPTERS } from '../content.js';
import { HUB_POS } from '../terrain.js';
import { HUE, INK } from '../palette.js';
import { solid, solidMaterial } from './solid.js';
import { heroGeometry } from './models.js';
import { STOPS, ROW, fontReady, nameSheet } from './names.js';

// Each stop is one big object from that piece of work (models.js) on a low
// round base, with its name above. At the start there is a signpost instead:
// one arm per stop, pointing at it.

const TRIGGER_R = 11; // the painted pad (ground.js)

export function buildStops(scene, physics, { env, plinthMaterial }) {
  const root = new Group();
  const disposables = [];
  const track = (d) => { disposables.push(d); return d; };
  const mat = track(solidMaterial(env));
  const sheet = nameSheet();
  track(sheet.texture);
  const textMat = track(new MeshBasicMaterial({ map: sheet.texture, toneMapped: false }));
  let alive = true;

  // A plate `height` tall showing one name, as wide as the name needs.
  const plateGeometry = (i, height) => {
    const share = sheet.widths[i];
    const w = (height * 512 * share) / 72;
    const g = new PlaneGeometry(w, height);
    const uv = g.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, 0.5 + (uv.getX(k) - 0.5) * share, 1 - (i + 1 - uv.getY(k)) * ROW);
    return g;
  };

  const bodies = [];
  const stops = CHAPTERS.map((ch) => {
    const [x, z] = ch.pos;
    const body = new Body({ mass: 0, material: plinthMaterial });
    body.addShape(ch.id === 'intro' ? new Cylinder(1.1, 1.5, 4.2, 8) : new Cylinder(2.7, 3.6, 5, 12));
    body.position.set(x, ch.id === 'intro' ? 2.1 : 2.5, z);
    physics.addBody(body);
    bodies.push(body);
    if (ch.id === 'intro') return { id: ch.id, x, z };

    const group = new Group();
    group.position.set(x, 0, z);
    const face = Math.atan2(HUB_POS[0] - x, HUB_POS[1] - z); // toward where you come from
    const model = new Mesh(track(heroGeometry(ch.id)), mat);
    model.rotation.y = face;
    const plate = new Mesh(undefined, textMat);
    plate.position.y = 8.6;
    plate.visible = false;
    group.add(model, plate);
    root.add(group);
    return { id: ch.id, x, z, model, plate, face, near: 0, index: STOPS.findIndex((s) => s.id === ch.id) };
  });

  // --- The signpost.
  const [sx, sz] = CHAPTERS.find((c) => c.id === 'intro').pos;
  const signs = new Group();
  signs.position.set(sx, 0, sz);
  const arms = STOPS.map((s, i) => {
    const [x, z] = CHAPTERS.find((c) => c.id === s.id).pos;
    const arm = new Group();
    arm.position.y = 6.9 - i * 0.78;
    arm.rotation.y = -Math.atan2(z - sz, x - sx); // its +X end points at the stop
    signs.add(arm);
    return arm;
  });
  signs.add(new Mesh(track(solid(
    [new CylinderGeometry(0.2, 0.26, 7.6, 8).translate(0, 3.8, 0), INK],
    [new CylinderGeometry(1.4, 1.6, 0.5, 8).translate(0, 0.25, 0), INK],
  )), mat));
  root.add(signs);
  scene.add(root);

  // Names wait for the typeface, so they are measured and drawn once, right.
  fontReady().then(() => {
    if (!alive) return;
    sheet.draw();
    for (const s of stops) {
      if (!s.plate) continue;
      s.plate.geometry = track(plateGeometry(s.index, 1.05));
      s.plate.visible = true;
    }
    arms.forEach((arm, i) => {
      const text = track(plateGeometry(i, 0.56));
      text.computeBoundingBox();
      const w = text.boundingBox.max.x * 2, from = 0.1, len = w + 0.5;
      const board = track(solid(
        [new BoxGeometry(len, 0.64, 0.16).translate(from + len / 2, 0, 0), HUE[STOPS[i].id]],
        [new CylinderGeometry(0.32, 0.32, 0.16, 4).rotateX(Math.PI / 2).translate(from + len, 0, 0), HUE[STOPS[i].id]],
      ));
      arm.add(new Mesh(board, mat));
      // the sheet is ink on white, so tinting it gives ink on the arm's colour
      const inkOnColour = track(new MeshBasicMaterial({ map: sheet.texture, color: HUE[STOPS[i].id], toneMapped: false }));
      for (const side of [1, -1]) {
        const t = new Mesh(text, inkOnColour);
        t.position.set(from + len / 2 - 0.05, 0, side * 0.09);
        if (side < 0) t.rotation.y = Math.PI;
        arm.add(t);
      }
    });
  });

  const _v = new Vector3();
  return {
    // What the ground should draw a fixed shadow for.
    casters: () => { root.updateMatrixWorld(true); return stops.filter((s) => s.model).map((s) => ({ geometry: s.model.geometry, matrices: [s.model.matrixWorld] })); },
    // Turns the models; returns the id of the stop whose pad the car is on.
    update(car, camera, dt, still) {
      let active = null, best = TRIGGER_R;
      for (const s of stops) {
        const d = Math.hypot(car.x - s.x, car.z - s.z);
        if (d < best) { best = d; active = s.id; }
        if (!s.model) continue;
        s.near += ((d < TRIGGER_R ? 1 : 0) - s.near) * Math.min(1, dt * 5);
        // turns to look at you while you are on its pad, with a small hop on arrival
        const want = s.near > 0.02 ? Math.atan2(car.x - s.x, car.z - s.z) : s.face;
        const turn = Math.atan2(Math.sin(want - s.model.rotation.y), Math.cos(want - s.model.rotation.y));
        if (!still) {
          s.model.rotation.y += turn * Math.min(1, dt * 2.2);
          const hop = Math.sin(s.near * Math.PI);
          s.model.scale.set(1 - hop * 0.05, 1 + hop * 0.1, 1 - hop * 0.05);
        }
        // names face the view and keep a readable size from far away
        s.plate.quaternion.copy(camera.quaternion);
        const far = _v.copy(s.plate.position).setX(s.x).setZ(s.z).distanceTo(camera.position);
        // (on the pad the card says it, and the plate would be off the top)
        s.plate.scale.setScalar(Math.min(3.2, Math.max(1, far / 48)) * Math.max(0.001, 1 - s.near));
        s.plate.position.y = 8.6 + s.near * 0.5 + (s.plate.scale.y - 1) * 0.6;
      }
      // out of the way when the camera would pass through it
      signs.visible = Math.hypot(camera.position.x - sx, camera.position.z - sz) > 6.5;
      return active;
    },
    dispose() {
      alive = false;
      scene.remove(root);
      bodies.forEach((b) => physics.removeBody(b));
      disposables.forEach((d) => d.dispose());
    },
  };
}
