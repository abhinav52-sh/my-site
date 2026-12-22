import { CircleGeometry, Color, Group, IcosahedronGeometry, InstancedBufferAttribute, InstancedMesh, Mesh, MeshBasicMaterial, PlaneGeometry, RingGeometry, ShaderMaterial, Shape, ShapeGeometry, Vector3 } from 'three';
import { GROUND_2, HUE, INK, WHITE, css, deep, mix } from '../palette.js';
import { solid } from '../look/solid.js';
import { at, ball, box, cylinder, extrude, hoop, puck, roundRect } from '../look/forms.js';
import { helmet, hut, mast, miner, pine } from '../look/models.js';
import { font, isUpright, pocketKit } from './common.js';
import { corners, isSmall, makeFrameCamera } from './frame.js';

// Mining helmet: a slice through the ground. A tunnel with a miner at the
// bottom, rock above, and at the surface a second radio and the dashboard, with
// a card for each helmet. Readings climb through the rock by radio; gas fills
// the tunnel and the cards turn; and the helmet opens up to show its parts.
//
// The lines on the dashboard are drawn shapes with no numbers (the hint says so).

const SURFACE_Y = 2;
const FLOOR = -5.9, ROOF = -2.1, SIZE = 0.68, HEAD = 2.55; // the miner's size, and how high the aerial is
const MAST_X = -4.3, MAST_TOP = 6.1, ONE_X = -3.3, TWO_X = 2.2, OUT_X = 11;
const BOARD = { x: 1.55, y: 5.25, w: 9.4, h: 4.7 };
const SENSORS = [{ label: 'Methane', color: HUE.capstone }, { label: 'Carbon monoxide', color: HUE.apt }, { label: 'Heart rate', color: HUE.tickets }];
const GAS = mix(HUE.robot, HUE.helmet, 0.45), PUFFS = 90;
const SHOW_Y = 40; // the opened helmet, far above everything

const { PI, sin, min, max } = Math;
const clamp = (x) => min(1, max(0, x)), smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const pop = (x) => { x = clamp(x) - 1; return 1 + 2.7 * x ** 3 + 1.7 * x ** 2; };

// The parts inside, facing you, each about 2.4 across.
const F = [PI / 2, 0, 0], STEEL = mix(INK, WHITE, 0.72);
const plate = (w, h, hue) => [extrude(roundRect(w, h, 0.18), 0.2, 0.04), hue];
const pins = (n, y, gap = 0.24) => Array.from({ length: n }, (_, i) => [at(box(0.1, 0.1, 0.34, 0.02), [(i - (n - 1) / 2) * gap, y, 0.08]), HUE.helmet]);
const gasSensor = (hue) => [plate(1.7, 1.9, hue), ...pins(4, -0.78), [at(puck(0.68, 0.5, 0.08), [0, 0.12, 0.34], F), STEEL], [at(hoop(0.52, 0.05), [0, 0.12, 0.6], F), INK],
  ...[-0.3, -0.1, 0.1, 0.3].flatMap((k) => [[at(box(0.05, 0.84, 0.04), [k, 0.12, 0.61]), INK], [at(box(0.84, 0.05, 0.04), [0, 0.12 + k, 0.61]), INK]])];
