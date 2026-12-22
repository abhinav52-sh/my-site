import { BoxGeometry, Group, MathUtils, Mesh, SphereGeometry, Vector3 } from 'three';
import { HUE, deep } from '../palette.js';
import { solid } from '../look/solid.js';
import { at, extrude, roundRect } from '../look/forms.js';
import { boxFlag, grass, letterbox } from '../look/models.js';
import { isUpright, makeStageCamera, pocketKit } from './common.js';

// Say hello: three letterboxes, one per line of the stop. Pick one and a
// letter flies into it, its flag goes up, and the button offers the real
// thing: copy the email address, or open LinkedIn.
//
// The three lines are content.js, word for word.

const COLORS = [HUE.pipeline, HUE.capstone, HUE.helmet];

export function buildContact(ctx) {
  const kit = pocketKit('contact', ctx);
  const { scene, c, chapter } = kit;
  kit.slab(isUpright() ? 10.5 : 22, 9, 3);
  const board = kit.model([[at(extrude(roundRect(isUpright() ? 10.5 : 22, 9, 3, 8), 0.1, 0.03), [0, 0, 0], [-Math.PI / 2, 0, 0]), HUE.robot]]);
  board.position.y = 0.02;
  const tufts = isUpright() ? [[-4, 2.4], [-1.3, 2.8], [2.6, 2.6], [4.2, 1]] : [[-9, 1.6], [-3.4, 2.4], [2.8, -1.4], [3.4, 2.6], [9.2, 1.8], [-8.4, -2.4], [8, -2.6]];
  kit.model(tufts.flatMap(([x, z]) => grass(deep(HUE.robot, 0.3)).map(([g, col]) => [at(g, [x, 0.04, z], [0, x, 0], 1.2), col])));
  kit.sunlight(0, 1.5, 0, 11);
  const flagGeo = kit.track(solid(...boxFlag())), paint = kit.mat(c.white);
  const boxes = chapter.lines.map((text, i) => {
    const group = new Group();
    group.add(kit.model(letterbox(COLORS[i])));
    const flag = new Mesh(flagGeo, paint);
    flag.position.set(0.93, 2.75, -0.3);
    flag.rotation.x = -Math.PI / 2;
    group.add(flag);
    scene.add(group);
    return { i, text, group, flag, plate: kit.label(text, 0, 0, 0, { size: 0.4, wrap: 5.2 }), raised: 0 };
  });

  const letter = new Group();
  letter.add(kit.add(new BoxGeometry(1, 0.66, 0.05), c.white), kit.add(new SphereGeometry(0.1, 8, 6).translate(0, 0, 0.04), HUE.tickets));
  letter.visible = false;
  scene.add(letter);
  const from = new Vector3(0, 0.6, 9), to = new Vector3();

  const rig = makeStageCamera({
    pos: [0, 5.6, 16.5], look: [0, 2.9, 0], fov: 40, yaw: 0.2, pitch: 0.06, aspect0: 1.6,
    portrait: { pos: [0, 10, 21], look: [0, 2.3, -1] }, portraitAspect0: 0.5,
  });
  const steps = kit.steps('0', '1', '2');
  let tall = null, flying = null, fly = 0, picked = null, lastSteer = 0;
  const layout = (upright) => {
    tall = upright;
    boxes.forEach((b) => {
      if (upright) b.group.position.set((b.i - 1) * 2.7, 0, 0);
      else b.group.position.set((b.i - 1) * 6, 0, b.i === 1 ? 0.8 : 0);
      b.group.rotation.y = upright ? 0 : (1 - b.i) * 0.22;
      const p = b.group.position;
      // on a phone the lines are staggered, so each can be read whole
      if (upright) b.plate.position.set([-0.9, 0.35, 0][b.i], [5.1, 6.1, 7.5][b.i], 0); else b.plate.position.set(p.x, b.i === 2 ? 5 : 4.45, p.z);
    });
  };
  layout(window.innerHeight > window.innerWidth);
  const pick = (b) => {
    if (fly > 0 || b === picked) return;
    flying = b; fly = 0.001; letter.visible = true;
  };

  return {
    scene,
    camera: rig.camera,
    onPointerDown(ray) {
      const b = boxes.find((k) => ray.intersectObjects([k.group, k.plate], true)[0]);
      if (b) pick(b);
    },
    getAction() {
      if (picked?.i === 0) return { label: 'Copy the address', run: () => navigator.clipboard?.writeText(picked.text) };
      if (picked?.i === 1) return { label: 'Open LinkedIn', run: () => window.open(`https://${picked.text}`, '_blank', 'noopener') };
      return null;
    },
    hud: () => ({ hint: picked ? (steps.count < 3 ? 'Pick another letterbox.' : 'That is all three.') : 'Pick a letterbox.' }),
    progress: steps.progress,
    update(dt, t, io) {
      rig.update(null);
      if ((rig.camera.aspect < 1) !== tall) layout(rig.camera.aspect < 1);
      kit.finish(rig.camera);
      // left and right arrows step through the boxes
      const steer = Math.abs(io?.steer || 0) > 0.5 ? Math.sign(io.steer) : 0;
      if (steer && steer !== lastSteer) pick(boxes[MathUtils.clamp((picked ? picked.i : steer > 0 ? -1 : 3) + steer, 0, 2)]);
      lastSteer = steer;
      if (flying) {
        fly = Math.min(1, fly + dt / 0.75);
        const k = fly * fly * (3 - 2 * fly);
        to.copy(flying.group.position).add({ x: 0, y: 2.75, z: 1.3 });
        letter.position.lerpVectors(from, to, k);
        letter.position.y += Math.sin(k * Math.PI) * 2.4;
        letter.rotation.set((1 - k) * 2, 0, (1 - k) * 4);
        letter.scale.setScalar(1.15 - k * 0.35);
        if (fly >= 1) {
          picked = flying; flying = null; fly = 0; letter.visible = false;
          steps.done(String(picked.i));
        }
      }
      for (const b of boxes) {
        b.raised += ((b === picked ? 1 : 0) - b.raised) * Math.min(1, dt * 9);
        b.flag.rotation.x = (b.raised - 1) * (Math.PI / 2);
        b.group.scale.y = 1 + Math.sin(b.raised * Math.PI) * 0.12;
      }
    },
    dispose: kit.dispose,
  };
}
