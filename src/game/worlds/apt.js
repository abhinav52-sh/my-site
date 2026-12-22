import { Color, Group, InstancedMesh, MathUtils, Matrix4, Mesh, Vector3 } from 'three';
import { HUE, INK, WHITE, css, mix } from '../palette.js';
import { solid } from '../look/solid.js';
import { at, ball, box, cylinder, extrude, hoop, puck } from '../look/forms.js';
import { card, font, isUpright, makeStageCamera, pocketKit } from './common.js';
import { SHAP_FEATURES } from './thesisData.js';

// Thesis: five exhibits on one board, one per button.
//   learn    two clients, as in the hardest test: one holds only network
//            records, the other only computer logs. Copies of the shared part
//            fly to the server, are averaged (yellow and blue make green) and
//            come back. The records never leave their fence.
//   private  the same thing twice: with the last layers shared, and kept.
//   detect   records run through the model, which reads both sources.
//   fresh    200 dots, sorted the way the thesis measured it: 62 of 100 caught.
//   why      what its answers rest on, before the fix and after.
//
// The records, the motion and the seesaw are an illustration (the hints say
// so). The two scores, 62 of 100 and the SHAP figures are from the thesis.

const { sin, PI, min, max, floor } = Math;
const ramp = MathUtils.smoothstep, over = (k) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2; // a little past, then back
const OWN = [HUE.helmet, HUE.capstone], BOTH = HUE.robot, THREAT = HUE.pipeline;
const SCORES = [0.7894, 0.9657];
const TICK = [[-0.5, 0.02], [-0.16, -0.34], [0.52, 0.36], [0.34, 0.54], [-0.16, 0.02], [-0.33, 0.2]];
// What each source looks like to the model, in turn: [traffic is odd, logs are odd].
const CASES = [[1, 0], [0, 0], [0, 1], [0, 0]];