const heartShape = () => { const s = new Shape(); s.moveTo(0, -0.55); s.bezierCurveTo(-0.95, 0.05, -0.6, 0.72, 0, 0.3); s.bezierCurveTo(0.6, 0.72, 0.95, 0.05, 0, -0.55); return s; };
const PARTS = [
  { name: 'Gas sensors', wide: 3.8, make: () => [-0.95, 0.95].flatMap((x, i) => gasSensor([HUE.capstone, HUE.apt][i]).map(([g, col]) => [at(g, [x, 0, 0]), col])) },
  { name: 'Heart rate sensor', wide: 2.6, make: () => [plate(1.9, 1.9, INK), ...pins(4, -0.78), [at(extrude(heartShape(), 0.3, 0.06), [0, 0.12, 0.2]), HUE.pipeline]] },
  { name: 'Arduino', wide: 3.2, make: () => [plate(2.7, 1.5, HUE.robot), ...pins(9, 0.6, 0.26), ...pins(9, -0.6, 0.26), [at(box(0.8, 0.8, 0.2, 0.04), [0.15, 0, 0.18]), INK], [at(box(0.44, 0.5, 0.34, 0.06), [-1.25, 0, 0.16]), STEEL], [at(box(0.42, 0.62, 0.16, 0.03), [0.98, 0, 0.16]), STEEL]] },
  { name: 'LoRa radio', wide: 2.6, make: () => [plate(1.8, 1.5, HUE.tickets), ...pins(5, -0.58), [at(box(0.8, 0.7, 0.24, 0.04), [-0.2, 0.05, 0.2]), STEEL], [at(cylinder(0.09, 0.07, 1.5, 10), [0.66, 1.05, 0.14]), INK], [at(ball(0.15, 12), [0.66, 1.84, 0.14]), INK]] },
  { name: 'Battery', wide: 2.4, make: () => [[extrude(roundRect(1.5, 1.8, 0.2), 0.8, 0.08), HUE.pipeline], [at(box(1.54, 0.5, 0.84, 0.08), [0, 0.48, 0]), INK], ...[-0.4, 0.4].map((x) => [at(puck(0.17, 0.2, 0.04), [x, 0.98, 0]), STEEL])] },
];

