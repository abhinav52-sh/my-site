import {
  BoxGeometry, Color, ConeGeometry, CylinderGeometry, DoubleSide, Euler, Group, IcosahedronGeometry, InstancedMesh,
  Matrix4, Mesh, NotEqualStencilFunc, OctahedronGeometry, PlaneGeometry, Quaternion, ReplaceStencilOp, ShaderMaterial,
  SphereGeometry, Vector3,
} from 'three';
import { Body, Box, Cylinder, Sphere, Vec3 } from 'cannon-es';
import { makeRng } from '../noise.js';
import { CHAPTERS } from '../content.js';
import { terrainHeight, WORLD, ROAD_SEGMENTS, FLAT_PADS, HUB_POS } from '../terrain.js';
import { buildGroundPhysics } from '../groundPhysics.js';
import { FAR, HUB, HUE, INK, SUNNY, TEXT, WHITE, deep, lift, mix } from '../palette.js';
import { at, ball, box } from './forms.js';
import { solid, solidMaterial } from './solid.js';
import { letterGeometry, LETTER } from './shapes.js';
import { buildGround, regionAt, ROAD_HALF } from './ground.js';

// Everything on the land except the stops and the car: the ground, what grows
// or stands in each region, far hills, clouds, ramps, and the things you can
// knock over (the name, the skittles, a few beach balls).
//
// Plants and buildings have no physics; they lean out of the car's way in the
// vertex shader. The things you can knock over are real bodies that sleep
// until something touches them.

const BOUNDARY_R = WORLD.BOUNDARY_R;
const UP = new Vector3(0, 1, 0);
const LAKE = { x: 62 + 27, z: 76 + 27, r: 19 };
const cyl = (r0, r1, h, seg, y) => new CylinderGeometry(r0, r1, h, seg).translate(0, y, 0);
const block = (w, h, d, x, y, z) => new BoxGeometry(w, h, d).translate(x, y, z);

// Each returns one geometry. White parts marked `true` take the instance's
// colour; the rest keep their own.
const KINDS = {
  pine: () => solid(
    [cyl(0.14, 0.18, 1, 5, 0.5), INK],
    [new ConeGeometry(1.15, 2, 7).translate(0, 1.7, 0), WHITE, true],
    [new ConeGeometry(0.8, 1.7, 7).rotateY(0.4).translate(0, 2.9, 0), WHITE, true],
  ),
  round: () => solid(
    [cyl(0.13, 0.17, 1.5, 5, 0.75), INK],
    [new IcosahedronGeometry(1.15, 1).scale(1, 1.05, 1).translate(0, 2.3, 0), WHITE, true],
  ),
  rock: () => solid([new IcosahedronGeometry(0.75, 0).scale(1.2, 0.8, 1).translate(0, 0.3, 0), WHITE, true]),
  crystal: () => solid(
    [new OctahedronGeometry(0.7, 0).scale(1, 3.4, 1).translate(0, 1.7, 0), WHITE, true],
    [new OctahedronGeometry(0.45, 0).scale(1, 2.6, 1).rotateZ(-0.4).translate(0.8, 0.8, 0.2), WHITE, true],
    [new OctahedronGeometry(0.4, 0).scale(1, 2.2, 1).rotateZ(0.5).translate(-0.7, 0.6, -0.2), WHITE, true],
  ),
  // a timber frame, the kind that holds up a mine tunnel, with a cart of ore
  mine: () => solid(
    [block(0.34, 3, 0.34, -1.4, 1.5, 0), INK], [block(0.34, 3, 0.34, 1.4, 1.5, 0), INK],
    [block(3.7, 0.36, 0.44, 0, 3.05, 0), INK],
    [block(1.5, 0.75, 1.9, 0, 0.75, 0.9), WHITE, true],
    [new IcosahedronGeometry(0.62, 0).scale(1, 0.7, 1.2).translate(0, 1.2, 0.9), INK],
    [cyl(0.24, 0.24, 1.7, 8, 0).rotateZ(Math.PI / 2).translate(0, 0.26, 0.4), INK],
    [cyl(0.24, 0.24, 1.7, 8, 0).rotateZ(Math.PI / 2).translate(0, 0.26, 1.4), INK],
  ),
  stall: () => solid(
    [block(2.6, 0.95, 1.2, 0, 0.48, 0), TEXT],
    [block(0.1, 2.3, 0.1, -1.2, 1.15, 0.6), INK], [block(0.1, 2.3, 0.1, 1.2, 1.15, 0.6), INK],
    [block(0.1, 2.3, 0.1, -1.2, 1.15, -0.6), INK], [block(0.1, 2.3, 0.1, 1.2, 1.15, -0.6), INK],
    ...[-2, -1, 0, 1, 2].map((i) => [new BoxGeometry(0.58, 0.14, 1.9).rotateX(0.24).translate(i * 0.58, 2.45, 0.1), i % 2 ? WHITE : HUE.capstone, i % 2 !== 0]),
  ),
  // a little flag on a stick
  flag: () => solid(
    [cyl(0.05, 0.05, 1.9, 5, 0.95), INK],
    [new CylinderGeometry(0.5, 0.5, 0.06, 3).rotateX(Math.PI / 2).rotateZ(-Math.PI / 2).scale(1.3, 0.8, 1).translate(0.42, 1.5, 0), WHITE, true],
  ),
  balloon: () => solid(
    [cyl(0.025, 0.025, 3.2, 4, 1.6), INK],
    [new SphereGeometry(0.85, 10, 8).scale(1, 1.18, 1).translate(0, 4.1, 0), WHITE, true],
    [new ConeGeometry(0.16, 0.24, 6).translate(0, 3.08, 0), WHITE, true],
  ),
  house: () => solid(
    [block(2.6, 1.9, 2.3, 0, 0.95, 0), TEXT],
    [new CylinderGeometry(0.02, 1.95, 1.3, 4).rotateY(Math.PI / 4).scale(1.12, 1, 1).translate(0, 2.55, 0), WHITE, true],
    [block(0.6, 1.1, 0.08, 0, 0.55, 1.16), INK],
    [block(0.5, 0.5, 0.08, 0.85, 1.1, 1.16), SUNNY], [block(0.5, 0.5, 0.08, -0.85, 1.1, 1.16), SUNNY],
    [cyl(0.04, 0.04, 1.2, 4, 0).translate(0.7, 3, -0.3), INK], [block(0.6, 0.07, 0.07, 0.7, 3.5, -0.3), INK],
  ),
  parasol: () => solid(
    [cyl(0.06, 0.06, 2.6, 5, 1.3), INK],
    [new ConeGeometry(1.5, 0.75, 8).translate(0, 2.6, 0), WHITE, true],
    [block(0.7, 0.12, 1.8, 1.25, 0.25, 0), WHITE, true],
  ),
};