export function buildApt(ctx) {
  const kit = pocketKit('apt', ctx);
  const { scene, c } = kit;
  const upright = isUpright(), short = !upright && window.innerHeight < 500;
  const by = (wide, tall) => (upright ? tall : wide);
  kit.slab(by(22.5, 12), by(8, 9), 1.6);
  kit.sunlight(0, 3, 0, 14);
  const rgb = (n) => new Color(n), own = OWN.map(rgb), both = rgb(BOTH), white = rgb(WHITE);
  const put = (geo, mat, x = 0, y = 0, z = 0) => { const m = new Mesh(geo, mat); m.position.set(x, y, z); scene.add(m); return m; };
  const tint = (mat, a, b, k) => mat.uniforms.uColor.value.lerpColors(a, b, k);
  const paint = kit.mat(WHITE), tones = OWN.map((n) => kit.mat(n)), ink = kit.mat(INK), hot = kit.mat(THREAT);

  // One exhibit: everything `make` adds to the scene, shown and hidden together.
  const sets = {};
  const exhibit = (id, make) => {
    const n = scene.children.length, group = new Group();
    const set = { ...make(), group, k: 0, t: 0 };
    group.add(...scene.children.slice(n));
    group.visible = false;
    scene.add(group);
    sets[id] = set;
  };

  const cubeGeo = kit.track(solid([box(0.86, 0.86, 0.86, 0.13), WHITE], [at(box(0.5, 0.12, 0.1, 0.02), [0, 0.13, 0.42]), INK], [at(box(0.5, 0.12, 0.1, 0.02), [0, -0.13, 0.42]), INK]));
  const sheetGeo = kit.track(solid([box(0.78, 1.02, 0.2, 0.05), WHITE], ...[0.26, 0.04, -0.18].map((y, i) => [at(box([0.5, 0.36, 0.46][i], 0.09, 0.08, 0.01), [[0, -0.07, -0.02][i], y, 0.09]), INK])));
  const kinds = [cubeGeo, sheetGeo];

  // --- Two copies of the model, a server, and what travels between them.
  const baseGeo = kit.geo(box(2.2, 0.72, 1.4, 0.16)), headGeo = kit.geo(at(box(1.5, 0.62, 1.1, 0.14), [0, 0.72, 0])), standGeo = kit.geo(at(puck(0.95, 0.24, 0.06), [0, -0.5, 0]));
  const serverParts = () => [[box(2.6, 0.7, 1.5, 0.16), WHITE], [at(box(3, 0.32, 1.8, 0.12), [0, -0.54, 0]), INK], ...[-0.85, -0.5].map((x) => [at(puck(0.1, 0.1, 0.02, 12), [x, 0, 0.75], [PI / 2, 0, 0]), INK]), [at(box(0.9, 0.12, 0.1, 0.02), [0.6, 0, 0.74]), INK]];
  const lockParts = () => [[at(box(0.56, 0.46, 0.24, 0.07), [0, 0, 0]), INK], [at(hoop(0.18, 0.06, PI), [0, 0.22, 0], [-PI / 2, 0, 0]), INK], [at(puck(0.07, 0.06, 0.01, 10), [0, 0, 0.13], [PI / 2, 0, 0]), WHITE]];
  const PERIOD = 4.8;
  const federation = (spots, top, size, { all = false, lock = false } = {}) => {
    const server = kit.model(serverParts(), ...top, 0, size * 1.1);
    const meet = new Vector3(top[0], top[1] - 1.35 * size, top[2]);
    const lines = [];
    const clients = spots.map((p, i) => {
      const home = new Vector3(...p), mats = [0, 1, 2, 3].map(() => kit.mat(WHITE));
      put(standGeo, ink, ...p).scale.setScalar(size);
      const make = (geo, mat) => { const m = put(geo, mat, ...p); m.scale.setScalar(size); return m; };
      make(baseGeo, mats[0]); make(headGeo, mats[1]);
      const copies = [make(baseGeo, mats[2]), ...(all ? [make(headGeo, mats[3])] : [])];
      if (lock) kit.model(lockParts(), p[0], p[1] + 0.72 * size, p[2] + 0.72 * size, 0, size);
      lines.push(home.clone().add(new Vector3(0, 1.3 * size, 0)), meet.clone());
      return { i, home, mats, copies };
    });
    kit.lines(lines, INK, { dash: 0.2, opacity: 0.45 });
    return (t) => {
      const run = max(0, t), u = run % PERIOD, first = run < PERIOD;
      const train = ramp(u, 0.05, 0.5), blend = ramp(u, 1.45, 1.8), out = ramp(u, 0.5, 1.45) - ramp(u, 1.95, 2.85), landed = ramp(u, 2.75, 3);
      server.scale.setScalar(size * 1.1 * (1 + 0.14 * sin(PI * blend)));
      for (const { i, home, mats, copies } of clients) {
        const before = first ? white : both;
        const settle = (mat, from) => { if (landed > 0) tint(mat, own[i], both, landed); else tint(mat, from, own[i], train); };
        settle(mats[0], before);
        if (all) settle(mats[1], first ? own[i] : both); else tint(mats[1], own[i], own[i], 0);
        for (const m of copies) {
          m.visible = t > 0 && u > 0.5 && u < 2.9;
          m.position.lerpVectors(home, meet, out);
          m.position.x += (i ? 1 : -1) * 0.9 * size * (1 - blend) * ramp(out, 0.6, 1);
          m.position.z += sin(PI * out) * 1.1;
          m.scale.setScalar(size * (1.02 - out * 0.3));
        }
        tint(mats[2], own[i], both, blend); tint(mats[3], own[i], both, blend);
      }
    };
  };

  const post = kit.geo(at(box(0.17, 0.8, 0.17, 0.04), [0, 0.4, 0])), rail = kit.geo(box(1, 0.13, 0.09, 0.03));
  const pen = (x, y, z, w, d) => {
    for (const a of [-1, 1]) for (const b of [-1, 1]) put(post, ink, x + (a * w) / 2, y, z + (b * d) / 2);
    for (const s of [-1, 1]) {
      put(rail, ink, x, y + 0.42, z + (s * d) / 2).scale.x = w;
      const m = put(rail, ink, x + (s * w) / 2, y + 0.42, z); m.scale.x = d; m.rotation.y = PI / 2;
    }
  };

  // --- Learn together.
  exhibit('learn', () => {
    const spots = by([[-4.6, 1.5, 0], [4.6, 1.5, 0]], [[-2.9, 3.9, -2], [2.9, 3.9, -2]]);
    const move = federation(spots, [0, by(6.7, 9.3), by(0, -2)], by(1.1, 1));
    kit.label('Server', 0, by(8.1, 10.6), 0, { size: 0.56 });
    if (upright) for (const [x, y, z] of spots) put(kit.geo(at(cylinder(0.4, 0.4, y - 0.6, 16), [0, (y - 0.6) / 2, 0])), ink, x, 0, z);
    const pieces = spots.flatMap(([sx], i) => {
      const x = by(sx + (i ? 3.5 : -3.5), sx), z = by(0.3, 1.8);
      pen(x, 0, z, 3.1, 2.4);
      kit.label(['Network records', 'Computer logs'][i], x, by(2.9, 2.5), z, { size: by(0.54, 0.46), button: upright }); // a sign on the post
      return [[-0.95, -0.5], [0.05, -0.6], [1, -0.45], [-0.5, 0.45], [0.55, 0.5]].map(([a, b], k) => ({ m: put(kinds[i], tones[i], x + a, 0.55, z + b), k }));
    });
    let shake = 0;
    return {
      hint: 'Copies of the shared part travel. The records stay behind their fence.',
      tap(ray) { if (ray.intersectObjects(pieces.map((p) => p.m))[0]) { shake = 1; return true; } return false; },
      start() { shake = 0; },
      update(dt, t) {
        shake = max(0, shake - dt);
        const run = t > 0 && parts.active ? t : -1, u = run > 0 ? run % PERIOD : 9;
        move(run);
        for (const { m, k } of pieces) { m.position.y = 0.55 + max(0, sin(u * 11 - k * 1.1)) * 0.5 * (u < 0.9 ? 1 : 0) + Math.abs(sin(shake * 9 + k)) * shake * 0.6; m.rotation.y = sin(k * 2.3) * 0.25 + shake * sin(shake * 20) * 0.3; }
      },
    };
  });

  // --- Keep a layer private: the same rounds twice, and the two scores.
  exhibit('private', () => {
    const TALL = by(5.2, 5.6), size = by(0.95, 0.68), xs = by([4.4, 7.8], [2.72, 4.55]);
    const barGeo = kit.geo(at(box(1.3, 1, 1.1, 0.02), [0, 0.5, 0])), trackGeo = kit.geo(at(box(1.5, TALL, 0.3, 0.08), [0, TALL / 2, -0.75]));
    const sides = [-1, 1].map((s, i) => {
      const x = s * by(1.35, 0.98), spots = xs.map((d) => [s * d, by(1.15, 1.3), 0]);
      if (s < 0) spots.reverse();
      const move = federation(spots, [s * ((xs[0] + xs[1]) / 2), by(5.2, 5.5), 0], size, i ? { lock: true } : { all: true });
      put(trackGeo, kit.mat(c.deep), x);
      const bar = put(barGeo, kit.mat(i ? BOTH : WHITE), x);
      const value = kit.label(SCORES[i].toFixed(4), x, TALL + 0.55, 0, { size: by(0.62, 0.5) });
      kit.label(i ? 'Last layers stay home' : 'Share everything', s * by(5.6, 2.9), by(7.5, 8.2), 0, { size: by(0.6, 0.54), wrap: by(20, 3.4) });
      return { move, bar, value };
    });
    const lift = by(0, 0.9); // clear of the longest card
    return {
      lift,
      hint: 'Left, the whole model travels. Right, each client keeps its own last layers.',
      update(dt, t) {
        sides.forEach(({ move, bar, value }, i) => {
          move(t);
          const k = 1 - (1 - min(1, max(0, (t - 1.5 - i * 0.2) / 1))) ** 3;
          bar.scale.y = max(0.002, SCORES[i] * TALL * k);
          value.visible = k > 0.9;
        });
      },
    };
  });

  // --- Catch a threat: two belts in, one reading, two ways out.
  exhibit('detect', () => {
    const EDGE = by(10.4, 5.5), HALF = by(2.6, 2.1), UP = by(4.2, 5.4), LOW = by(1.1, 1.4), Z = 0.4, GAP = 1.9, V = by(1.7, 1.15), FIRST = 0.7, SLOTS = by(3, 2), POOL = 14;
    const len = EDGE - HALF, mid = (EDGE + HALF) / 2;
    const tall = by(6.1, 7.6);
    kit.model([[at(box(HALF * 2, tall, 2.4, 0.22), [0, tall / 2, 0]), INK],
      ...[-1, 1].flatMap((s) => [UP, LOW].map((y) => [at(box(len, 0.24, 1.5, 0.08), [s * mid, y - 0.62, Z]), INK])),
      ...[-1, 1].map((s) => [at(box(0.3, UP - 0.6, 0.3, 0.05), [s * (EDGE - 0.2), (UP - 0.6) / 2, Z - 0.5]), INK])]);
    kit.label(by('Network traffic', 'Traffic'), -mid, UP + 1.25, Z, { size: 0.54 });
    kit.label(by('Computer logs', 'Logs'), -mid, LOW + 1.15, Z, { size: 0.54 });
    kit.label('Caught', mid, UP + 1.25, Z, { size: 0.54 });
    kit.label('Safe', mid, LOW + 1.15, Z, { size: 0.54 });
    let seen = null; // the case on the screen
    const screen = kit.screen(HALF * 2 - 0.5, 500, by(604, 890), (g, w, h) => {
      card(g, w, h, 36);
      const rows = [h * 0.2, h * 0.47];
      ['Traffic', 'Logs'].forEach((name, i) => {
        g.fillStyle = css(INK); g.font = font(700, 74); g.fillText(name, 40, rows[i]);
        g.fillStyle = css(seen ? (seen[i] ? THREAT : BOTH) : c.lift);
        g.beginPath(); g.arc(w - 96, rows[i], 58, 0, 7); g.fill();
        if (!seen) return;
        g.fillStyle = css(INK);
        if (seen[i]) { g.textAlign = 'center'; g.font = font(850, 90); g.fillText('!', w - 96, rows[i] + 4); g.textAlign = 'left'; } else {
          g.beginPath(); TICK.forEach(([x, y]) => g.lineTo(w - 98 + x * 62, rows[i] + 8 - y * 62)); g.fill();
        }
      });
      const bad = seen && (seen[0] || seen[1]);
      g.fillStyle = css(seen ? (bad ? THREAT : BOTH) : c.lift);
      g.beginPath(); g.roundRect(32, h * 0.66, w - 64, h * 0.27, 40); g.fill();
      if (seen) { g.fillStyle = css(INK); g.textAlign = 'center'; g.font = font(800, 104); g.fillText(bad ? 'Threat' : 'Safe', w / 2, h * 0.8); }
    });
    screen.mesh.position.set(0, tall / 2, 1.22);
    // Vertical bars in front of what was caught.
    const barGeo = kit.geo(box(0.12, 1.35, 0.12, 0.03));
    for (let i = 0; i <= SLOTS * 2; i++) put(barGeo, ink, HALF + 0.35 + ((len - 0.7) * i) / (SLOTS * 2), UP + 0.12, Z + 0.72);
    const pool = Array.from({ length: POOL }, () => kinds.map((geo) => put(geo, paint)));
    return {
      hint: 'Made-up records. The model reads both sources before it answers.',
      update(dt, t) {
        const now = floor((t - FIRST) / GAP), since = t - FIRST - now * GAP;
        const next = now >= 0 && since > 0.25 ? CASES[now % 4] : null;
        if (next !== seen) { seen = next; screen.redraw(); }
        for (let n = now - 8; n < now + 6; n++) {
          const items = pool[((n % POOL) + POOL) % POOL], age = t - FIRST - n * GAP, odd = CASES[((n % 4) + 4) % 4], bad = odd[0] || odd[1];
          items.forEach((m, i) => {
            m.visible = n >= 0;
            if (n < 0) return;
            m.rotation.y = 0; m.position.z = Z;
            m.material = age > 0.8 && bad ? hot : paint;
            if (age < 0.8) { // on its belt, then inside
              m.position.x = min(-HALF + 0.5, -HALF - 0.5 + age * V); m.position.y = i ? LOW : UP;
              m.scale.setScalar(max(0.001, ramp(m.position.x, -EDGE, -EDGE + 0.9) * (1 - ramp(age, 0.1, 0.4))));
              return;
            }
            const side = (i ? 0.34 : -0.34), go = age - 0.8;
            if (bad) { // held in the next place, until its turn comes round again
              const x = HALF + 0.35 + (len - 0.7) * (((floor(n / 2) % SLOTS) + 0.5) / SLOTS), k = ramp(go, 0, 0.6);
              m.position.set(MathUtils.lerp(HALF - 0.4, x, k) + side * 0.9, UP + sin(PI * k) * 0.3, Z + i * 0.2);
              m.scale.setScalar(max(0.001, 0.8 * (1 - ramp(age, SLOTS * 2 * GAP - 0.1, SLOTS * 2 * GAP + 0.5))));
            } else {
              m.position.set(HALF - 0.4 + go * V + side, LOW, Z + i * 0.2);
              m.scale.setScalar(max(0.001, 0.8 * (1 - ramp(m.position.x, EDGE - 0.9, EDGE - 0.1))));
            }
          });
        }
      },
    };
  });

  // --- Newer malware: a hundred of it and a hundred harmless records.
  exhibit('fresh', () => {
    const N = 200, PITCH = 0.47, X = by(5.4, 2.8), Y0 = by(0.75, 4.1), gate = new Vector3(0, by(3.3, 1.75), by(0, 0.6));
    const from = by(new Vector3(0, 2.6, -15), new Vector3(-7.5, 1.6, 0.6));
    kit.model([-1, 1].flatMap((s) => [[at(box(5.05, 5.05, 0.4, 0.2), [s * X, Y0 + 4.5 * PITCH, -0.25]), c.deep], [at(box(5.3, 0.3, 1.2, 0.1), [s * X, Y0 - 0.6, -0.1]), INK],
      ...(upright ? [[at(box(0.4, Y0 - 0.7, 0.4, 0.06), [s * X, (Y0 - 0.7) / 2, -0.4]), INK]] : [])]));
    const ring = kit.model([[at(hoop(1.15, 0.24), [0, 0, 0], [PI / 2, 0, 0]), WHITE], [at(hoop(1.15, 0.12), [0, 0, 0.2], [PI / 2, 0, 0]), INK]], gate.x, gate.y, gate.z);
    if (!upright) kit.model([[at(cylinder(0.16, 0.2, 2, 12), [0, 1, 0]), INK], [at(puck(0.8, 0.2), [0, 0.1, 0]), INK]]);
    kit.label('The model', by(0, 2.95), gate.y + by(1.95, 0), by(0, 1.6), { size: by(0.5, 0.46), button: upright });
    ['Lumma Stealer', 'Harmless records'].forEach((name, i) => kit.label(name, i ? X : -X, Y0 + 6.4, 0, { size: 0.52 }));
    const counts = [0, 0], tally = [0, 1].map((i) => {
      const s = kit.screen(4.9, 490, 90, (g, w, h) => {
        card(g, w, h, 45, i ? WHITE : THREAT);
        g.fillStyle = css(INK); g.textAlign = 'center'; g.font = font(750, 50);
        g.fillText(i ? `${counts[1]} of 100 flagged` : `${counts[0]} of 100 caught`, w / 2, h / 2 + 2);
      });
      s.mesh.position.set(i ? X : -X, Y0 + 5.5, 0);
      return s;
    });
    const dots = kit.track(new InstancedMesh(kit.track(solid([ball(0.2, 12), WHITE, true])), paint, N));
    dots.frustumCulled = false;
    scene.add(dots);
    const plain = rgb(c.deeper), ends = [rgb(THREAT), rgb(INK), white], m4 = new Matrix4(), p = new Vector3(), spot = new Vector3();
    // Which wall and place each dot ends in; they set off in a mixed order.
    const plan = Array.from({ length: N }, (_, i) => { const k = i % 100, bad = i < 100; return { bad, kind: bad ? (k < 62 ? 0 : 1) : 2, x: (bad ? -X : X) + ((k % 10) - 4.5) * PITCH, y: Y0 + floor(k / 10) * PITCH, off: 0.05 + (((i * 73) % N) / N) * 1.6 }; });
    let settled = false;
    dots.setColorAt(0, plain);
    return {
      hint: 'Each dot stands for one record in every hundred.',
      start() { settled = false; },
      update(dt, t) {
        ring.rotation.y = by(sin(t * 2) * 0.12, 0.5);
        if (settled) return;
        let caught = 0;
        plan.forEach((d, i) => {
          const u = t - d.off, a = min(1, max(0, u / 0.5)), b = ramp(u, 0.5, 1);
          spot.set(d.x, d.y, 0.12);
          if (b > 0) { p.lerpVectors(gate, spot, b); p.z += sin(PI * b) * 1.6; } else p.lerpVectors(from, gate, a);
          p.x += sin(i * 12.9) * 0.45 * (1 - b); p.y += sin(i * 7.7) * 0.45 * (1 - b);
          m4.makeScale(...Array(3).fill(u > 0 ? 1 : 0.0001)).setPosition(p);
          dots.setMatrixAt(i, m4);
          dots.setColorAt(i, b > 0 ? ends[d.kind] : plain);
          if (!d.kind && b >= 1) caught++;
        });
        dots.instanceMatrix.needsUpdate = dots.instanceColor.needsUpdate = true;
        if (caught !== counts[0]) { counts[0] = caught; tally[0].redraw(); }
        settled = t > 2.8;
      },
    };
  });

  // --- Ask it why: a seesaw of what its answers rest on, and the SHAP figures.
  exhibit('why', () => {
    const sx = by(-5.6, 0), arm = by(3, 3.4), top = 1.75;
    kit.model([[at(extrude([[-1.1, 0], [1.1, 0], [0.18, top], [-0.18, top]], 1.5, 0.08), [sx, 0, 0]), INK]]);
    const beam = kit.model([[box(arm * 2 + 1.6, 0.26, 1.7, 0.08), WHITE]], sx, top + 0.1, 0);
    const pile = (kind, x) => {
      const g = new Group(), mat = kit.mat(WHITE);
      for (const [a, y, s] of [[-0.5, 0.45, 1], [0.5, 0.45, 1], [0, 1.32, 1]]) { const m = put(kinds[kind], mat, a, y + (kind ? 0.08 : 0), 0); m.scale.setScalar(s); g.add(m); }
      g.position.set(x, 0.13, 0); beam.add(g);
      return { g, mat };
    };
    const logs = pile(1, -arm), net = pile(0, arm), dull = rgb(c.deep);
    logs.mat.uniforms.uColor.value.set(OWN[1]);
    const names = [kit.label('Computer logs', 0, 0, 0, { size: 0.5 }), kit.label('Network data', 0, 0, 0, { size: 0.5 })];
    let fixed = 0, grow = 0; // 0 the early version, 1 after the fix
    const shap = kit.screen(by(9.6, 10.6), 960, 620, (g, w, h) => {
      card(g, w, h, 40);
      g.fillStyle = css(INK); g.font = font(800, 60);
      g.fillText(fixed ? 'After the fix' : 'Early version', 48, 72);
      g.font = font(600, 38);
      g.fillText(fixed ? 'Network details that count most' : '58 network details, almost no influence', 48, 134, w - 96);
      if (!fixed) { // one dull square for each network detail it was given
        g.fillStyle = css(c.lift);
        for (let i = 0; i < 58; i++) { g.beginPath(); g.roundRect(48 + (i % 12) * 73, 206 + floor(i / 12) * 76, 58, 58, 12); g.fill(); }
        return;
      }
      SHAP_FEATURES.forEach((f, i) => {
        const y = 216 + i * 78;
        g.fillStyle = css(c.lift); g.beginPath(); g.roundRect(388, y - 24, 400, 48, 12); g.fill();
        g.fillStyle = css(INK); g.font = font(600, 38);
        g.fillText(f.name, 48, y, 320);
        g.fillText(f.value.toFixed(3), 812, y);
        g.fillStyle = css(mix(HUE.helmet, THREAT, 0.35));
        g.beginPath(); g.roundRect(388, y - 24, max(10, (f.value / 0.12) * 400 * grow), 48, 12); g.fill();
      });
      g.font = font(500, 28); g.fillStyle = css(INK);
      g.fillText('Bars from 0 to 0.12. SHAP on the CIC network data.', 48, h - 32, w - 96);
    });
    shap.mesh.position.set(by(4.7, 0), by(4.6, 8.2), by(0, -1));
    let flip = null;
    return {
      hint: 'Tap to switch before and after. The seesaw is only a drawing.',
      tap() { flip = !(flip ?? true); return true; },
      start() { flip = null; },
      update(dt, t) {
        const want = flip ?? t > 1.5 ? 1 : 0;
        const was = grow, before = fixed;
        grow = MathUtils.clamp(grow + (want ? dt * 1.5 : -9), 0, 1);
        fixed = want;
        if (was !== grow || before !== fixed) shap.redraw();
        net.k = MathUtils.damp(net.k ?? 0, want, t < 0.05 ? 99 : 5, dt);
        const k = net.k;
        beam.rotation.z = (1 - k) * 0.32 + sin(t * 1.6) * 0.012;
        net.g.scale.setScalar(0.5 + 0.5 * k); logs.g.scale.setScalar(1.15 - 0.15 * k);
        tint(net.mat, dull, own[0], k);
        const r = beam.rotation.z;
        names.forEach((m, i) => { const s = i ? arm : -arm, h = i ? 0.9 + 1.7 * (0.5 + 0.5 * k) : 2.75; m.position.set(sx + s * Math.cos(r) - h * sin(r) * 0.6, beam.position.y + s * sin(r) + h, 0.4); });
      },
    };
  });

  const rig = makeStageCamera({
    ...(short ? { pos: [7.2, 6.2, 23.4], look: [7.2, 3.5, 0] } : { pos: [0, 6.4, 20.8], look: [0, 3.7, 0] }), fov: 40, yaw: 0.25, pitch: 0.1,
    portrait: { pos: [0, 9.5, 30], look: [0, 5.1, 0] }, portraitAspect0: 0.46,
  });

  let current = 'learn';
  const open = (id) => { current = id; sets[id].t = 0; sets[id].start?.(); };
  const parts = kit.parts(Object.fromEntries(Object.keys(sets).map((id) => [id, () => open(id)])));

  return {
    scene, camera: rig.camera, parts,
    onPointerDown(ray) {
      const set = sets[current];
      if (ray.intersectObject(set.group, true)[0] && !set.tap?.(ray)) parts.pick(current);
    },
    hud: () => ({ hint: parts.active ? sets[current].hint : 'Two clients and a server. Pick a part below. The records are made up.' }),
    update(dt, t, io) {
      rig.update(io, dt);
      // The old exhibit goes down first, then the new one comes up.
      const busy = Object.entries(sets).some(([id, s]) => id !== current && s.k > 0);
      for (const [id, s] of Object.entries(sets)) {
        const on = id === current;
        if (!on || !busy) s.k = MathUtils.clamp(s.k + (on ? dt * 3.6 : -dt * 7), 0, 1);
        s.group.visible = s.k > 0;
        if (!s.group.visible) continue;
        s.group.position.y = s.lift || 0;
        s.group.scale.setScalar(max(0.001, on ? over(s.k) : s.k));
        if (on && s.k > 0.6) s.t += dt;
        s.update(dt, s.t);
      }
      kit.finish(rig.camera);
    },
    dispose: kit.dispose,
  };
}
