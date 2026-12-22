import { CircleGeometry, Color, CubicBezierCurve3, Group, InstancedBufferAttribute, InstancedMesh, Mesh, ShaderMaterial, TubeGeometry, Vector2, Vector3 } from 'three';
import { HUE, INK, SUNNY, WHITE, css, mix } from '../palette.js';
import { solid } from '../look/solid.js';
import { at, ball, box, cylinder, extrude, hoop, lathe, puck, roundRect } from '../look/forms.js';
import { bulb, camera } from '../look/models.js';
import { card, font, isUpright, pocketKit } from './common.js';
import { corners, isSmall, makeFrameCamera } from './frame.js';

// IoT research: three kinds of source run into a two-stage machine and a device
// comes out with its record, every field in the colour of the source it came
// from. Beside it the two ratings, the way back from a rating to its evidence,
// and one dot for each device in the real dataset.
//
// The devices, fields and ratings are made up (the hint says so), the same ones
// as in the site's own recreation (src/site/demos/iot.js). 3,999 is real, read
// out of content.js's sentence.

const SOURCES = [{ name: 'App listings', one: 'App listing', color: HUE.capstone }, { name: 'Android apps', one: 'Android app', color: HUE.robot }, { name: 'Public sources', one: 'Public source', color: HUE.helmet }];
const FIELDS = ['Maker', 'Connects by', 'App may use', 'Traffic', 'Updates until', 'Password'], FROM = [0, 0, 1, 1, 2, 2];
// values: what each field says; said: the words in the source it was read from;
// checks: Traffic, Updates until and Password against the standard;
// attacks: [field, name], techniques in MITRE ATT&CK unless it is VULN. The names and what
// triggers them follow the real method: sniffing needs unencrypted traffic, the account ones a
// login that can be reached or a shared password.
const VULN = 'Published vulnerability';
const PRODUCTS = [{
  name: 'Door lock', values: ['Hallway Labs', 'Bluetooth and Wi-Fi', 'Bluetooth, location', 'Not encrypted', 'June 2028', 'Same on every device'],
  said: ['Made by Hallway Labs', 'Works over Bluetooth and Wi-Fi', 'Asks for Bluetooth and location', 'http://api.hallway.example', 'Security updates until June 2028', 'Default PIN is 0000'],
  checks: [false, true, false], attacks: [[0, VULN], [3, 'Network Sniffing'], [5, 'Valid Accounts']],
}, {
  name: 'Camera', values: ['Petwatch', 'Wi-Fi', 'camera, microphone', 'Encrypted', 'May 2026', 'Different on each device'],
  said: ['Made by Petwatch', 'Connects to Wi-Fi', 'Asks for camera and microphone', 'https://cloud.petwatch.example', 'Security updates until May 2026', 'Each camera has its own password'],
  checks: [true, true, true], attacks: [[0, VULN], [1, 'Brute Force']],
}, {
  name: 'Light bulb', values: ['Lumo', 'Zigbee and Bluetooth', 'Bluetooth', 'Encrypted', 'Not stated', ''],
  said: ['Made by Lumo', 'Works over Zigbee and Bluetooth', 'Asks for Bluetooth', 'https://home.lumo.example', 'No end date for updates is given', ''],
  checks: [true, false, null], attacks: [[0, VULN]],
}];
const CHECKS = ['Encrypts its traffic', 'Says how long it gets updates', 'No shared password'];
const DOTS = [93, 43]; // 93 x 43 = 3,999

const { PI, sin, cos, min, max } = Math;
const clamp = (x) => min(1, max(0, x)), smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const pop = (x) => { x = clamp(x) - 1; return 1 + 2.7 * x ** 3 + 1.7 * x ** 2; };