// What stands in each region, how many of each, and in which colours.
const tones = (c) => [deep(c, 0.2), deep(c, 0.34), lift(c, 0.3)];
const PLANTING = {
  hub: [['pine', 46, [0x3f8f8c, 0x25606b, 0x5aa99c]], ['rock', 14, [0x4b8791, 0x245863]]],
  apt: [['crystal', 30, tones(HUE.apt)], ['pine', 26, [deep(HUE.apt, 0.4), deep(HUE.apt, 0.25)]], ['rock', 12, tones(HUE.apt)]],
  helmet: [['mine', 9, [deep(HUE.helmet, 0.3), HUE.pipeline]], ['rock', 34, tones(HUE.helmet)], ['pine', 14, [deep(HUE.helmet, 0.35)]]],
  capstone: [['stall', 14, [WHITE]], ['round', 34, tones(HUE.capstone)]],
  robot: [['flag', 20, [HUE.pipeline, WHITE]], ['pine', 40, tones(HUE.robot)], ['rock', 12, tones(HUE.robot)]],
  tickets: [['balloon', 20, [WHITE, HUE.helmet, HUE.apt, deep(HUE.tickets, 0.2)]], ['round', 34, tones(HUE.tickets)]],
  pipeline: [['house', 16, [deep(HUE.pipeline, 0.3), deep(HUE.pipeline, 0.5), HUE.apt]], ['round', 26, tones(HUE.pipeline)]],
  contact: [['parasol', 14, [HUE.tickets, HUE.helmet, HUE.capstone, HUE.pipeline]], ['pine', 18, [0x8fc4bd, 0x6ba9a6]], ['rock', 12, [0xc3d6d3, 0xa3babb]]],
};

const toSegment = (x, z, [a, b]) => {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
};