export function buildHelmet(ctx) {
  const kit = pocketKit('helmet', ctx);
  const { scene, c } = kit;
  const upright = isUpright(), wall = upright ? 5.6 : 9, small = isSmall();
  const group = () => { const g = new Group(); scene.add(g); return g; };

  // --- Rock: flat bands, folded, deeper in colour the further down.
  const bands = [0xf0a03c, 0xdd8038, 0xbb6034, 0x934630].map((n) => new Color(n));
  const rock = new Mesh(kit.track(new PlaneGeometry(110, 60)), kit.track(new ShaderMaterial({
    uniforms: { uBand: { value: bands }, uSky: { value: new Color(c.hue) }, uGrass: { value: new Color(HUE.robot) } },
    vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform vec3 uBand[4]; uniform vec3 uSky, uGrass;
      varying vec2 vP;
      void main() {
        float fold = sin(vP.x * 0.42) * 0.3 + sin(vP.x * 1.1 + 1.7) * 0.1 + sin(vP.x * 0.13 + 4.0) * 0.5;
        float y = vP.y + fold * 0.3, aa = fwidth(y);
        float d = ${SURFACE_Y.toFixed(1)} - vP.y - fold;
        vec3 col = uBand[0];
        col = mix(col, uBand[1], smoothstep(-aa, aa, d - 1.9));
        col = mix(col, uBand[2], smoothstep(-aa, aa, d - 4.0 - sin(vP.x * 0.7) * 0.2));
        col = mix(col, uBand[3], smoothstep(-aa, aa, d - 8.4));
        col = mix(col, uGrass, smoothstep(-aa, aa, y - ${(SURFACE_Y - 0.55).toFixed(2)}));
        col = mix(col, uSky, smoothstep(-aa, aa, y - ${SURFACE_Y.toFixed(1)}));
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }
    `,
  })));
  rock.position.z = -0.6;
  scene.add(rock);
  const stoneGeo = kit.geo(new IcosahedronGeometry(0.4, 0).scale(1.3, 0.8, 0.3)), stoneMat = kit.mat(0xa85532);
  const stones = [[-7.6, 0], [1.6, 0.1], [5.2, -0.9], [-1.4, -1.1], [7.8, 0.4], [-10.6, -3.4], [10.8, -4.6], [-6, -1], [12, -1.2], [-12.5, 0.2]].map(([x, y], i) => {
    const m = new Mesh(stoneGeo, stoneMat); m.position.set(x, y, -0.5); m.rotation.z = i * 1.7; m.userData.size = 0.7 + (i % 3) * 0.3; scene.add(m); return m;
  });

  // --- The tunnel: timber, rails and coal.
  const r = 1.1, hole = new Shape();
  hole.moveTo(-wall, FLOOR); hole.lineTo(wall, FLOOR); hole.lineTo(wall, ROOF - r); hole.absarc(wall - r, ROOF - r, r, 0, PI / 2, false);
  hole.lineTo(r - wall, ROOF); hole.absarc(r - wall, ROOF - r, r, PI / 2, PI, false);
  const tunnel = new Mesh(kit.track(new ShapeGeometry(hole, 8)), kit.basic(c.ink));
  tunnel.position.z = -0.3;
  scene.add(tunnel);
  const timber = 0xc98a4a, beam = wall * 2 - 1.5;
  kit.model([
    ...[-1, 1].map((k) => [at(box(0.3, 3.3, 0.3, 0.05), [k * (wall - 0.95), -4.2, 0]), timber]), [at(box(beam, 0.32, 0.36, 0.05), [0, -2.5, 0]), timber],
    ...Array.from({ length: Math.round(beam / 1.2) }, (_, i) => [at(box(0.28, 0.1, 1.2, 0.03), [0.9 - wall + i * 1.2, FLOOR + 0.05, 0.5]), timber]),
    ...[0.15, 0.85].map((z) => [at(box(wall * 2 - 1, 0.1, 0.09), [0, FLOOR + 0.14, z]), WHITE]),
    ...[[0.7 - wall, 0.5, 0.6], [1.1 - wall, 1, 0.4], [wall - 0.7, 0.6, 0.62], [wall - 1.2, 1, 0.42]].map(([x, z, s], i) => [at(box(s * 1.3, s, s * 1.2, s * 0.28), [x, FLOOR + 0.1 + s * 0.45, z], [0.2 * i, i * 1.3, 0.15]), GROUND_2]),
  ]);

  // --- The miners, and the helmet's radio waves.
  const wearer = () => [...miner(), ...helmet(c.hue).map(([g, col]) => [at(g, [0, 2.8, -0.04], [-0.17, 0, 0]), col])];
  const crew = [ONE_X, OUT_X].map((x, i) => kit.model(wearer(), x, FLOOR + 0.2, 0.7, i ? -0.45 : 0.45, SIZE));
  crew[1].visible = false;

  // --- At the surface: the second radio on its mast, and the dashboard.
  kit.model([
    ...mast(MAST_TOP - SURFACE_Y).map(([g, col]) => [at(g, [MAST_X, SURFACE_Y - 0.05, 0.3]), col]), [at(box(0.9, 0.7, 0.6, 0.1), [MAST_X, SURFACE_Y + 1.5, 0.5]), HUE.pipeline],
    ...(upright ? [] : [...hut().map(([g, col]) => [at(g, [-8.4, SURFACE_Y - 0.1, 0.2], [0, 0.25, 0], 1.35), col]), ...[[9.2, 1.4], [10.8, 1], [-12.4, 1.2], [14.5, 1.3]].flatMap(([x, k]) => pine(deep(HUE.robot, 0.3), k).map(([g, col]) => [at(g, [x, SURFACE_Y - 0.1, 0]), col]))]),
    [at(extrude(roundRect(BOARD.w, BOARD.h, 0.4, 8), 0.4, 0.06), [BOARD.x, BOARD.y, 0.3]), INK], ...[-3, 3].map((x) => [at(box(0.34, 1.6, 0.34, 0.05), [BOARD.x + x, SURFACE_Y + 0.6, 0.2]), INK]),
  ]);
  kit.sunlight(0, 1, 0, 13);
  const names = [
    kit.label('LoRa radio', ONE_X + 1.9, -1.5, 1, { size: 0.42 }),
    kit.label('Second radio', MAST_X + 0.35, SURFACE_Y - 1, 0.8, { size: 0.42 }),
  ];

  // A drawn line for one sensor, from x to x + w: `bad` lifts the two gases.
  let clock = 0;
  const wave = (g, i, x, w, base, bad, width, color) => {
    g.lineCap = g.lineJoin = 'round'; g.lineWidth = width; g.strokeStyle = css(color); g.beginPath();
    for (let k = 0; k <= w; k += 4) {
      if (i === 2) { const ph = (k / 105 + clock * (0.9 + bad * 0.6)) % 1; g.lineTo(x + k, base + (ph > 0.42 && ph < 0.5 ? -26 : ph >= 0.5 && ph < 0.56 ? 13 : 0)); }
      else g.lineTo(x + k, base + 8 - sin(k * 0.024 + clock * 1.3 + i * 2) * 7 - bad * (24 + sin(k * 0.09 + clock * 5) * 5));
    }
    g.stroke();
  };
  // cards[i]: `on` 0 to 1 as it arrives, `gas` what its helmet last reported.
  const cards = [{ on: 1, gas: 0, flash: 0 }, { on: 0, gas: 0, flash: 0 }];
  const dash = kit.screen(BOARD.w - 0.36, 904, 434, (g, w, h) => {
    cards.forEach((k, i) => {
      const cw = (w - 16) / 2, x = i * (cw + 16), bad = k.gas > 0.5;
      g.save();
      g.translate(x + cw / 2, h / 2);
      if (k.on < 1) { g.strokeStyle = css(mix(INK, WHITE, 0.35)); g.lineWidth = 5; g.setLineDash([16, 14]); g.beginPath(); g.roundRect(6 - cw / 2, 6 - h / 2, cw - 12, h - 12, 26); g.stroke(); g.setLineDash([]); }
      if (k.on > 0) {
        g.scale(pop(k.on), pop(k.on)); g.translate(-cw / 2, -h / 2);
        g.fillStyle = css(bad ? HUE.pipeline : WHITE); g.beginPath(); g.roundRect(0, 0, cw, h, 28); g.fill();
        if (k.flash > 0) { g.strokeStyle = css(HUE.helmet); g.lineWidth = 26 * k.flash; g.stroke(); }
        g.fillStyle = css(INK); g.font = font(750, 36); g.fillText(`Helmet ${i + 1}`, 26, 46);
        g.beginPath(); g.roundRect(cw - 214, 18, 194, 56, 28); g.fillStyle = css(bad ? INK : HUE.robot); g.fill();
        g.textAlign = 'center'; g.fillStyle = css(bad ? WHITE : INK); g.font = font(800, 32); g.fillText(bad ? 'Gas alert' : 'All clear', cw - 117, 48); g.textAlign = 'left';
        SENSORS.forEach((s, j) => {
          const y = 116 + j * 108;
          g.fillStyle = css(INK); g.font = font(650, 32); g.fillText(s.label, 26, y);
          wave(g, j, 28, cw - 56, y + 54, k.gas, 8, bad ? INK : s.color);
        });
      }
      g.restore();
    });
  });
  dash.mesh.position.set(BOARD.x, BOARD.y, 0.54);

  // --- The three sensors, called out beside the miner: a line starts in each
  // row as its reading leaves the helmet.
  const CALL = upright ? { x: 0, y: FLOOR - 2.9, w: 10, h: 4.92 } : { x: 2.05, y: -3.95, w: 5.9, h: 2.9 }, sensed = [0, 0, 0];
  const call = kit.screen(CALL.w, 826, 406, (g, w, h) => {
    SENSORS.forEach((s, i) => {
      const k = sensed[i], rh = h / 3, y = rh * (i + 0.5);
      g.globalAlpha = 0.25 + k * 0.75;
      g.fillStyle = css(k > 0 ? s.color : mix(INK, WHITE, 0.3)); g.beginPath(); g.roundRect(2, y - rh / 2 + 7, w - 4, rh - 14, 26); g.fill();
      g.fillStyle = css(INK); g.font = font(750, 42); g.fillText(s.label, 34, y + 2);
      if (k > 0) wave(g, i, 424, (w - 460) * k, y + 4, 0, 9, INK);
      g.globalAlpha = 1;
    });
  });
  call.mesh.position.set(CALL.x, CALL.y, 1.5); call.mesh.visible = false;
  const headY = FLOOR + 0.2 + 3.1 * SIZE, FROM = [[-0.8, 0.6], [0.8, 0.6], [0.7, -0.35]]; // where each sensor sits, by the helmet
  const nodeGeo = kit.geo(ball(0.2, 18));
  const nodes = SENSORS.map((s, i) => { const m = new Mesh(nodeGeo, kit.mat(s.color)); m.position.set(ONE_X + FROM[i][0], headY + FROM[i][1], 1.7); m.visible = false; scene.add(m); return m; });
  const beads = Array.from({ length: 9 }, (_, i) => { const m = new Mesh(nodeGeo, nodes[i % 3].material); m.visible = false; m.scale.setScalar(0.7); scene.add(m); return m; });
  const air = Array.from({ length: 3 }, (_, i) => { const m = new Mesh(kit.track(new RingGeometry(0.86, 1, 36)), kit.track(new MeshBasicMaterial({ color: SENSORS[i].color, transparent: true, depthWrite: false, toneMapped: false }))); m.visible = false; scene.add(m); return m; });

  // --- A packet on its way: from a helmet through the rock, along the cable.
  const cableTop = SURFACE_Y + 1.5, dock = new Vector3(BOARD.x - BOARD.w / 2 + 0.1, cableTop + 1.5, 0.9), radio2 = new Vector3(MAST_X, cableTop, 0.9);
  const ringGeo = kit.track(new RingGeometry(0.26, 0.37, 28)), dotGeo = kit.track(new CircleGeometry(0.2, 20));
  const packets = [0, 1, 2, 3].map(() => {
    const mat = kit.basic(WHITE), g = group();
    g.add(new Mesh(dotGeo, mat), new Mesh(ringGeo, mat), new Mesh(ringGeo, mat)); g.children[2].scale.setScalar(1.6);
    g.visible = false;
    return { g, t: 1, who: 0, speed: 1 };
  });
  const start = new Vector3(), pointAt = (p, out) => {
    start.set(crew[p.who].position.x + 0.1, FLOOR + 0.3 + HEAD, 1.2);
    return p.t < 0.75 ? out.lerpVectors(start, radio2, smooth(p.t / 0.75)) : out.lerpVectors(radio2, dock, (p.t - 0.75) / 0.25);
  };
  const send = (who, seconds) => { const p = packets.find((k) => k.t >= 1); if (p) Object.assign(p, { t: 0, who, speed: 1 / seconds }); return p; };
  kit.lines([radio2, dock], c.ink, { dash: 0.14 });
  // rings that spread where a radio sends or hears something
  const pings = [0, 1, 2, 3, 4, 5].map(() => { const m = new Mesh(kit.track(new RingGeometry(0.9, 1, 40)), kit.track(new MeshBasicMaterial({ color: WHITE, transparent: true, depthWrite: false, toneMapped: false }))); m.visible = false; m.userData.t = 1; scene.add(m); return m; });
  let nextPing = 0;
  const ping = (p, lag = 0) => { const m = pings[nextPing++ % pings.length]; m.position.copy(p); m.userData.t = -lag; };

  // --- Gas: soft puffs that roll in along the tunnel, thicker as it rises.
  const gasUni = { uGas: { value: 0 }, uTime: { value: 0 }, uColor: { value: new Color(GAS) } };
  const puffs = new InstancedMesh(kit.track(new PlaneGeometry(1, 1)), kit.track(new ShaderMaterial({
    uniforms: gasUni, transparent: true, depthWrite: false,
    vertexShader: /* glsl */`
      attribute vec4 aPuff;  // place, size, and a number of its own
      uniform float uGas, uTime; varying vec2 vUv; varying float vThick;
      void main() {
        vUv = uv * 2.0 - 1.0;
        float far = (${wall.toFixed(1)} - aPuff.x) / ${(wall * 2).toFixed(1)};
        vThick = smoothstep(far * 0.75, far * 0.75 + 0.25, uGas);
        vec2 at = aPuff.xy + vec2(sin(uTime * 0.7 + aPuff.w * 40.0) * 0.3 + (1.0 - vThick) * 1.4, cos(uTime * 0.9 + aPuff.w * 70.0) * 0.16);
        float size = aPuff.z * (0.5 + vThick * 0.5);
        at.x = min(at.x, ${wall.toFixed(1)} - size * 0.5);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(at + position.xy * size, fract(aPuff.w * 7.0) * 1.4 - 0.1, 1.0);
      }`,
    fragmentShader: 'uniform vec3 uColor; varying vec2 vUv; varying float vThick; void main() { float d = length(vUv); gl_FragColor = vec4(uColor, smoothstep(1.0, 0.25, d) * 0.42 * vThick);\n#include <colorspace_fragment>\n}',
  })), PUFFS);
  const seeds = new Float32Array(PUFFS * 4);
  for (let i = 0; i < PUFFS; i++) {
    const size = 1.5 + ((i * 0.733) % 1) * 1.1, low = FLOOR + size * 0.45, high = ROOF - size * 0.45, edge = wall - size * 0.5 - 0.3;
    seeds.set([(((i * 0.618034) % 1) * 2 - 1) * edge, low + ((i * 0.414) % 1) * (high - low), size, (i * 0.7548) % 1], i * 4);
  }
  puffs.geometry.setAttribute('aPuff', new InstancedBufferAttribute(seeds, 4));
  puffs.frustumCulled = false; puffs.renderOrder = 3; puffs.visible = false;
  kit.track(puffs); scene.add(puffs);

  // --- The helmet, opened: it lifts, and its parts come out from under it.
  const show = group();
  show.position.set(0, SHOW_Y, 0);
  const rowsOf = upright ? [[0, 1], [2, 3, 4]] : [[0, 1, 2, 3, 4]], PW = upright ? 9.6 : 21, PH = upright ? 11.6 : 9.4, hatY = upright ? 2.2 : 0.75;
  show.add(kit.model([[at(extrude(roundRect(PW, PH, 0.9, 8), 0.4, 0.06), [0, 0, -1.6]), WHITE]]));
  const hat = kit.model(helmet(c.hue)); show.add(hat);
  const pieces = PARTS.map((p) => ({ ...p, mesh: new Mesh(kit.track(solid(...p.make())), kit.mat(WHITE)) }));
  rowsOf.forEach((row, j) => {
    const k = upright ? [0.94, 0.72][j] : 0.98, gap = upright ? 0.35 : 1.1, full = row.reduce((n, i) => n + pieces[i].wide * k, 0) + gap * (row.length - 1);
    let x = -full / 2;
    for (const i of row) {
      const w = pieces[i].wide * k, y = upright ? [-0.6, -3.6][j] : -1.85;
      Object.assign(pieces[i], { home: new Vector3(x + w / 2, y, 0.4), k });
      pieces[i].name = kit.label(pieces[i].name, x + w / 2, SHOW_Y + y - (upright ? [1.6, 1.2][j] : 1.65), 1, { size: upright ? 0.4 : 0.52, wrap: upright ? 2.7 : 9 });
      x += w + gap;
      show.add(pieces[i].mesh);
    }
  });

  // --- What the camera shows.
  const rig = makeFrameCamera({ pitch: [0.09, 0.09], fov: 26 });
  const DASH = corners(BOARD.x - BOARD.w / 2, BOARD.y - BOARD.h / 2, BOARD.x + BOARD.w / 2, BOARD.y + BOARD.h / 2, 0.5), TOP = [MAST_X - 0.9, MAST_TOP + 0.4, 0.5];
  const VIEW = {
    whole: [...DASH, TOP, [-5.4, FLOOR - 0.2, 0], [5.4, FLOOR - 0.2, 0]], sense: corners(-5.3, upright ? CALL.y - CALL.h / 2 - 2.4 : FLOOR - 0.1, 5.2, -1.2, 1), surface: [...DASH, TOP, [MAST_X, SURFACE_Y - 1.4, 0.5]],
    inside: corners(-PW / 2, SHOW_Y - PH / 2, PW / 2, SHOW_Y + PH / 2, -1.4),
  };
  rig.fit(VIEW.whole);

  let mode = 'rest', T = 0, step = 0, followed = null, gas = 0, gasGoal = 0, gasFor = 0, next = 2, redrawIn = 0, opened = false;
  const once = (n, when, fn) => { if (step === n && T > when) { step++; fn(); } };
  const begin = (name) => {
    mode = name; T = 0; step = 0; followed = null;
    call.mesh.visible = false; sensed.fill(0);
    nodes.concat(beads, air).forEach((m) => { m.visible = false; });
    if (name !== 'gas') gasGoal = 0;
    if (crew[1].visible) { crew[1].position.x = TWO_X; cards[1].on = 1; } // a second miner who was still walking has arrived
    show.visible = name === 'inside' || show.visible;
  };
  const parts = kit.parts({
    sense() { begin('sense'); crew[1].visible = false; cards[1].on = 0; call.mesh.visible = true; call.redraw(); rig.fit(VIEW.sense); },
    radio() { begin('radio'); packets.forEach((p) => { p.t = 1; }); rig.fit(corners(ONE_X - 3, FLOOR, ONE_X + 3, -1)); },
    gas() { begin('gas'); gasGoal = 1; gasFor = 0; rig.fit(small && !upright ? VIEW.sense : VIEW.whole); },
    add() { begin('add'); crew[1].visible = true; crew[1].position.x = wall + 1.6; cards[1].on = 0; cards[1].gas = 0; packets.forEach((p) => { p.t = 1; }); rig.fit(small && !upright ? VIEW.sense : VIEW.whole); },
    inside() { begin('inside'); opened = true; rig.fit(VIEW.inside); },
  });
  show.visible = false; pieces.forEach((p) => { p.name.visible = false; });
  const spot = new Vector3();

  return {
    scene, camera: rig.camera, parts,
    onPointerDown(ray) {
      if (mode === 'inside') { if (ray.intersectObject(show, true)[0]) parts.pick('inside'); return; }
      const hit = ray.intersectObjects([...crew, dash.mesh, call.mesh, tunnel, ...names], false).find((h) => h.object.visible)?.object;
      if (hit) parts.pick(crew.includes(hit) ? 'inside' : hit === tunnel ? 'gas' : hit === call.mesh ? 'sense' : 'radio');
    },
    hud() {
      if (mode === 'sense') return { hint: 'The Arduino reads all three.' };
      if (mode === 'radio') return { hint: T < 0.5 ? 'The helmet sends its readings.' : T < 1.35 ? 'Up through the rock.' : T < 2.9 ? null : 'And onto the dashboard.' }; // (none while the surface passes behind it)
      if (mode === 'gas') return { hint: gasGoal ? (cards[0].gas > 0.5 ? 'The dashboard shows an alert.' : 'Gas is coming in.') : 'The air is clearing.' };
      if (mode === 'add') return { hint: cards[1].on ? 'Its first reading arrived, so it has a card.' : 'A second helmet comes into the tunnel.' };
      if (mode === 'inside') return { hint: 'A drawing of the parts. Tap it to open it again.' };
      return { hint: 'Pick a part below, or tap the miner. The lines are drawn, not real readings.' };
    },
    update(dt, t, io) {
      T += dt; clock = t;
      // --- What each part does as it goes along.
      if (mode === 'sense') {
        nodes.forEach((m, i) => {
          const k = (T - 0.2 - i * 0.5) / 0.3, on = clamp((T - 0.75 - i * 0.5) / 0.6);
          m.visible = k > 0; m.scale.setScalar(max(0.01, pop(k)));
          sensed[i] = on;
          const ring = ((T - i * 0.5) % 1.6) / 1.2, a = air[i];
          a.visible = T > i * 0.5 && ring < 1;
          if (a.visible) { a.position.copy(m.position); a.scale.setScalar(max(0.05, i === 2 ? 0.2 + ring * 0.7 : 0.9 * (1 - ring) + 0.15)); a.material.opacity = i === 2 ? 1 - ring : ring; } // air goes in, a pulse goes out
        });
        beads.forEach((m, j) => {
          const i = j % 3, s = T - 0.35 - i * 0.5 - Math.floor(j / 3) * 0.45, k = (s % 1.35) / 0.7;
          m.visible = s > 0 && k < 1;
          if (m.visible) { m.position.copy(nodes[i].position).lerp(spot.set(CALL.x - CALL.w / 2 + (upright ? 0 : 0.15), CALL.y + CALL.h * (1 / 3 - i / 3), 1.7), smooth(k)); m.position.y += sin(k * PI) * 0.35; }
        });
      } else if (mode === 'radio') {
        once(0, 0.45, () => { followed = send(0, 2.1); ping(pointAt(followed, spot)); });
        if (followed) {
          pointAt(followed, spot);
          if (followed.t < 0.74) rig.fit(corners(spot.x - 3.2, spot.y - 2.4, spot.x + 3.2, spot.y + 2.4));
          else once(1, 0, () => rig.fit(VIEW.surface));
        }
        once(2, 5.2, () => rig.fit(VIEW.whole));
      } else if (mode === 'gas') {
        gasFor += dt;
        if (gasFor > 6) gasGoal = 0;
        if (small && !upright) once(0, 1.5, () => rig.fit(VIEW.surface));
      } else if (mode === 'add') {
        const k = clamp(T / 1.15);
        crew[1].position.x = wall + 1.6 + (TWO_X - wall - 1.6) * smooth(k);
        crew[1].rotation.y = k < 1 ? -1.25 : crew[1].rotation.y;
        once(0, 1.2, () => { const p = send(1, 1); if (p) ping(pointAt(p, spot)); });
        if (small && !upright) once(1, 1.5, () => rig.fit(VIEW.surface));
      }

      // --- The air, and what the cards say about it.
      gas += Math.sign(gasGoal - gas) * min(Math.abs(gasGoal - gas), dt * (gasGoal ? 0.85 : 0.6));
      gasUni.uGas.value = gas; gasUni.uTime.value = t; puffs.visible = gas > 0.01;
      cards[0].gas = clamp((gas - 0.55) * 4); cards[1].gas = clamp((gas - 0.35) * 4);
      cards.forEach((k) => { k.flash = max(0, k.flash - dt * 1.6); if (k.on > 0) k.on = min(1, k.on + dt * 3); });

      // --- Readings keep going up by themselves.
      if ((next -= dt) <= 0) {
        next = 2.6;
        if (mode !== 'inside' && mode !== 'sense' && !(mode === 'radio' && T < 3.4) && !(mode === 'add' && T < 2.4)) crew.forEach((m, i) => { if (m.visible) send(i, 1.7 + i * 0.25); });
      }
      for (const p of packets) {
        p.g.visible = p.t < 1 && show.visible === false;
        if (p.t >= 1) continue;
        const before = p.t;
        p.t = min(1, p.t + dt * p.speed);
        pointAt(p, p.g.position); p.g.scale.setScalar((p === followed ? 1.35 : 1) * (1 + sin(t * 9) * 0.12)); p.g.quaternion.copy(rig.camera.quaternion);
        if (before < 0.75 && p.t >= 0.75) { ping(radio2); ping(radio2, 0.25); }
        if (p.t >= 1) { const k = cards[p.who]; if (crew[p.who].visible) { k.on = max(k.on, 0.05); k.flash = 1; } if (p === followed) followed = null; }
      }
      for (const m of pings) {
        const k = m.userData.t = min(1, m.userData.t + dt * 1.3);
        m.visible = k > 0 && k < 1; m.scale.setScalar(0.4 + max(0, k) * 1.5); m.material.opacity = 1 - max(0, k); m.quaternion.copy(rig.camera.quaternion);
      }
      crew.forEach((m, i) => {
        const walking = i && mode === 'add' && T < 1.15;
        m.position.y = FLOOR + 0.2 + (walking ? Math.abs(sin(T * 13)) * 0.16 : 0);
        if (!walking) m.rotation.y += ((i ? -0.45 : 0.45) + sin(t * 0.7 + i * 2) * 0.12 - m.rotation.y) * min(1, dt * 7);
      });

      const bare = mode === 'sense' ? 0.001 : 1; // no stones behind the words when this close
      for (const m of stones) m.scale.setScalar(m.scale.x + (bare * m.userData.size - m.scale.x) * min(1, dt * 8));

      // --- The helmet opening.
      if (opened && mode !== 'inside' && T > 1.2) opened = show.visible = false;
      names.forEach((m) => { m.visible = mode !== 'sense'; });
      if (show.visible) {
        const open = mode === 'inside' ? pop((T - 0.55) / 0.5) : 1;
        hat.position.y = (upright ? 0.4 : -0.6) + (hatY - (upright ? 0.4 : -0.6)) * open;
        hat.rotation.set(0.12 - open * 0.2, sin(t * 0.6) * 0.4, 0); hat.scale.setScalar(upright ? 1.55 : 1.65);
        pieces.forEach((p, i) => {
          const k = mode === 'inside' ? (T - 0.75 - i * 0.17) / 0.45 : 1, e = smooth(k);
          p.mesh.visible = k > 0;
          p.mesh.position.set(p.home.x * e, hat.position.y + (p.home.y - hat.position.y) * e + sin(t * 1.5 + i) * 0.05, p.home.z + sin(clamp(k) * PI) * 1.2);
          p.mesh.scale.setScalar(max(0.01, p.k * pop(k)));
          p.mesh.rotation.set(0.12, sin(t * 0.8 + i * 1.1) * 0.35 + (1 - e) * 4, 0);
          p.name.visible = k > 0.8;
        });
      } else pieces.forEach((p) => { p.name.visible = false; });

      if ((redrawIn -= dt) <= 0 && !(mode === 'inside' && T > 1)) {
        redrawIn = cards.some((k) => k.flash > 0 || (k.on > 0 && k.on < 1)) ? 0.03 : 0.08;
        dash.redraw(); if (mode === 'sense') call.redraw();
      }
      rig.update(io, dt);
      kit.finish(rig.camera);
    },
    dispose: kit.dispose,
  };
}