const lock = (hue) => [
  [at(extrude(roundRect(1.9, 1.75, 0.34), 0.9, 0.1), [0, 0.88, 0]), hue], [at(hoop(0.58, 0.16, PI), [0, 2.1, 0], [-PI / 2, 0, 0]), INK],
  ...[-0.58, 0.58].map((x) => [at(cylinder(0.16, 0.16, 0.5, 14), [x, 1.92, 0]), INK]), [at(extrude(roundRect(1.3, 1.24, 0.2), 0.1), [0, 0.86, 0.46]), INK],
  ...Array.from({ length: 9 }, (_, i) => [at(puck(0.12, 0.08, 0.03, 14), [((i % 3) - 1) * 0.38, 0.5 + Math.floor(i / 3) * 0.36, 0.52], [PI / 2, 0, 0]), i === 4 ? HUE.robot : WHITE]),
];
// What each kind of source looks like, about 2.3 tall and facing you.
const sheet = (hue) => [at(extrude(roundRect(2.5, 2.3, 0.26), 0.34, 0.05), [0, 1.15, 0]), hue];
const line = (x, y, w, h = 0.17, col = INK) => [at(extrude(roundRect(w, h, h / 2.1, 3), 0.08), [x + w / 2, y, 0.2]), col];
const FORMS = [
  (hue) => [sheet(hue), [at(extrude(roundRect(0.86, 0.86, 0.22), 0.12), [-0.62, 1.55, 0.2]), WHITE], line(0.08, 1.78, 0.9), line(0.08, 1.42, 0.6), line(-1.02, 0.78, 2), line(-1.02, 0.44, 1.5)],
  (hue) => [[at(extrude(roundRect(1.5, 2.4, 0.32), 0.36, 0.05), [0, 1.2, 0]), INK], [at(extrude(roundRect(1.22, 2.1, 0.2), 0.08), [0, 1.25, 0.18]), hue],
    ...[0, 1, 2, 3].map((i) => [at(extrude(roundRect(0.42, 0.42, 0.12), 0.08), [i % 2 ? 0.28 : -0.28, i < 2 ? 1.78 : 1.22, 0.24]), i === 2 ? INK : WHITE]), line(-0.4, 0.62, 0.8)],
  (hue) => [sheet(hue), [at(extrude(roundRect(2.5, 0.5, 0.2), 0.42), [0, 2.05, 0]), INK], ...[0, 1, 2].map((i) => [at(puck(0.09, 0.08, 0.02, 12), [-0.98 + i * 0.28, 2.05, 0.23], [PI / 2, 0, 0]), WHITE]), line(-0.95, 1.42, 1.9, 0.17, WHITE), line(-0.95, 1.06, 1.4), line(-0.95, 0.7, 1.7), line(-0.95, 0.34, 1.1)],
];
const spiky = () => [[ball(0.32, 16), INK], ...Array.from({ length: 11 }, (_, i) => {
  const y = 1 - (i + 0.5) / 5.5, a = i * 2.4, r = Math.sqrt(1 - y * y);
  return [at(at(cylinder(0.12, 0, 0.3, 8), [0, 0.42, 0]), [0, 0, 0], [0, a, Math.acos(y) * (r ? 1 : 0)]), HUE.pipeline];
})];
const stroke = (pts, w) => pts.slice(1).map((b, i) => { const a = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [at(extrude(roundRect(l + w, w, w / 2.1, 4), 0.16), [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0.14], [0, 0, Math.atan2(b[1] - a[1], b[0] - a[0])]), WHITE]; });
const badge = (hue, ...marks) => [[at(puck(0.52, 0.2, 0.05, 30), [0, 0, 0], [PI / 2, 0, 0]), hue], ...marks.flatMap((m) => stroke(m, 0.15))];