export function buildWorld(scene, physics, { env, groundMaterial, propMaterial, coarsePointer, extraCasters }) {
  const group = new Group();
  const disposables = [];
  const bodies = [];
  const track = (d) => { disposables.push(d); return d; };
  const { groundBody, safetyNetBody, hf } = buildGroundPhysics(physics, groundMaterial);
  bodies.push(groundBody, safetyNetBody);

  const plain = track(solidMaterial(env));
  const bending = track(solidMaterial(env, { bend: true }));
  const casters = [...extraCasters];
  const instanced = (geo, mat, list, name) => {
    const mesh = new InstancedMesh(geo, mat, list.length);
    list.forEach((it, i) => { mesh.setMatrixAt(i, it.m); if (it.color !== undefined) mesh.setColorAt(i, new Color(it.color)); });
    mesh.frustumCulled = false;
    mesh.name = name;
    track(mesh);
    group.add(mesh);
    return mesh;
  };

  // --- What grows and stands in each region.
  const rng = makeRng(0xA11CE);
  const free = (x, z, room) => Math.hypot(x, z) < BOUNDARY_R - 6
    && ROAD_SEGMENTS.every((s) => toSegment(x, z, s) > ROAD_HALF + room)
    && CHAPTERS.every((c) => Math.hypot(x - c.pos[0], z - c.pos[1]) > 12 + room)
    && Math.hypot(x - HUB_POS[0], z - HUB_POS[1]) > 19
    && FLAT_PADS.every((p) => Math.hypot(x - p.x, z - p.z) > p.r - 1)
    && Math.hypot(x - LAKE.x, z - LAKE.z) > LAKE.r + 4;
  const placed = {};
  const taken = [];
  for (const [region, plan] of Object.entries(PLANTING)) {
    const c = region === 'hub' ? HUB_POS : CHAPTERS.find((ch) => ch.id === region).pos;
    for (const [kind, count, colors] of plan) {
      const big = kind === 'mine' || kind === 'stall' || kind === 'house' || kind === 'parasol';
      let n = 0;
      for (let tries = 0; n < count && tries < count * 30; tries++) {
        const a = rng() * Math.PI * 2, r = 14 + Math.sqrt(rng()) * (big ? 44 : 84);
        const x = c[0] + Math.cos(a) * r, z = c[1] + Math.sin(a) * r;
        const room = big ? 2.6 : 1.4;
        if (!free(x, z, room) || regionAt(x, z).id !== region) continue;
        if (taken.some(([tx, tz, tr]) => Math.hypot(x - tx, z - tz) < tr + room)) continue;
        taken.push([x, z, room]);
        const s = big ? 1 + rng() * 0.25 : 0.8 + rng() * rng() * 1.5;
        // buildings face the stop they belong to; the rest turn any way
        const yaw = big ? Math.atan2(c[0] - x, c[1] - z) + (rng() - 0.5) * 0.7 : rng() * 6.28;
        const m = new Matrix4().compose(new Vector3(x, terrainHeight(x, z) - 0.08, z), new Quaternion().setFromAxisAngle(UP, yaw), new Vector3(s, s * (0.9 + rng() * 0.25), s));
        (placed[kind] ||= []).push({ m, color: colors[n % colors.length] });
        n++;
      }
    }
  }
  const planted = Object.entries(placed).map(([kind, list]) => {
    // mixed order, so drawing only the first half thins every region alike
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    const geo = track(KINDS[kind]());
    casters.push({ geometry: geo, matrices: list.map((it) => it.m) });
    return instanced(geo, bending, list, kind);
  });

  // --- Road markings: dashes along the middle, clear of the pads.
  {
    const list = [];
    for (const [a, b] of ROAD_SEGMENTS) {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const yaw = Math.atan2(b[0] - a[0], b[1] - a[1]);
      for (let d = 16; d < len - 13; d += 5) {
        const x = a[0] + ((b[0] - a[0]) * d) / len, z = a[1] + ((b[1] - a[1]) * d) / len;
        if (ROAD_SEGMENTS.some((s) => s[0] !== a && s[1] !== b && s[0] !== b && s[1] !== a && toSegment(x, z, s) < 5)) continue;
        if (Math.hypot(x - HUB_POS[0], z - HUB_POS[1]) < 24) continue;
        list.push({ m: new Matrix4().compose(new Vector3(x, 0.025, z), new Quaternion().setFromAxisAngle(UP, yaw), new Vector3(1, 1, 1)) });
      }
    }
    const geo = track(solid([new PlaneGeometry(0.26, 2.2).rotateX(-Math.PI / 2), TEXT]));
    const mat = track(solidMaterial(env));
    mat.polygonOffset = true; mat.polygonOffsetFactor = -2; mat.polygonOffsetUnits = -4;
    instanced(geo, mat, list, 'dashes');
  }

  // --- Far hills, two rows, and a few flat clouds.
  {
    const r2 = makeRng(0x51DE5);
    // a peak with seven uneven sides and a pale cap
    const slope = (r, y0, y1, grow) => {
      const g = new CylinderGeometry(0, r, y1 - y0, 7, 1, true).translate(0, (y0 + y1) / 2, 0), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) if (p.getY(i) < y1 - 0.01) { const k = Math.round((Math.atan2(p.getZ(i), p.getX(i)) / Math.PI) * 3.5); p.setXYZ(i, p.getX(i) * (1 + Math.sin(k * 2.4) * 0.16), p.getY(i) + Math.sin(k * 3.1) * grow, p.getZ(i) * (1 + Math.cos(k * 1.7) * 0.16)); }
      return g;
    };
    const hill = track(solid([slope(1, 0, 1, 0), WHITE, true], [slope(0.31, 0.72, 1.012, 0.05), mix(HUB, TEXT, 0.62)]));
    const list = [];
    for (let i = 0; i < 44; i++) {
      const row = i % 2, a = (i / 44) * Math.PI * 2 + r2() * 0.12;
      const r = BOUNDARY_R + (row ? 100 : 48) + r2() * 22, w = 46 + r2() * 30, h = (row ? 62 : 30) + r2() * 30;
      list.push({ m: new Matrix4().compose(new Vector3(Math.cos(a) * r, -4, Math.sin(a) * r), new Quaternion().setFromAxisAngle(UP, r2() * 6), new Vector3(w, h, w)), color: row ? mix(FAR, HUB, 0.9) : mix(FAR, HUB, 0.35) });
    }
    const far = track(solidMaterial({ ...env, uFogRange: { value: { x: 260, y: 900 } } }));
    instanced(hill, far, list, 'hills');
    const cloud = track(solid(
      [at(ball(1, 18), [0, 0, 0], [0, 0, 0], [4.6, 4.4, 4]), WHITE], [at(ball(1, 16), [-5, -0.4, 0], [0, 0, 0], [3.4, 2.9, 3]), WHITE], [at(ball(1, 16), [5, -0.5, 0], [0, 0, 0], [3.7, 2.6, 3]), WHITE], [at(box(13, 1.5, 5, 0.7), [0, -1.4, 0]), WHITE],
    ));
    const clouds = [];
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2 + r2() * 0.4, r = 215 + r2() * 90;
      clouds.push({ m: new Matrix4().compose(new Vector3(Math.cos(a) * r, 62 + r2() * 38, Math.sin(a) * r), new Quaternion().setFromAxisAngle(UP, -a + 1.57), new Vector3(1.6, 1.3, 1.6).multiplyScalar(0.8 + r2() * 0.7)) });
    }
    instanced(cloud, track(solidMaterial({ ...env, uFogRange: { value: { x: 200, y: 1100 } } }, { color: mix(HUB, TEXT, 0.88) })), clouds, 'clouds');
  }

  // --- Sailing boats on the lake.
  const boats = [];
  {
    const geo = track(solid(
      [new BoxGeometry(1.1, 0.5, 3).translate(0, 0.2, 0), INK], [cyl(0.05, 0.05, 3.4, 4, 2), INK],
      [new CylinderGeometry(0.02, 1.3, 2.9, 3).scale(0.12, 1, 1).translate(0, 2.1, 0.35), WHITE],
    ));
    for (let i = 0; i < 3; i++) { const m = new Mesh(geo, plain); boats.push(m); group.add(m); }
  }
  const moveBoats = (t) => boats.forEach((b, i) => {
    const a = t * 0.05 * (i % 2 ? 1 : -1) + i * 2.1, r = 6 + i * 3.2;
    b.position.set(LAKE.x + Math.cos(a) * r, 0.15, LAKE.z + Math.sin(a) * r);
    b.rotation.set(0, -a + (i % 2 ? Math.PI : 0), Math.sin(t * 0.9 + i) * 0.06);
  });
  moveBoats(0);

  // --- Ramps.
  const pad = FLAT_PADS.find((p) => p.label === 'stunt-park');
  const ramps = [[pad.x, pad.z - 12, 0], [pad.x, pad.z + 12, Math.PI], [pad.x - 18, pad.z, Math.PI / 2], [pad.x + 13, pad.z + 9, 0.6]];
  {
    const W = 6, T = 0.4, L = 11, tilt = -0.32;
    const parts = [[new BoxGeometry(W, T, L), SUNNY]];
    for (let i = 0; i < 4; i++) parts.push([new BoxGeometry(W + 0.02, T + 0.04, 0.7).translate(0, 0, -L / 2 + 1.2 + i * 2.8), INK]);
    const geo = track(solid(...parts));
    const list = ramps.map(([x, z, yaw]) => {
      const q = new Quaternion().setFromEuler(new Euler(tilt, yaw, 0));
      // sits so its lowest corner is just under the ground
      let low = Infinity;
      for (let c = 0; c < 8; c++) low = Math.min(low, new Vector3(c & 1 ? W / 2 : -W / 2, c & 2 ? T / 2 : -T / 2, c & 4 ? L / 2 : -L / 2).applyQuaternion(q).y);
      const y = terrainHeight(x, z) - low - 0.12;
      const body = new Body({ mass: 0, material: groundMaterial });
      body.addShape(new Box(new Vec3(W / 2, T / 2, L / 2)));
      body.position.set(x, y, z);
      body.quaternion.set(q.x, q.y, q.z, q.w);
      physics.addBody(body);
      bodies.push(body);
      return { m: new Matrix4().compose(new Vector3(x, y, z), q, new Vector3(1, 1, 1)) };
    });
    instanced(geo, plain, list, 'ramps');
    casters.push({ geometry: geo, matrices: list.map((it) => it.m), base: 0 });
  }

  // --- Things to knock over.
  const props = [];
  const addProp = (mesh, body, { x, y, z }) => {
    body.position.set(x, y, z);
    body.allowSleep = true;
    body.sleepSpeedLimit = 0.3;
    body.sleepTimeLimit = 0.5;
    body.angularDamping = 0.35;
    body.linearDamping = 0.15;
    physics.addBody(body);
    body.sleep();
    group.add(mesh);
    mesh.position.copy(body.position);
    props.push({ mesh, body, home: { x, y, z } });
  };
  {
    const WORD = 'ABHINAV', S = 1.75;
    const paints = [HUE.pipeline, HUE.helmet, HUE.robot, HUE.capstone, HUE.apt, HUE.tickets, WHITE];
    [...WORD].forEach((ch, i) => {
      const t = i - (WORD.length - 1) / 2;
      const x = t * 2.85, z = -14 + 0.22 * t * t;
      const wide = ch === 'I' ? 0.4 : LETTER.w;
      const half = new Vec3((wide * S) / 2, (LETTER.h * S) / 2, (LETTER.d * S) / 2);
      const body = new Body({ mass: 6, material: propMaterial });
      body.addShape(new Box(half));
      addProp(new Mesh(track(letterGeometry(ch, paints[i], S)), plain), body, { x, y: terrainHeight(x, z) + half.y, z });
    });

    // ten skittles in a triangle beside the ramps, and a ball to roll at them
    const pin = track(solid([cyl(0.28, 0.4, 1.1, 8, -0.35), WHITE], [cyl(0.24, 0.24, 0.16, 8, 0.28), HUE.pipeline], [new SphereGeometry(0.34, 8, 6).translate(0, 0.62, 0), WHITE]));
    const px = pad.x + 12, pz = pad.z - 12;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c <= r; c++) {
        const body = new Body({ mass: 0.8, material: propMaterial });
        body.addShape(new Cylinder(0.32, 0.4, 1.8, 8));
        addProp(new Mesh(pin, plain), body, { x: px + (c - r / 2) * 1.25, y: 0.9, z: pz - r * 1.1 });
      }
    }
    const beachBall = (r, colors) => {
      const g = new SphereGeometry(r, 24, 14).toNonIndexed();
      const out = track(solid([g, WHITE]));
      // stripes, by longitude
      const p = out.attributes.position, col = out.attributes.aColor, c = new Color();
      for (let i = 0; i < p.count; i += 3) {
        const mx = p.getX(i) + p.getX(i + 1) + p.getX(i + 2), mz = p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2);
        c.set(colors[Math.floor(((Math.atan2(mz, mx) / (Math.PI * 2)) + 1) * 6 + 0.01) % colors.length]);
        for (let k = 0; k < 3; k++) col.setXYZW(i + k, c.r, c.g, c.b, 0);
      }
      return out;
    };
    [[px - 1, pz + 14, 1.2, [HUE.helmet, WHITE]], [-13, 9, 1.4, [HUE.tickets, WHITE]], [15, 13, 1.1, [HUE.capstone, WHITE]], [48, 88, 1.3, [HUE.pipeline, WHITE]]].forEach(([x, z, r, colors]) => {
      const body = new Body({ mass: 1.6, material: propMaterial });
      body.addShape(new Sphere(r));
      addProp(new Mesh(beachBall(r, colors), plain), body, { x, y: terrainHeight(x, z) + r, z });
    });
  }

  const ground = buildGround(hf, env, { lake: LAKE, casters, shadowSize: coarsePointer ? 1024 : 2048 });
  group.add(ground.mesh);
  scene.add(group);

  const shadows = buildPropShadows(props, env, track);
  group.add(shadows.mesh);

  // Puts everything that was knocked over back where it stood.
  const tidy = () => {
    for (const { mesh, body, home } of props) {
      body.velocity.setZero();
      body.angularVelocity.setZero();
      body.position.set(home.x, home.y, home.z);
      body.quaternion.set(0, 0, 0, 1);
      body.sleep();
      mesh.position.copy(body.position);
      mesh.quaternion.copy(body.quaternion);
    }
    shadows.update();
  };
  let t = 0, untidy = 0;

  return {
    ground,
    props,
    tidy,
    // Where the coins are laid out from (coins.js).
    pois: {
      stuntPad: { x: pad.x, z: pad.z }, ramps: ramps.map(([x, z]) => ({ x, z })),
      bowlingLane: { x: pad.x + 13, z: pad.z - 10 }, bouncyBall: { x: -45, z: 50.1 },
    },
    setThin(on) { for (const m of planted) m.count = on ? Math.ceil(m.instanceMatrix.count / 2) : m.instanceMatrix.count; },
    update(dt, car, still) {
      let moving = false;
      for (const { mesh, body } of props) {
        if (body.sleepState === Body.SLEEPING) continue;
        moving = true;
        mesh.position.copy(body.position);
        mesh.quaternion.copy(body.quaternion);
      }
      if (moving) { shadows.update(); untidy = 40; }
      // Nobody near for a while: put things back for the next visit.
      if (untidy > 0 && props.every((p) => Math.hypot(p.home.x - car.x, p.home.z - car.z) > 45)) {
        untidy -= dt;
        if (untidy <= 0) tidy();
      }
      ground.update(dt);
      if (!still) { t += dt; moveBoats(t); }
    },
    dispose() {
      scene.remove(group);
      bodies.forEach((b) => physics.removeBody(b));
      props.forEach((p) => physics.removeBody(p.body));
      ground.dispose();
      disposables.forEach((d) => d.dispose());
    },
  };
}

