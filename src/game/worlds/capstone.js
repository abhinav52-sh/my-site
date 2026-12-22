import { Color, Group, MathUtils, Mesh, Raycaster, Vector2, Vector3 } from 'three';
import { HUE, INK, WHITE, css, mix } from '../palette.js';
import { solid } from '../look/solid.js';
import { at, ball, box, cylinder, extrude, hoop, lathe, puck, roundRect } from '../look/forms.js';
import { card, font, isUpright, makeStageCamera, pocketKit } from './common.js';

// DiscountMate: five exhibits on one board, one per button.
//   compare   three shops and their price tags; the cheapest one rises. Tap a
//             product, or turn the page for more.
//   forecast  the dashboard line. Drag a past price and the forecast follows.
//   database  products leave the file for the database, and the board reads
//             them from there, new prices included.
//   notify    a bell, and the small messages that confirm what you did.
//   team      the meeting, and the waiting code changes merged one by one.
//
// Shops, products and prices are made up (the first hint says so). They are
// the same samples as the site's own recreation (src/site/demos).

const { sin, cos, PI, min, max, floor, abs } = Math;
const ramp = MathUtils.smoothstep, over = (k) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2; // a little past, then back
const pop = (t) => over(MathUtils.clamp(t, 0, 1));
const money = (n) => `$${n.toFixed(2)}`;
const CRUST = mix(HUE.helmet, HUE.pipeline, 0.55), GOOD = HUE.robot, NEW = HUE.helmet;
const F = [PI / 2, 0, 0];
const shade = new Color(mix(HUE.capstone, INK, 0.2)); // the file, once it is no longer used
const TICK = [[-0.5, 0.02], [-0.16, -0.34], [0.52, 0.36], [0.34, 0.54], [-0.16, 0.02], [-0.33, 0.2]];

const apple = (x, z, hue) => [[at(ball(0.42, 18), [x, 0.4, z], [0, 0, 0], [1, 0.94, 1]), hue], [at(cylinder(0.04, 0.03, 0.26, 6), [x, 0.86, z], [0, 0, -0.2]), INK], [at(ball(0.13, 8), [x + 0.15, 0.9, z], [0, 0, 0.4], [1.3, 0.4, 0.8]), HUE.robot]];
const PRODUCTS = [
  ['Sourdough bread', [4.5, 5.2, 4.9], () => [[at(extrude(roundRect(1.9, 0.95, 0.44, 8), 0.95, 0.12), [0, 0.48, 0]), CRUST], ...[-0.5, 0, 0.5].map((x) => [at(box(0.13, 0.1, 0.8, 0.04), [x, 0.93, 0], [0, 0.35, 0]), WHITE])]],
  ['Milk, 2 litres', [3.6, 3.1, 3.4], () => [[at(box(0.86, 1.1, 0.86, 0.05), [0, 0.55, 0]), WHITE], [at(extrude([[-0.43, 0], [0.43, 0], [0.08, 0.42], [-0.08, 0.42]], 0.84), [0, 1.08, 0]), HUE.apt], [at(box(0.18, 0.2, 0.86, 0.03), [0, 1.56, 0]), WHITE], [at(box(0.88, 0.34, 0.88, 0.03), [0, 0.42, 0]), HUE.apt]]],
  ['Apples, 1 kg', [4.2, 3.9, 4.6], () => [...apple(-0.45, 0.1, HUE.pipeline), ...apple(0.45, 0.1, HUE.pipeline), ...apple(0, -0.5, HUE.robot)]],
  ['Olive oil', [13, 12.5, 11], () => [[lathe([[0, 0], [0.4, 0], [0.42, 0.06], [0.42, 1], [0.15, 1.3], [0.15, 1.55], [0, 1.55]], 24), mix(HUE.helmet, HUE.robot, 0.35)], [at(puck(0.2, 0.26, 0.04, 16), [0, 1.62, 0]), INK], [at(cylinder(0.435, 0.435, 0.5, 24), [0, 0.55, 0]), WHITE]]],
  ['Coffee, 500 g', [17, 19, 18], () => [[at(puck(0.54, 1.3, 0.06), [0, 0.65, 0]), INK], [at(puck(0.58, 0.2, 0.05), [0, 1.32, 0]), WHITE], [at(cylinder(0.555, 0.555, 0.5, 28), [0, 0.62, 0]), HUE.pipeline]]],
  ['Eggs, 12', [6.8, 6.5, 5.9], () => [[at(box(1.8, 0.5, 1, 0.12), [0, 0.25, 0]), HUE.tickets], ...[-0.6, -0.2, 0.2, 0.6].flatMap((x) => [-0.22, 0.22].map((z) => [at(ball(0.2, 12), [x, 0.6, z], [0, 0, 0], [1, 1.25, 1]), WHITE]))]],
];
const PAST = [5.4, 5.3, 5.5, 5.1, 5.0, 5.2, 4.8, 4.7, 4.6, 4.5], AHEAD = 4, LO = 2, HI = 7.5;
// Least squares through the past weeks, carried forward.
const forecast = (past) => {
  const n = past.length, mx = (n - 1) / 2, my = past.reduce((a, b) => a + b) / n;
  const slope = past.reduce((a, y, x) => a + (x - mx) * (y - my), 0) / past.reduce((a, _, x) => a + (x - mx) ** 2, 0);
  return Array.from({ length: AHEAD }, (_, i) => MathUtils.clamp(my + slope * (n + i - mx), LO, HI));
};