export function buildPipeline(ctx) {
  const kit = pocketKit('pipeline', ctx);
  const { scene, c, chapter } = kit;
  const figure = chapter.lines.join(' ').match(/\d[\d,]*\d/)[0];
  const upright = isUpright(), pitch = [0.3, 0.75], tilt = pitch[upright ? 1 : 0];
  const paint = kit.mat(WHITE), group = () => { const g = new Group(); scene.add(g); return g; };
  const rack = group(), works = group(), names = [], pipes = []; // the sources; the machine

  // Where everything stands: in a line on a wide screen, one below the other on
  // an upright phone, where the boards lie back to face you.
  const W = 8.4, H = upright ? 5.2 : 7, RW = upright ? 8.4 : 6.6, RH = upright ? 4 : 5.3, QW = upright ? 8.8 : 7.6, QH = 2.3;
  const P = upright
    ? { source: (i) => [(i - 1) * 3.35, 0.5, -9.8], machine: [-1.75, 0, -3.6], stand: [3.2, 0, -3.2], record: [-0.4, 2, 4.2], rating: [-0.4, 1.6, 11], quote: [0, 4.6, -0.4] }
    : { source: (i) => [-13, 0.5 + (2 - i) * 3.3, 0], machine: [-7.1, 0, 0], stand: [-2.9, 0, 0.6], record: [2.9, 4, -0.6], rating: [12.2, 4.85, -0.6], quote: [-6.7, 7.4, 1.4] };
  if (upright) { kit.slab(11.6, 27, 1.4).position.z = 2; kit.sunlight(0, 0, 1, 15); } else { kit.slab(33.6, 9, 1.6).position.x = 0.3; kit.sunlight(0, 2, 0, 18); }

  // --- The sources, each on its shelf, and the pipes from them to the machine.
  const pipe = (a, b, c1, c2) => new CubicBezierCurve3(...[a, c1, c2, b].map((p) => new Vector3(...p)));
  const [mx, , mz] = P.machine, mouth = [mx - 1.25, 3.5, mz];
  const sources = SOURCES.map((s, i) => {
    const [x, y, z] = P.source(i), mat = kit.mat(WHITE);
    const mesh = new Mesh(kit.track(solid(...FORMS[i](s.color))), mat);
    mesh.position.set(x, y, z);
    const shelf = kit.model([[at(box(3.2, 0.56, upright ? 1.9 : 1.3, 0.12), [x, y - 0.28, z]), INK]]);
    const name = kit.label(s.name, x, y - (upright ? 0.12 : 0.27), z + (upright ? 1 : 0.7), { size: 0.36, color: WHITE });
    const curve = upright ? pipe([x, 0.05, z + 1.1], mouth, [x, 0.1, z + 2.6], [mouth[0], 3.9, mouth[2] - 0.4]) : pipe([x + 1.6, y + 0.9, z], mouth, [x + 3.4, y + 0.9, z], [mouth[0], max(5, y + 0.9), z]);
    names.push(name); pipes.push(new Mesh(kit.track(new TubeGeometry(curve, 30, 0.13, 8)), kit.basic(c.deep)));
    rack.add(mesh, shelf, name, pipes[i]);
    return { ...s, mesh, mat, name, curve, y, off: false, dark: 0, hop: 0 };
  });
  if (!upright) rack.add(kit.model([-1.45, 1.45].map((x) => [at(box(0.24, 6.8, 0.3, 0.05), [P.source(0)[0] + x, 3.4, -0.5]), INK])));

  // --- The machine, in two stages, and the stand in front of its way out.
  const machine = kit.model([
    [at(box(5.5, 0.36, 3.2, 0.1), [0, 0.18, 0]), INK], ...[-1.32, 1.32].map((x) => [at(box(2.35, 2.3, 2.7, 0.26), [x, 1.5, 0]), WHITE]), [at(cylinder(0.75, 0.75, 0.5, 24), [0, 1.5, 0], [0, 0, PI / 2]), INK],
    [at(lathe([[0.36, 0], [0.42, 0], [0.92, 0.7], [0.92, 0.86], [0.78, 0.86], [0.32, 0.18], [0, 0.18]], 28), [-1.25, 2.6, 0]), INK], [at(puck(0.95, 0.2, 0.06), [2.52, 1.4, 0], [0, 0, PI / 2]), INK],
  ], ...P.machine);
  const stages = [-1.32, 1.32].map((x, i) => {
    names.push(kit.label(`Stage ${i + 1}`, mx + x, 1.85, mz + 1.5, { size: 0.42 }));
    const m = new Mesh(kit.geo(box(1.5, 0.3, 0.12, 0.05)), kit.basic(INK));
    m.position.set(x, 1.1, 1.36); machine.add(m);
    return m;
  });
  const [sx, , sz] = P.stand, TOP = 0.7;
  const stand = kit.model([[at(puck(1.45, TOP, 0.12), [0, TOP / 2, 0]), INK], [at(puck(1.2, 0.08, 0.03), [0, TOP + 0.03, 0]), c.hue]], sx, 0, sz);
  const forms = [lock(HUE.apt), camera(), bulb()].map((parts, i) => kit.track(solid(...parts.map(([g, col]) => [at(g, [0, 0, 0], [0, 0, 0], [1.12, 0.98, 0.9][i]), col]))));
  const device = new Mesh(forms[2], paint);
  works.add(machine, stand, device, ...names.slice(3));

  // --- Two boards: the record, and its rating.
  const text = (g, s, x, y, room, weight, px) => { g.font = font(weight, px); const w = g.measureText(s).width; if (w > room) g.font = font(weight, Math.floor((px * room) / w)); g.fillText(s, x, y); };
  const board = (w, h, pos, draw, back = WHITE) => {
    const g = group(), s = kit.screen(w - 0.3, Math.round((w - 0.3) * 100), Math.round((h - 0.3) * 100), draw);
    g.position.set(...pos); g.rotation.x = -tilt * (upright ? 1 : 0.6);
    s.mesh.position.z = 0.24;
    const frame = kit.model([[extrude(roundRect(w, h, 0.42, 8), 0.4, 0.06), back]]);
    g.add(frame, s.mesh);
    const place = (x, y, z = 0.3) => new Vector3(x, y, z).applyEuler(g.rotation).add(g.position);
    return { g, redraw: s.redraw, place, hit: [frame, s.mesh], show: 1, goal: 1 };
  };
  const HEAD = 1.12, ROW = (H - HEAD - 0.24) / 6, rowY = (i) => H / 2 - HEAD - ROW * (i + 0.5);
  const RHEAD = 1.12, RROW = (RH - RHEAD - 0.2) / 3, rateY = (j) => RH / 2 - RHEAD - RROW * (j + 0.5);
  let index = 2, rated = null, rows = [], lit = null, tally = '';
  const fill = FIELDS.map(() => 1), mark = FIELDS.map(() => 0), shown = [0, 0, 0];
  const product = () => PRODUCTS[index];
  const record = board(W, H, P.record, (g, w) => {
    g.fillStyle = css(INK);
    text(g, product().name, 22, 50, w * 0.6, 850, 54);
    g.textAlign = 'right'; text(g, 'made up', w - 24, 52, 200, 600, 32); g.textAlign = 'left';
    FIELDS.forEach((name, i) => {
      const h = ROW * 100, y = (HEAD - 0.15) * 100 + i * h, on = fill[i], value = product().values[i];
      g.globalAlpha = lit !== null && lit !== i ? 0.25 : 1;
      g.fillStyle = css(mix(WHITE, INK, 0.08));
      g.beginPath(); g.roundRect(4, y + 4, w - 8, h - 8, 18); g.fill();
      if (value && on > 0) { g.fillStyle = css(SOURCES[FROM[i]].color); g.beginPath(); g.roundRect(4, y + 4, max(36, (w - 8) * on), h - 8, 18); g.fill(); }
      g.fillStyle = css(INK);
      text(g, name, 28, y + h / 2 + 2, 210, 600, 33);
      if (on > 0.6) text(g, value || 'Unknown', 268, y + h / 2 + 2, w - 300, 800, 41);
      if (mark[i] || lit === i) { g.strokeStyle = css(INK); g.lineWidth = 9; g.beginPath(); g.roundRect(8, y + 8, w - 16, h - 16, 15); g.stroke(); }
      g.globalAlpha = 1;
    });
  });
  const rating = board(RW, RH, P.rating, (g, w) => {
    g.fillStyle = css(INK);
    text(g, rated === 'attacks' ? 'Known attacks' : 'The standard', 24, 52, w * 0.54, 850, 47);
    g.textAlign = 'right'; text(g, tally, w - 24, 54, w * 0.4, 700, 33); g.textAlign = 'left';
    rows.forEach((r, j) => {
      const h = RROW * 100, y = (RHEAD - 0.15) * 100 + (j + 0.5) * h, x = 152;
      g.globalAlpha = shown[j] * (lit !== null && lit !== r.field ? 0.25 : 1);
      if (lit === r.field) { g.strokeStyle = css(INK); g.lineWidth = 9; g.beginPath(); g.roundRect(8, y - h / 2 + 6, w - 16, h - 12, 18); g.stroke(); }
      if (r.note) { const k = upright ? 0.8 : 1; text(g, r.text, x, y - 20 * k, w - x - 26, 800, 42 * k); text(g, r.note, x, y + 27 * k, w - x - 26, 600, 30 * k); } else text(g, r.text, x, y + 2, w - x - 26, 750, 42);
      g.globalAlpha = 1;
    });
  });
  rating.show = rating.goal = 0;
  if (!upright) for (const [b, x, h] of [[record, W / 2 - 1, H], [rating, RW / 2 - 1, RH]]) b.g.add(kit.model([-x, x].map((k) => [at(box(0.32, 3, 0.32, 0.05), [k, -h / 2, -0.3]), INK])));
  // The words in the source a field was read from.
  let quoted = 0;
  const quote = board(QW, QH, P.quote, (g, w, h) => {
    card(g, w, h, 34, SOURCES[FROM[quoted]].color);
    g.fillStyle = css(INK);
    text(g, `${SOURCES[FROM[quoted]].one} says`, 30, 54, w - 60, 600, 36);
    text(g, product().said[quoted], 30, 132, w - 60, 850, 52);
  }, INK);
  quote.show = quote.goal = 0;

  // --- The marks on the rating: ticks, crosses, and spiked things for attacks.
  const MARKS = {
    yes: badge(deepGreen(), [[-0.22, 0], [-0.06, -0.17], [0.24, 0.17]]), no: badge(HUE.pipeline, [[-0.17, -0.17], [0.17, 0.17]], [[-0.17, 0.17], [0.17, -0.17]]),
    none: badge(mix(INK, WHITE, 0.45), [[-0.18, 0], [0.18, 0]]), attack: spiky(),
  };
  for (const k in MARKS) MARKS[k] = kit.track(solid(...MARKS[k]));
  const marks = [0, 1, 2].map((j) => { const m = new Mesh(MARKS.yes, paint); m.position.set(-RW / 2 + 0.92, rateY(j), 0.42); rating.g.add(m); return m; });

  // --- Links: thick lines that grow from one thing to another.
  const inkLine = kit.basic(INK), beadGeo = kit.geo(ball(0.2, 14));
  const links = [0, 1, 2].map(() => {
    const m = new Mesh(undefined, inkLine); m.visible = false; m.frustumCulled = false; scene.add(m);
    kit.track({ dispose: () => m.geometry.dispose() });
    return {
      m, curve: null,
      set(a, b, c1, c2) { this.curve = new CubicBezierCurve3(a, c1, c2, b); m.geometry.dispose(); m.geometry = new TubeGeometry(this.curve, 40, 0.085, 8); m.visible = false; },
      grow(k) { m.visible = k > 0; m.geometry.setDrawRange(0, Math.ceil(clamp(k) * 40) * 48); },
      hide() { m.visible = false; this.curve = null; },
    };
  });
  const runner = new Mesh(beadGeo, kit.mat(WHITE)); runner.scale.setScalar(1.3); runner.visible = false; scene.add(runner);
  const off = (v, x, y = 0) => v.clone().add(new Vector3(x, y, 0));
  // between a field and its line in the rating
  const linkRate = (l, i, j, back) => {
    const a = record.place(W / 2, rowY(i)), b = rating.place(upright ? RW / 2 : -RW / 2, rateY(j)), k = upright ? 0.95 : 1.1;
    const c1 = off(a, k), c2 = off(b, upright ? k : -k);
    if (back) l.set(b, a, c2, c1); else l.set(a, b, c1, c2);
  };

  // --- Beads in the pipes, and the details that fly from the machine to the record.
  const colours = sources.map((s) => kit.mat(s.color));
  const idle = Array.from({ length: 9 }, (_, i) => { const m = new Mesh(beadGeo, colours[i % 3]); rack.add(m); return m; });
  const burst = Array.from({ length: 15 }, (_, i) => { const m = new Mesh(beadGeo, colours[i % 3]); m.visible = false; m.scale.setScalar(1.5); scene.add(m); return m; });
  const chips = FIELDS.map((_, i) => { const m = new Mesh(kit.track(solid([box(0.85, 0.42, 0.2, 0.08), SOURCES[FROM[i]].color])), paint); m.visible = false; scene.add(m); return m; });

  // --- One dot for each device: a wall far above the room.
  const [cols, lines] = DOTS, GAP = 0.3, WW = cols * GAP + 1, WH = lines * GAP + 1, WY = 90;
  const wall = group();
  wall.position.set(0, WY, 0); wall.rotation.x = -tilt;
  const back = kit.model([[extrude(roundRect(WW, WH, 0.9, 8), 0.4, 0.06), INK]]);
  const uni = { uT: { value: 99 }, uTap: { value: new Vector2() }, uTapT: { value: 99 }, uA: { value: new Color(WHITE) }, uB: { value: new Color(SUNNY) } };
  const dots = new InstancedMesh(kit.track(new CircleGeometry(0.105, 12)), kit.track(new ShaderMaterial({
    uniforms: uni,
    vertexShader: /* glsl */`
      attribute vec3 aDot;  // where it belongs, and a number of its own
      uniform float uT, uTapT; uniform vec2 uTap; varying float vGlow;
      void main() {
        float wait = (aDot.x / ${WW.toFixed(1)} + 0.5) * 1.1 + aDot.z * 0.25;
        float k = clamp((uT - wait) / 0.7, 0.0, 1.0), e = 1.0 - pow(1.0 - k, 3.0);
        vec3 from = vec3((aDot.z - 0.5) * 9.0, -${(WH / 2 + 14).toFixed(1)}, 2.0);
        vec3 at = mix(from, vec3(aDot.xy, 0.3), e);
        at.z += sin(k * 3.1416) * 4.0;
        float ring = distance(aDot.xy, uTap) - uTapT * 13.0;
        float sweep = aDot.x + aDot.y * 0.4 - (mod(uT - 2.6, 6.0) * 14.0 - ${(WW / 2 + 6).toFixed(1)});
        vGlow = max(1.0 - k, max(exp(-ring * ring * 0.9) * step(uTapT, 4.0), exp(-sweep * sweep * 0.5) * step(2.6, uT)));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(at + position * step(0.001, k) * (1.0 + vGlow * 0.7), 1.0);
      }`,
    fragmentShader: 'uniform vec3 uA, uB; varying float vGlow; void main() { gl_FragColor = vec4(mix(uA, uB, clamp(vGlow, 0.0, 1.0)), 1.0);\n#include <colorspace_fragment>\n}',
  })), cols * lines);
  const spots = new Float32Array(cols * lines * 3);
  for (let i = 0; i < cols * lines; i++) spots.set([((i % cols) - (cols - 1) / 2) * GAP, ((lines - 1) / 2 - Math.floor(i / cols)) * GAP, (i * 0.618034) % 1], i * 3);
  dots.geometry.setAttribute('aDot', new InstancedBufferAttribute(spots, 3));
  dots.frustumCulled = false;
  kit.track(dots);
  wall.add(back, dots);
  const count = kit.label(`${figure} devices`, 0, WY + cos(tilt) * (WH / 2 + 1.6), -sin(tilt) * (WH / 2 + 1.6), { size: upright ? 2.2 : 1.5 });

  // --- What the camera shows.
  const rig = makeFrameCamera({ pitch, fov: 24 });
  const edges = (b, w, h, more = 0) => [[-w / 2 - more, h / 2], [w / 2 + more, h / 2], [-w / 2 - more, -h / 2], [w / 2 + more, -h / 2]].map(([x, y]) => b.place(x, y, 0).toArray());
  const small = isSmall();
  const RACK = upright ? [[-5, 3, -9.8], [5, 3, -9.8]] : corners(-14.7, 0, -11.4, 9.6);
  const MACHINE = upright ? corners(-4.6, 0, 4.7, 0, -1.6) : corners(-10, 0, -1.5, 4.5), RECORD = edges(record, W, H);
  const FRONT = 5.4; // how far the sources come forward on a phone when the machine steps aside
  const VIEW = {
    rest: [...RACK, ...RECORD, ...(upright ? [] : [[sx, 0, sz + 1.6]])], near: [[-5, 3, FRONT - 9.8], [5, 3, FRONT - 9.8], ...RECORD], make: [...RACK, ...MACHINE], result: [...corners(sx - 1.5, 0, sx, upright ? 3.2 : 4, sz), ...RECORD, ...(upright ? [[mx, 3.7, mz]] : [])],
    rate: [...RECORD, ...edges(rating, RW, RH, upright ? 0.8 : 0)], whole: [...RACK, ...RECORD, ...edges(rating, RW, RH), ...edges(quote, QW, QH)],
    proof: [...RACK, ...edges(quote, QW, QH), ...(upright ? RECORD : edges(record, W, H).filter((_, i) => i % 2 === 0))],
    all: [...[[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([x, y]) => new Vector3((x * WW) / 2, (y * WH) / 2, 0).applyEuler(wall.rotation).add(wall.position).toArray()), [0, count.position.y + 1.1, count.position.z]],
  };
  rig.fit(VIEW.rest, !upright);

  // --- What is going on: a part, and the seconds since it began.
  let mode = 'rest', T = 0, step = 0, chain = 0, wanted = null, turn = 0, lost = -1;
  const place = () => { device.position.set(sx, TOP + 0.06, sz); device.scale.setScalar(1); };
  const begin = (name) => {
    mode = name; T = 0; step = 0; lit = null;
    burst.concat(chips).forEach((m) => { m.visible = false; });
    links.forEach((l) => l.hide());
    mark.fill(0); quote.goal = 0; runner.visible = false;
    stages.forEach((m) => m.material.color.set(INK));
    machine.scale.setScalar(1);
    device.geometry = forms[index]; place();
    if (name !== 'source' && name !== 'collect') { sources.forEach((s) => { s.off = false; }); fill.fill(1); }
    if (name !== 'all') uni.uT.value = 99;
  };
  const rate = (kind) => {
    rated = kind; tally = '';
    const p = product();
    rows = kind === 'standard' ? CHECKS.map((t, j) => ({ field: 3 + j, text: t, kind: p.checks[j] === null ? 'none' : p.checks[j] ? 'yes' : 'no' }))
      : p.attacks.map(([field, t]) => ({ field, text: t, kind: 'attack', note: t === VULN ? 'looked up by maker' : 'MITRE ATT&CK technique' }));
    marks.forEach((m, j) => { m.visible = false; m.rotation.z = 0; if (rows[j]) m.geometry = MARKS[rows[j].kind]; });
    shown.fill(0); rating.goal = 1;
  };
  const total = () => (rated === 'standard' ? `passes ${rows.filter((r) => r.kind === 'yes').length} of 3` : '');
  const compare = (kind) => { begin(kind); rate(kind); rating.show = 0; rig.fit(VIEW.rate); record.redraw(); rating.redraw(); };
  const toggle = (i) => { sources[i].off = !sources[i].off; sources[i].hop = 1; };

  const parts = kit.parts({
    collect() {
      begin('collect'); index = (index + 1) % PRODUCTS.length; rating.goal = 0;
      sources.forEach((s) => { s.off = false; }); fill.fill(0);
      record.redraw(); rig.fit(small ? VIEW.make : VIEW.rest);
    },
    source() {
      begin('source'); rating.goal = 0;
      if (wanted === null) { // the next one goes, the rest come back
        lost = (lost + 1) % 3;
        sources.forEach((s, i) => { if (s.off !== (i === lost)) toggle(i); });
      } else { toggle(wanted); if (sources[wanted].off) lost = wanted; }
      wanted = null;
      record.redraw(); rig.fit(upright ? VIEW.near : VIEW.rest);
    },
    standard: () => compare('standard'),
    attacks: () => compare('attacks'),
    trace() {
      const had = rated && rating.goal ? rated : 'standard';
      begin('trace'); rate(had);
      const open = rows.map((r, j) => j).filter((j) => product().values[rows[j].field]);
      if (wanted !== null && open.includes(wanted)) chain = wanted;
      else if (wanted === null) { const from = open.indexOf(chain); chain = open[(from + 1) % open.length]; } else chain = open[0];
      wanted = null;
      shown.fill(1); tally = total(); rating.show = max(rating.show, 0.6);
      marks.forEach((m, j) => { m.visible = !!rows[j]; });
      const r = rows[chain], src = sources[FROM[r.field]], s = src.mesh.position;
      quoted = r.field; quote.show = 0; quote.redraw();
      linkRate(links[0], r.field, chain, true);
      const a = record.place(-W / 2, rowY(r.field));
      if (upright) {
        const b = quote.place(-QW / 2 + 0.7, -QH / 2), t = quote.place((s.x > 0 ? 1 : s.x < 0 ? -1 : 0) * 3, QH / 2);
        links[1].set(a, b, off(a, -0.9), off(b, -0.9, -0.6));
        links[2].set(t, new Vector3(s.x, 0.3, s.z + 1.1), off(t, 0, 0.6), new Vector3(s.x, 0.4, s.z + 2));
      } else {
        const b = quote.place(QW / 2, 0), t = quote.place(-QW / 2, 0), e = new Vector3(s.x + 1.3, s.y + 1.4, 0.3);
        links[1].set(a, b, off(a, -1.2), off(b, 1.2));
        links[2].set(t, e, off(t, -0.8), off(e, 0.9));
      }
      rating.redraw(); record.redraw(); rig.fit(small ? VIEW.rate : VIEW.whole);
    },
    all() { begin('all'); uni.uT.value = -0.35; uni.uTapT.value = 99; wall.visible = count.visible = true; rig.fit(VIEW.all); record.redraw(); },
  });
  const once = (n, when, fn) => { if (step === n && T > when) { step++; fn(); } };
  const _v = new Vector3();
  rating.g.visible = quote.g.visible = wall.visible = count.visible = false;
  place();

  return {
    scene, camera: rig.camera, parts,
    onPointerDown(ray) {
      if (mode === 'all') {
        const hit = ray.intersectObject(back)[0];
        if (hit) { wall.worldToLocal(_v.copy(hit.point)); uni.uTap.value.set(_v.x, _v.y); uni.uTapT.value = 0; }
        return;
      }
      const all = [...sources.flatMap((s) => [s.mesh, s.name]), machine, stand, device, ...record.hit, ...(rating.goal ? rating.hit : [])];
      const hit = ray.intersectObjects(all, false)[0];
      if (!hit) return;
      const src = sources.findIndex((s) => s.mesh === hit.object || s.name === hit.object);
      if (src >= 0) { wanted = src; parts.pick('source'); return; }
      const inside = (b) => b.g.worldToLocal(_v.copy(hit.point)).y;
      if (record.hit.includes(hit.object)) {
        const i = Math.floor((H / 2 - HEAD - inside(record)) / ROW), j = rating.goal ? rows.findIndex((r) => r.field === i) : i - 3;
        if (mode === 'source' && FROM[i] !== undefined) { wanted = FROM[i]; parts.pick('source'); } else if (j >= 0) { wanted = j; parts.pick('trace'); }
      } else if (rating.hit.includes(hit.object)) {
        wanted = max(0, min(rows.length - 1, Math.floor((RH / 2 - RHEAD - inside(rating)) / RROW))); parts.pick('trace');
      } else parts.pick('collect');
    },
    hud() {
      if (mode === 'rest') return { hint: 'Pick a part below, or tap a source. The device and its details are made up.' };
      if (mode === 'collect') return { hint: T < 1.2 ? 'Reading the sources.' : 'Each colour shows which source a detail came from.' };
      if (mode === 'source') return { hint: sources.some((s) => s.off) ? 'What it gave is gone. Tap an empty line to bring it back.' : 'Every source is back. Tap one to remove it.' };
      if (mode === 'standard') return { hint: 'A sample rating. Tap a line to see where it came from.' };
      if (mode === 'attacks') return { hint: 'A sample rating. The attack techniques are real ones.' };
      if (mode === 'trace') return { hint: 'From the rating back to its source.' };
      return { hint: 'Tap the dots.' };
    },
    update(dt, t, io) {
      T += dt;
      let redo = false, reRate = false;
      if (mode === 'collect') {
        burst.forEach((m, i) => {
          const k = (T - Math.floor(i / 3) * 0.09) / 0.55;
          m.visible = k > 0 && k < 1;
          if (m.visible) sources[i % 3].curve.getPoint(smooth(k), m.position);
        });
        stages[0].material.color.set(T > 0.4 && T < 0.85 ? SUNNY : T >= 0.85 ? HUE.robot : INK);
        stages[1].material.color.set(T > 0.8 && T < 1.2 ? SUNNY : T >= 1.2 ? HUE.robot : INK);
        const shake = T > 0.35 && T < 1.15 ? 1 : 0;
        machine.scale.set(1 + sin(t * 36) * 0.012 * shake, 1 + sin(t * 43) * 0.03 * shake, 1);
        const k = clamp((T - 1.05) / 0.4);
        device.geometry = forms[T < 0.3 ? (index + 2) % 3 : index];
        if (T < 0.3) device.scale.setScalar(max(0.001, 1 - T / 0.25));
        else { device.scale.setScalar(max(0.001, smooth(k * 1.4))); device.position.set(mx + 2.6 + (sx - mx - 2.6) * k, 0.5 + (TOP - 0.44) * k + sin(k * PI) * 1.6, mz + (sz - mz) * k); }
        once(0, 0.95, () => { if (small) rig.fit(VIEW.result); });
        chips.forEach((m, i) => {
          const q = (T - 1.15 - i * 0.15) / 0.4;
          m.visible = q > 0 && q < 1 && !!product().values[i];
          if (m.visible) { m.position.set(mx + 2.4, 1.6, mz + 1.2).lerp(record.place(-W / 2 + 0.6, rowY(i), 0.5), smooth(q)); m.position.y += sin(q * PI) * 1.2; m.rotation.z = sin(q * PI) * 0.6; }
          const f = smooth((T - 1.5 - i * 0.15) / 0.25);
          if (f !== fill[i]) { fill[i] = f; redo = true; }
        });
      } else if (mode === 'source') {
        FIELDS.forEach((_, i) => { const goal = sources[FROM[i]].off ? 0 : 1; if (fill[i] !== goal) { fill[i] += Math.sign(goal - fill[i]) * min(Math.abs(goal - fill[i]), dt * 2.6); redo = true; } });
        if (small && !upright) once(0, 0.8, () => rig.fit(VIEW.result));
      } else if (mode === 'standard' || mode === 'attacks') {
        rows.forEach((r, j) => {
          const s = 0.35 + j * 0.42;
          if (T > s && !links[j].curve) linkRate(links[j], r.field, j, mode === 'attacks');
          if (links[j].curve) links[j].grow((T - s) / 0.35);
          const k = clamp((T - s - (mode === 'attacks' ? -0.2 : 0.3)) / 0.3);
          marks[j].visible = k > 0; marks[j].scale.setScalar(max(0.01, pop(k)));
          if (mode === 'attacks') { marks[j].position.x = -RW / 2 + 0.92 + (1 - smooth(k)) * 5; marks[j].rotation.z = -k * 4; } else { marks[j].position.x = -RW / 2 + 0.92; marks[j].rotation.z = 0; }
          if (shown[j] !== k) { shown[j] = k; reRate = true; }
          if (!mark[r.field] && T > s + (mode === 'attacks' ? 0.35 : 0)) { mark[r.field] = 1; redo = true; }
        });
        once(0, 1.7, () => { tally = total(); reRate = true; });
      } else if (mode === 'trace') {
        const b = small ? 1.15 : 0.7;
        links[0].grow((T - 0.15) / 0.45); links[1].grow((T - b) / 0.45); links[2].grow((T - b - 0.75) / 0.4);
        once(0, 0.55, () => { lit = rows[chain].field; redo = reRate = true; });
        once(1, small ? 0.95 : 0.1, () => { if (small) rig.fit(VIEW.proof); });
        once(2, b + 0.4, () => { quote.goal = 1; });
        once(3, b + 1.1, () => { sources[FROM[lit]].hop = 1; });
        // then a bead keeps going back along it
        const k = ((T - b - 1.4) / 0.8) % 4;
        runner.visible = T > b + 1.4 && k < 3;
        if (runner.visible) links[Math.floor(k)].curve.getPoint(smooth(k % 1), runner.position);
      }
      if (mode === 'all') { uni.uT.value += dt; uni.uTapT.value += dt; } else if (wall.visible && T > 1.1) wall.visible = count.visible = false;
      if (redo) record.redraw();
      if (reRate) rating.redraw();
      for (const b of [rating, quote]) {
        b.show += Math.sign(b.goal - b.show) * min(Math.abs(b.goal - b.show), dt * 3.6);
        b.g.visible = b.show > 0.01; b.g.scale.setScalar(max(0.01, b.goal ? pop(b.show) : b.show));
      }
      if (mode !== 'attacks') marks.forEach((m) => { m.position.x = -RW / 2 + 0.92; if (mode === 'trace') m.scale.setScalar(1); });
      else marks.forEach((m) => { if (T > 1.5) m.rotation.z -= dt * 0.8; });

      sources.forEach((s, i) => {
        s.dark += ((s.off ? 1 : 0) - s.dark) * min(1, dt * 7);
        s.hop = max(0, s.hop - dt * 2.2);
        const seen = mode === 'trace' && T > 1.2 && lit !== null && FROM[lit] !== i ? 0.45 : 0;
        s.mat.uniforms.uColor.value.setScalar(1 - max(s.dark * 0.74, seen));
        s.mesh.position.y = s.y + sin(s.hop * PI) * 0.5;
        s.mesh.scale.setScalar(1 - s.dark * 0.12);
      });
      idle.forEach((m, i) => {
        const s = sources[i % 3];
        m.visible = !s.off && mode !== 'collect' && mode !== 'trace' && !(upright && mode === 'source');
        if (m.visible) s.curve.getPoint((t * 0.16 + Math.floor(i / 3) / 3 + (i % 3) * 0.12) % 1, m.position);
      });
      // on an upright phone they make room for the two boards, and their names for the quote
      if (upright) {
        const k = min(1, dt * 6), up = mode === 'standard' || mode === 'attacks' || (mode === 'trace' && T < 0.95);
        works.position.x += ((mode === 'source' ? 16 : 0) - works.position.x) * k;
        works.position.z += ((up ? -16 : 0) - works.position.z) * k;
        rack.position.z += ((up ? -16 : mode === 'source' ? FRONT : mode === 'collect' && step ? -8 : 0) - rack.position.z) * k;
        pipes.forEach((m) => { m.visible = mode !== 'source'; });
        names.forEach((m) => { m.visible = !quote.goal; });
      }
      turn += dt;
      device.rotation.y = sin(turn * 0.8) * 0.45;
      rig.update(io, dt);
      kit.finish(rig.camera);
    },
    dispose: kit.dispose,
  };
}
// Dark enough for a white tick to show.
function deepGreen() { return mix(HUE.robot, INK, 0.45); }