// The movable things' shadows: the thing itself, pressed flat onto the ground
// along the sun. The stencil lets each pixel be darkened only once, however
// many triangles land on it.
function buildPropShadows(props, env, track) {
  const mat = track(new ShaderMaterial({
    uniforms: { uInk: env.uInk },
    vertexShader: 'void main() { gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 uInk; void main() { gl_FragColor = vec4(uInk, 0.36);\n#include <colorspace_fragment>\n}',
    transparent: true, depthWrite: false, side: DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    stencilWrite: true, stencilRef: 1, stencilFunc: NotEqualStencilFunc, stencilZPass: ReplaceStencilOp,
  }));
  const group = new Group();
  const sun = env.uSun.value, kx = sun.x / sun.y, kz = sun.z / sun.y;
  const press = new Matrix4();
  const items = props.map(({ mesh }) => {
    const m = new Mesh(mesh.geometry, mat);
    m.matrixAutoUpdate = false;
    group.add(m);
    return m;
  });
  const update = () => props.forEach(({ mesh }, i) => {
    const y = Math.max(0, terrainHeight(mesh.position.x, mesh.position.z)) + 0.03;
    press.set(1, -kx, 0, kx * y, 0, 0, 0, y, 0, -kz, 1, kz * y, 0, 0, 0, 1);
    mesh.updateMatrix();
    items[i].matrix.multiplyMatrices(press, mesh.matrix);
    items[i].matrixWorldNeedsUpdate = true;
  });
  update();
  return { mesh: group, update };
}