export function buildCapstone(ctx) {
  const kit = pocketKit('capstone', ctx);
  const { scene, c } = kit;
  const upright = isUpright(), short = !upright && window.innerHeight < 500;
  const by = (wide, tall) => (upright ? tall : wide);
  kit.slab(by(22.5, 12), by(8.5, 9), 1.6);
  kit.sunlight(0, 3, 0, 14);
  const put = (geo, mat, x = 0, y = 0, z = 0) => { const m = new Mesh(geo, mat); m.position.set(x, y, z); scene.add(m); return m; };
  const paint = kit.mat(WHITE), ink = kit.mat(INK);
  const goods = PRODUCTS.map(([, , make]) => kit.track(solid(...make())));
  const framed = (x, y, w, h, z = 0) => [[at(box(w + 0.5, h + 0.5, 0.5, 0.18), [x, y, z - 0.3]), INK], ...[-1, 1].flatMap((s) => [[at(box(0.36, y - h / 2, 0.36, 0.05), [x + s * w * 0.28, (y - h / 2) / 2, z - 0.3]), INK], [at(box(0.95, 0.2, 1.5, 0.07), [x + s * w * 0.28, 0.1, z - 0.3]), INK]])];
  // Centred words on a painted screen.
  const mid = (g, text, x, y, f) => { g.textAlign = 'center'; g.font = f; g.fillText(text, x, y); g.textAlign = 'left'; };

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

  // --- Compare the shops.
  exhibit('compare', () => {
    const xs = by([-6.4, 0, 6.4], [-3.75, 0, 3.75]), Y = by(0, 2.7), Z = by(-1.8, -1.6), S = by(1, 0.86), FZ = by(2.3, 2.6), gap = by(3.1, 3.4), SH = 0.8;
    if (upright) kit.model([[at(box(11.6, Y, 3.4, 0.2), [0, Y / 2, Z]), c.deep]]);
    const awning = Array.from({ length: 6 }, (_, i) => [at(extrude([[0, 0], [1.05, -0.62], [1.05, -0.85], [0, -0.85]], 0.64), [-1.6 + i * 0.64, 2.55, 0.9], [0, -PI / 2, 0]), i % 2 ? WHITE : c.deep]);
    const shopGeo = kit.track(solid([at(box(3.6, 2.9, 2.2, 0.1), [0, 1.45, 0]), WHITE], ...awning, [at(box(0.95, 1.45, 0.12, 0.03), [-0.95, 0.75, 1.1]), INK], [at(box(1.5, 0.85, 0.12, 0.03), [0.7, 0.95, 1.1]), INK], [at(box(3.8, 0.84, 2.4, 0.08), [0, 3.02, 0]), INK]));
    const rim = roundRect(3.1, 1.36, 0.32), tagGeo = kit.geo(at(extrude([...rim.slice(0, 21), [-0.28, -0.68], [0, -1.02], [0.28, -0.68], ...rim.slice(21)], 0.34, 0.05), [0, 0, 0]));
    let page = 0, pick = 0, turn = 1, clock = 9;
    const shops = xs.map((x, i) => {
      const shop = put(shopGeo, paint, x, Y, Z); shop.scale.setScalar(S);
      const mat = kit.mat(WHITE), tag = put(tagGeo, mat, x, 0, Z + 0.4);
      const price = kit.screen(3, 300, 130, (g, w, h) => { g.fillStyle = css(INK); mid(g, money(PRODUCTS[pick][1][i]), w / 2, h / 2 + 4, font(800, 92)); });
      tag.add(price.mesh); price.mesh.position.z = 0.19;
      kit.label(`Shop ${'ABC'[i]}`, x, Y + 3.02 * S, Z + 1.25 * S, { size: 0.5, color: WHITE });
      return { shop, tag, mat, price, up: 0 };
    });
    const best = kit.label('Cheapest', 0, 0, 0, { size: 0.5 });
    const names = PRODUCTS.map(([n]) => kit.label(n, 0, by(8.7, 10.35), by(-1, -1.6), { size: 0.66 }));
    kit.model([[at(box(gap * 2 + 2.6, SH, 1.9, 0.12), [0, SH / 2, FZ]), INK]]);
    const shelf = goods.map((geo, i) => put(geo, paint, ((i % 3) - 1) * gap, SH, FZ));
    const pages = [0, 1].map((i) => kit.label(`Page ${i + 1} of 2  >`, 0, SH / 2, FZ + 1, { size: 0.44, color: WHITE }));
    const choose = (k) => {
      pick = k; clock = 0;
      if (floor(k / 3) !== page) { page = floor(k / 3); turn = 0; }
      shops.forEach((s) => s.price.redraw());
    };
    let first = true;
    return {
      lift: by(0, 0.3),
      hint: 'Tap a product, or turn the page. The cheapest shop rises.',
      tap(ray) {
        const hit = shelf.findIndex((m) => m.visible && ray.intersectObject(m)[0]);
        if (hit >= 0) choose(hit); else if (ray.intersectObject(pages[page])[0]) choose(((page + 1) % 2) * 3); else return false;
        return true;
      },
      start() { choose(first ? 1 : (pick + 1) % 6); first = false; },
      update(dt, t) {
        clock += dt; turn = min(1, turn + dt * 1.6);
        const now = PRODUCTS[pick][1], low = now.indexOf(min(...now)), won = ramp(clock, 0.55, 0.95);
        shops.forEach((s, i) => {
          const goal = i === low ? won : 0;
          s.up = goal ? goal : max(0, s.up - dt * 6);
          const k = over(s.up);
          s.mat.uniforms.uColor.value.set(i === low && won > 0.3 ? NEW : WHITE);
          s.tag.position.y = Y + 3.4 * S + 1.25 + (s.up > 0 ? k : 0) * 0.8 + sin(t * 2 + i) * 0.04;
          s.tag.scale.setScalar(by(1, 0.98) * (1 + 0.1 * s.up));
          s.tag.scale.y *= max(0.02, abs(cos(PI * ramp(clock, i * 0.08, 0.35 + i * 0.08)))); // flips over
          s.shop.position.y = Y + (i === low ? sin(PI * won) * 0.3 : 0);
        });
        best.visible = won > 0.8;
        best.position.set(xs[low], shops[low].tag.position.y + 1.15, Z + 0.5);
        shelf.forEach((m, i) => {
          m.visible = floor(i / 3) === page;
          const on = i === pick;
          m.scale.setScalar(max(0.01, pop(turn * 2 - (i % 3) * 0.3)) * (on ? 1.2 : 0.95));
          m.position.y = SH + (on ? 0.1 + max(0, sin(min(1, clock / 0.5) * PI)) * 0.7 : 0);
          m.rotation.y = on ? sin(t * 1.4) * 0.5 : 0.15;
        });
        pages.forEach((m, i) => { m.visible = i === page; });
        names.forEach((m, i) => { m.visible = i === pick; });
      },
    };
  });

  // --- Forecast a price.
  let hold = null; // set by the exhibit: lets a drag on the canvas move a price
  exhibit('forecast', () => {
    const W = by(13.5, 10.2), H = by(7, 7.6), CW = 1080, CH = Math.round((CW * H) / W), Y = by(4.5, 6.2), n = PAST.length;
    const past = [...PAST], X = (k) => 70 + (k * (CW - 140)) / (n + AHEAD - 1), y0 = 250, y1 = CH - 110;
    const V = (p) => y1 - ((p - LO) / (HI - LO)) * (y1 - y0);
    let held = -1, drawn = 0, move = null, press = 0, wait = 0;
    const board = kit.screen(W, CW, CH, (g, w, h) => {
      card(g, w, h, 36);
      const next = forecast(past), diff = next[AHEAD - 1] - past[n - 1], flat = abs(diff) < 0.12, split = X(n - 0.5);
      g.fillStyle = css(INK); g.font = font(800, 62); g.fillText('Sourdough bread', 56, 78);
      g.fillStyle = css(c.lift); g.beginPath(); g.roundRect(split, y0 - 40, w - split - 24, y1 - y0 + 80, 24); g.fill();
      if (drawn >= 1) {
        const say = `${flat ? 'About the same' : diff < 0 ? 'Cheaper soon, wait' : 'Dearer soon, buy now'}`;
        g.font = font(750, 48); const box0 = g.measureText(say).width + 64;
        g.fillStyle = css(flat ? c.lift : diff < 0 ? GOOD : HUE.pipeline); g.beginPath(); g.roundRect(48, 128, box0, 76, 38); g.fill();
        g.fillStyle = css(INK); g.fillText(say, 80, 168);
      }
      g.fillStyle = css(INK); g.font = font(650, 44); g.fillText('Last ten weeks', 48, h - 46); g.fillText('Forecast', split + 14, h - 46);
      g.lineJoin = g.lineCap = 'round'; g.lineWidth = 10; g.strokeStyle = css(INK);
      const at0 = drawn * (n + AHEAD - 1), run = (pts, from) => {
        g.beginPath();
        pts.forEach((p, i) => {
          const k = from + i, over1 = k - at0;
          if (over1 >= 1) return;
          const q = over1 > 0 ? pts[i - 1] + (p - pts[i - 1]) * (1 - over1) : p;
          g.lineTo(X(min(k, at0)), V(q));
        });
        g.stroke();
      };
      run(past, 0);
      if (at0 > n - 1) { g.strokeStyle = css(mix(c.hue, INK, 0.35)); g.lineWidth = 12; g.setLineDash([2, 24]); run([past[n - 1], ...next], n - 1); g.setLineDash([]); }
      if (drawn >= 1) { g.fillStyle = css(INK); mid(g, money(next[AHEAD - 1]), X(n + AHEAD - 1) - 34, V(next[AHEAD - 1]) - 50, font(800, 46)); }
    });
    board.mesh.position.set(0, Y, 0);
    kit.model(framed(0, Y, W, H));
    const dotGeo = kit.geo(ball(0.27, 18)), plain = kit.mat(INK), lit = kit.mat(HUE.pipeline);
    const wx = (px) => (px / CW - 0.5) * W, wy = (py) => Y + (0.5 - py / CH) * H;
    const dots = past.map(() => put(dotGeo, plain));
    hold = {
      // The week under the pointer, or -1; then where on the board it is.
      grab(ray, going) {
        const hit = ray.intersectObject(board.mesh)[0];
        if (!hit) return going;
        const px = hit.uv.x * CW, py = (1 - hit.uv.y) * CH;
        if (going < 0) { going = Math.round(((px - 70) / (CW - 140)) * (n + AHEAD - 1)); if (going < 0 || going >= n || py < y0 - 60 || py > y1 + 60) return -1; }
        held = going; move = null; wait = 2; drawn = 1;
        past[going] = MathUtils.clamp(LO + ((y1 - py) / (y1 - y0)) * (HI - LO), LO, HI);
        board.redraw();
        return going;
      },
    };
    return {
      hint: 'Drag any past price up or down.',
      tap: () => true, // the drag has already dealt with it
      start() { if (!press || drawn < 1) drawn = 0; const [k, to] = [[9, 7], [8, 3.2], [9, 3], [1, 2.6], [0, 6.6], [9, 6.2]][press++ % 6]; move = { k, to, from: null, t: drawn ? 0.15 : -0.1 }; },
      update(dt) {
        let dirty = false;
        if (drawn < 1) { drawn = min(1, drawn + dt * 1.1); dirty = true; }
        else if (move) { // one price slides, and the forecast is worked out again
          move.t += dt; held = move.k;
          if (move.t > 0.2) { move.from ??= past[move.k]; const k = ramp(move.t, 0.2, 1.2); past[move.k] = MathUtils.lerp(move.from, move.to, k); dirty = true; if (k >= 1) { move = null; wait = 0.8; } }
        } else if ((wait -= dt) < 0) held = -1;
        if (dirty) board.redraw();
        dots.forEach((m, k) => {
          m.position.set(wx(X(k)), wy(V(past[k])), 0.16);
          m.material = k === held ? lit : plain;
          m.scale.setScalar(max(0.01, pop(drawn * (n + AHEAD - 1) - k)) * (k === held ? 1.45 : 1));
        });
      },
    };
  });

  // --- Move the data.
  exhibit('database', () => {
    const ROWS = [1, 0, 2, 4, 5], fx = by(-7.9, -3.4), dx = by(-2.2, 2.6), bw = by(8.6, 9.2), bx = by(5.6, 0), byy = by(4.2, 8.05), bh = bw * 0.66;
    const DH = by(3.9, 3.5), FY = by(2.9, 2.2), top = new Vector3(dx, DH + 0.5, 0), CYCLE = 2.6;
    const fileMat = kit.mat(WHITE), fileK = by(1, 0.78);
    const file = put(kit.geo(extrude([[-1.75, -2.3], [1.75, -2.3], [1.75, 1.5], [0.95, 2.3], [-1.75, 2.3]], 0.3, 0.05)), fileMat, fx, FY, 0);
    const fold = new Mesh(kit.geo(extrude([[0.95, 1.5], [1.75, 1.5], [0.95, 2.3]], 0.12)), ink); fold.position.z = 0.16; file.add(fold);
    file.scale.setScalar(fileK);
    kit.label('File', fx - 0.75 * fileK, FY + 1.78 * fileK, 0.2, { size: by(0.5, 0.42) });
    const db = kit.model([...[0, 1, 2].map((i) => [at(puck(1.75, DH / 3 - 0.14, 0.1, 40), [0, (i + 0.5) * (DH / 3), 0]), i === 1 ? WHITE : INK]), [at(puck(1.6, DH - 0.2, 0.05, 32), [0, DH / 2, 0]), c.deeper]], dx, 0, 0);
    kit.label('MongoDB', dx, DH / 2 - 0.12, 0.2, { size: 0.54 });
    if (!upright) kit.label('Database', dx, 0.02, 3.3, { size: 0.5 });
    const rowGeo = kit.geo(box(2.5, 0.44, 0.24, 0.08)), rows = ROWS.map((_, i) => put(rowGeo, kit.mat([HUE.apt, CRUST, GOOD, HUE.pipeline, HUE.tickets][i])));
    const homes = ROWS.map((_, i) => new Vector3(fx - 0.1, FY + (1.1 - i * 0.68) * fileK, 0.3)), p = new Vector3();
    const fresh = put(kit.track(solid([extrude(roundRect(2.5, 1.1, 0.3), 0.3, 0.05), NEW])), paint), freshText = kit.screen(2.4, 240, 100, (g, w, h) => { g.fillStyle = css(INK); mid(g, 'New price', w / 2, h / 2, font(800, 44)); });
    fresh.add(freshText.mesh); freshText.mesh.position.z = 0.17;
    const link = [new Vector3(dx + 1.8, 2.2, 0.4), new Vector3(bx - bw / 2 - 0.1, 3, 0.4)];
    if (upright) { link[0].set(dx - 1.4, DH + 0.2, 0.4); link[1].set(dx - 2, byy - bh / 2 - 0.3, 0.4); }
    const pulseGeo = kit.geo(ball(0.2, 12)), pulses = [0, 1, 2].map(() => put(pulseGeo, paint));
    let shown = 0, turn = -1, glow = 0; const prices = ROWS.map((k) => min(...PRODUCTS[k][1]));
    const board = kit.screen(bw, 860, 568, (g, w, h) => {
      card(g, w, h, 36);
      g.fillStyle = css(INK); g.font = font(800, 58); g.fillText('The site', 48, 68);
      ROWS.forEach((k, i) => {
        const y = 160 + i * 84, hot = turn >= 0 && turn % 5 === i;
        g.fillStyle = css(hot && glow > 0 ? NEW : c.lift); g.beginPath(); g.roundRect(36, y - 36, w - 72, 72, 20); g.fill();
        if (i >= shown) return;
        g.fillStyle = css(INK); g.font = font(650, 46); g.fillText(PRODUCTS[k][0], 62, y + 2);
        g.textAlign = 'right'; g.font = font(800, 48); g.fillText(money(prices[i]), w - 62, y + 2); g.textAlign = 'left';
      });
    });
    board.mesh.position.set(bx, byy, 0);
    kit.model(upright ? framed(bx, byy, bw, bh).slice(0, 1) : framed(bx, byy, bw, bh));
    return {
      hint: 'New prices land in the database, and the site shows them at once.',
      start() { shown = 0; turn = -1; glow = 0; ROWS.forEach((k, i) => { prices[i] = min(...PRODUCTS[k][1]); }); board.redraw(); },
      update(dt, t) {
        let hits = 0;
        rows.forEach((m, i) => {
          const u = t - 0.25 - i * 0.16, k = ramp(u, 0, 0.55);
          p.lerpVectors(homes[i], top, k); p.y += sin(PI * k) * by(1.4, 0.9);
          const down = ramp(u, 0.5, 0.75);
          m.position.copy(p); m.position.y -= down * 1.2;
          m.scale.setScalar(max(0.01, fileK * (1 - down)));
          hits += sin(PI * ramp(u, 0.55, 0.8));
        });
        const gone = ramp(t, 1.1, 1.6);
        fileMat.uniforms.uColor.value.set(WHITE).lerp(shade, gone); file.rotation.z = gone * 0.12;
        const show = MathUtils.clamp(floor((t - 0.95) / 0.13), 0, 5);
        // From then on a new price arrives every few seconds.
        const s = t - 1.9, step = floor(s / CYCLE), u = s - step * CYCLE;
        fresh.visible = s > 0 && u < 0.85;
        if (fresh.visible) {
          const k = min(1, u / 0.62);
          fresh.position.set(by(dx, dx + (1 - k) * 4), MathUtils.lerp(by(8.2, DH + 3), top.y, k * k), 0.2);
          fresh.scale.setScalar(max(0.01, ramp(u, 0, 0.15) - ramp(u, 0.6, 0.85)));
          hits += sin(PI * ramp(u, 0.6, 0.9));
        }
        if (s > 0 && u > 1.15 && step !== turn) { turn = step; const i = step % 5, base = min(...PRODUCTS[ROWS[i]][1]); prices[i] = base * (floor(step / 5) % 2 ? 1 : [0.84, 1.12, 0.8, 0.9, 1.1][i]); glow = 1.1; board.redraw(); }
        if (glow > 0 && (glow -= dt) <= 0) board.redraw();
        if (show !== shown) { shown = show; board.redraw(); }
        db.scale.set(1 + 0.05 * min(1, hits), 1 - 0.06 * min(1, hits), 1 + 0.05 * min(1, hits));
        pulses.forEach((m, i) => { const k = s < 0 ? ((t - 0.8) * 2.2 + i / 3) % 1 : (u - 0.75 - i * 0.07) / 0.35; m.visible = t > 0.8 && k > 0 && k < 1 && (s > 0 || t < 1.75); if (m.visible) m.position.lerpVectors(...link, k); });
      },
    };
  });

  // --- The people: four in ink, the lead in white.
  const bodyGeo = kit.geo(lathe([[0, 0], [0.5, 0], [0.53, 0.1], [0.43, 0.25], [0.26, 1.12], [0.3, 1.24], [0, 1.27]], 24)), headGeo = kit.geo(at(ball(0.38, 20), [0, 1.58, 0]));
  const person = (mat, x, z, k = 1) => { const g = new Group(); g.add(new Mesh(bodyGeo, mat), new Mesh(headGeo, mat)); g.position.set(x, 0, z); g.scale.setScalar(k); scene.add(g); return g; };

  // --- Get a notification.
  exhibit('notify', () => {
    const W = by(9.6, 10), H = W * 0.62, X = by(0.6, 0), Y = by(4.3, 8), bx = by(-7.6, -2.9), bz = by(1, 1.6);
    const DO = [[1, 'Added to your basket'], [0, 'Added to your basket'], [null, 'You are signed in'], [1, 'Removed from your basket'], [0, 'Removed from your basket']];
    // What is in the basket before each press: [bread, milk].
    const HAD = [[0, 0], [0, 1], [1, 1], [1, 1], [1, 0], [0, 0]], sum = (i) => HAD[i][0] + HAD[i][1];
    let turn = -1, count = 0, landed = true, unread = 0;
    const page = kit.screen(W, 960, 595, (g, w, h) => {
      card(g, w, h, 36);
      const [k] = DO[max(0, turn)];
      g.fillStyle = css(c.lift); g.beginPath(); g.roundRect(48, 230, 300, 310, 30); g.fill();
      g.fillStyle = css(INK); g.font = font(800, 62);
      g.fillText(k === null ? 'Hello again' : PRODUCTS[k][0], 390, 270, w - 430);
      if (k !== null) { g.font = font(700, 58); g.fillText(money(min(...PRODUCTS[k][1])), 390, 360); }
      g.beginPath(); g.roundRect(390, 430, 470, 100, 50); g.fill();
      g.fillStyle = css(WHITE); mid(g, `Basket: ${count} ${count === 1 ? 'item' : 'items'}`, 625, 482, font(750, 48));
    });
    page.mesh.position.set(X, Y, 0);
    kit.model(upright ? framed(X, Y, W, H).slice(0, 1) : framed(X, Y, W, H));
    // The picture on the page is the thing itself.
    const pic = goods.slice(0, 2).map((geo) => put(geo, paint, X + (198 / 960 - 0.5) * W, Y - 1.55, 0.7));
    const wall = (w, x, z, r) => [at(extrude([[-w / 2 + 0.2, 0], [w / 2 - 0.2, 0], [w / 2, 1.5], [-w / 2, 1.5]], 0.16, 0.03), [x, 0.15, z], [0, r, 0]), HUE.helmet];
    kit.model([wall(3.3, 0, 0.9, 0), wall(3.3, 0, -0.9, 0), wall(2, 1.5, 0, PI / 2), wall(2, -1.5, 0, PI / 2), [at(box(3, 0.14, 1.8, 0.04), [0, 0.14, 0]), INK], [at(hoop(1.45, 0.1, PI), [0, 1.5, 0], [-PI / 2, 0, 0]), INK], ...[-0.8, 0, 0.8].map((x) => [at(box(0.16, 0.9, 0.08, 0.03), [x, 0.9, 1]), INK])], bx, 0, bz);
    const inside = goods.slice(0, 2).map((geo, i) => { const m = put(geo, paint, bx - 0.7 + i * 1.4, 0.8, bz); m.visible = false; return m; });
    const signs = person(ink, 0, 0); // you, in the picture's place, when signing in
    const bell = new Group(), brass = kit.model([[lathe([[0, 0], [1, 0], [1.02, 0.14], [0.74, 0.45], [0.62, 1.15], [0.36, 1.5], [0, 1.56]], 30), HUE.helmet], [at(ball(0.24, 14), [0, -0.12, 0]), INK], [at(hoop(0.2, 0.07), [0, 1.7, 0], F), INK]], 0, -1.75, 0);
    bell.add(brass); bell.position.set(by(8.2, 3.6), by(7, 3.1), by(0, 1)); scene.add(bell);
    kit.model([[at(box(0.24, bell.position.y + 0.2, 0.24, 0.05), [0, (bell.position.y + 0.2) / 2, -0.9]), INK], [at(box(0.24, 0.24, 1.3, 0.05), [0, bell.position.y + 0.12, -0.4]), INK], [at(puck(0.8, 0.2), [0, 0.1, -0.9]), INK]], bell.position.x, 0, bell.position.z);
    const badge = kit.screen(0.95, 96, 96, (g, w, h) => { g.fillStyle = css(HUE.pipeline); g.beginPath(); g.arc(w / 2, h / 2, 46, 0, 7); g.fill(); g.fillStyle = css(INK); mid(g, String(unread), w / 2, h / 2 + 4, font(850, 60)); });
    badge.mesh.position.set(bell.position.x + 0.85, bell.position.y - 0.5, bell.position.z + 0.9);
    const toast = kit.screen(W * 0.86, 860, 150, (g, w, h) => {
      card(g, w, h, 60, INK);
      g.fillStyle = css(GOOD); g.beginPath(); g.arc(80, h / 2, 46, 0, 7); g.fill();
      g.fillStyle = css(INK); g.beginPath(); TICK.forEach(([x, y]) => g.lineTo(79 + x * 48, h / 2 + 6 - y * 48)); g.fill();
      g.fillStyle = css(WHITE); g.font = font(750, 56); g.fillText(DO[max(0, turn)][1], 156, h / 2 + 3, w - 190);
    });
    return {
      hint: 'Press again for the next message.',
      start() {
        turn = (turn + 1) % DO.length;
        count = sum(turn); unread = turn; landed = false;
        toast.redraw(); page.redraw(); badge.redraw();
      },
      update(dt, t) {
        const [k, text] = DO[max(0, turn)], gone = text[0] === 'R', u = t - 0.15, fly = ramp(u, 0, 0.6);
        if (!landed && u > 0.6) { landed = true; count = sum(turn + 1); unread = turn + 1; page.redraw(); badge.redraw(); }
        pic.forEach((m, i) => { m.visible = i === k; m.scale.setScalar(1.35); m.rotation.y = sin(t * 1.3) * 0.4; });
        inside.forEach((m, i) => {
          const was = HAD[max(0, turn)][i];
          const going = i === k, a = going ? (gone ? 1 - fly : fly) : was;
          m.visible = turn >= 0 && (going ? a > 0.02 : !!was);
          m.position.set(MathUtils.lerp(pic[i].position.x, bx - 0.7 + i * 1.4, a), MathUtils.lerp(pic[i].position.y, 0.8, a) + sin(PI * a) * 1.6, MathUtils.lerp(1, bz, a) + sin(PI * a));
          m.scale.setScalar(going && gone ? max(0.01, min(1, a * 3)) : 1);
        });
        signs.visible = k === null;
        signs.position.set(pic[0].position.x, Y - 1.75 + max(0, sin(min(1, u / 0.6) * PI * 2)) * 0.4, 0.7); signs.scale.setScalar(max(0.01, pop(u * 3)) * 1.15);
        const ring = max(0, 1 - max(0, u - 0.6) / 1.5) * (u > 0.6 ? 1 : 0);
        bell.rotation.z = sin((u - 0.6) * 22) * 0.5 * ring;
        badge.mesh.visible = unread > 0; badge.mesh.scale.setScalar(1 + ring * 0.35);
        const slide = pop((u - 0.6) * 2.6);
        toast.mesh.visible = turn >= 0 && u > 0.6;
        toast.mesh.position.set(X, Y + H / 2 - 1.05 + (1 - slide) * 2.4, 0.75);
      },
    };
  });

  // --- Lead the team.
  exhibit('team', () => {
    const N = 24, COLS = 4, K = by(1, 0.98), wx = by(6, 1), wy = by(0.75, 5.6), pileX = by(-7.6, -3.9), mx = by(-0.6, 2.7), mz = by(-0.9, -0.6), leadAt = new Vector3(by(-4.4, -0.9), 0, by(1, 1.4));
    const cardParts = (hue, tick) => solid([box(1.42, 0.78, 0.15, 0.05), hue], ...(tick ? [[at(extrude(TICK, 0.08), [0, -0.04, 0.09], [0, 0, 0], 0.5), INK]] : [-0.16, 0.12].map((y) => [at(box(0.9, 0.09, 0.05, 0.01), [-0.05, y, 0.07]), INK])));
    const waiting = kit.track(cardParts(HUE.pipeline)), merged = kit.track(cardParts(GOOD, true));
    kit.model([[at(box(COLS * 1.52 + 0.4, 6 * 0.86 + 0.4, 0.3, 0.12), [wx, wy + 2.5 * 0.86, -0.25]), c.deep], ...(upright ? [] : [[at(box(COLS * 1.52 + 0.7, 0.3, 1.2, 0.1), [wx, 0.15, -0.2]), INK]])]);
    kit.label('The project', wx, wy + 5.45, 0, { size: 0.58 });
    kit.label('Waiting for review', pileX, by(5.4, 5), 0, { size: by(0.54, 0.46), wrap: by(20, 2.6) });
    kit.model([[at(puck(1.05, 0.2, 0.06, 32), [mx, 1, mz]), WHITE], [at(cylinder(0.16, 0.3, 0.95, 14), [mx, 0.48, mz]), INK], [at(box(2, 0.14, 1.5, 0.04), [pileX, 0.07, 0]), INK]]);
    const team = [0, 1, 2, 3].map((i) => { const a = PI * (1.12 + i * 0.253); return person(ink, mx + cos(a) * 1.85, mz + sin(a) * 1.5, 1.1); });
    const lead = person(paint, leadAt.x, leadAt.z, 1.3);
    kit.label('Weekly meeting', mx, 0.4, mz + by(2.9, 2.6), { size: by(0.54, 0.46) });
    const cards = Array.from({ length: N }, (_, i) => ({ m: put(waiting, paint), home: new Vector3(pileX + sin(i * 5) * 0.1, 0.24 + (N - 1 - i) * 0.17, 0), slot: new Vector3(wx + ((i % COLS) - (COLS - 1) / 2) * 1.52, wy + floor(i / COLS) * 0.86, 0.02) }));
    const desk = new Vector3(leadAt.x, by(2.9, 3), leadAt.z + 0.2);
    return {
      hint: 'More than 20 changes were waiting. Each one is read, ticked and merged.',
      update(dt, t) {
        let busy = 0;
        cards.forEach(({ m, home, slot }, i) => {
          const u = t - 0.35 - i * 0.085, a = ramp(u, 0, 0.3), b = ramp(u, 0.36, 0.72);
          m.geometry = u > 0.33 ? merged : waiting;
          if (b > 0) m.position.lerpVectors(desk, slot, b); else m.position.lerpVectors(home, desk, a);
          m.position.z += sin(PI * b) * 0.8;
          m.rotation.set(-PI / 2 * (1 - a), sin(i * 3) * 0.12 * (1 - a), 0);
          m.scale.setScalar(K * (1 + sin(PI * a) * 0.1));
          if (u > 0.2 && u < 0.45) busy = 1;
        });
        const end = t - 0.35 - N * 0.085 - 0.6;
        lead.rotation.z = busy ? sin(t * 33) * 0.07 : 0;
        lead.position.y = end > 0 && end < 1.4 ? abs(sin(end * 6.7)) * 0.5 : 0;
        team.forEach((g, i) => { g.position.y = end > 0 && end < 1.4 ? abs(sin(end * 6.7 - i * 0.5)) * 0.45 : max(0, sin(t * 2.2 - i * 1.5) - 0.7) * 0.5; });
      },
    };
  });

  const rig = makeStageCamera({
    ...(short ? { pos: [7.2, 6.4, 23.4], look: [7.2, 3.6, 0] } : { pos: [0, 6.6, 20.8], look: [0, 3.9, 0] }), fov: 40, yaw: 0.25, pitch: 0.1,
    portrait: { pos: [0, 9.5, 30], look: [0, 5.1, 0] }, portraitAspect0: 0.46,
  });

  let current = 'compare', grabbed = -1, seen = 0;
  const open = (id) => { current = id; sets[id].t = 0; sets[id].start?.(); };
  const parts = kit.parts(Object.fromEntries(Object.keys(sets).map((id) => [id, () => open(id)])));

  // Dragging a price needs the pointer itself, not just taps. Rooms are built
  // before they are entered, so this listens only while the room is running.
  const el = ctx.renderer.domElement, ray = new Raycaster(), spot = new Vector2();
  const aim = (e) => { const r = el.getBoundingClientRect(); ray.setFromCamera(spot.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), rig.camera); return ray; };
  const down = (e) => { if (current === 'forecast' && sets.forecast.k === 1 && performance.now() - seen < 250) grabbed = hold.grab(aim(e), -1); };
  const drag = (e) => { if (grabbed >= 0) hold.grab(aim(e), grabbed); };
  const drop = () => { grabbed = -1; };
  const on = [['pointerdown', down], ['pointermove', drag], ['pointerup', drop], ['pointercancel', drop]];
  on.forEach(([type, fn]) => el.addEventListener(type, fn));
  kit.track({ dispose: () => on.forEach(([type, fn]) => el.removeEventListener(type, fn)) });

  return {
    scene, camera: rig.camera, parts,
    onPointerDown(hit) {
      const set = sets[current];
      if (!hit.intersectObject(set.group, true)[0]) return;
      if (!parts.active) parts.pick(current); // then whatever was tapped
      if (!set.tap?.(hit)) parts.pick(current);
    },
    hud: () => ({ hint: parts.active ? sets[current].hint : 'Pick a part below. The shops and prices are made up.' }),
    update(dt, t, io) {
      seen = performance.now();
      rig.update(grabbed >= 0 ? null : io, dt);
      // The old exhibit goes down first, then the new one comes up.
      const busy = Object.entries(sets).some(([id, s]) => id !== current && s.k > 0);
      for (const [id, s] of Object.entries(sets)) {
        const now = id === current;
        if (!now || !busy) s.k = MathUtils.clamp(s.k + (now ? dt * 3.6 : -dt * 7), 0, 1);
        s.group.visible = s.k > 0;
        if (!s.group.visible) continue;
        s.group.position.y = s.lift || 0;
        s.group.scale.setScalar(max(0.001, now ? over(s.k) : s.k));
        if (now && s.k > 0.6) s.t += dt;
        s.update(dt, s.t);
      }
      kit.finish(rig.camera);
    },
    dispose: kit.dispose,
  };
}
