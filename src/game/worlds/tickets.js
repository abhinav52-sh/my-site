import { CircleGeometry, Group, Mesh, RingGeometry, SphereGeometry, Vector3 } from 'three';
import { HUE, INK, WHITE, css, mix } from '../palette.js';
import { solid } from '../look/solid.js';
import { at, ball, box, cylinder, extrude, lathe, puck, roundRect } from '../look/forms.js';
import { ticket } from '../look/models.js';
import { font, isUpright, makeStageCamera, pocketKit } from './common.js';

// Ticket app: a buyer's phone, a seller's phone, the website and what stands
// behind them. Each part of the work has its own arrangement (POSES); things
// grow, move and shrink between them. The buttons painted on the screens work.
//
// The screens are drawn, not captured, and the events are the made-up ones of
// the site's own demo (the first hint says so).

const EVENTS = [
  ['Harbour Lights', 'Music', 'Sat 14 Mar', 'Pier Hall', 48], ['Night Market Comedy', 'Comedy', 'Fri 20 Mar', 'The Cellar', 25],
  ['City Finals', 'Sports', 'Sun 22 Mar', 'North Arena', 60], ['Paper Boats', 'Theatre', 'Thu 26 Mar', 'Little Theatre', 35],
  ['Low Tide', 'Music', 'Sat 28 Mar', 'Warehouse 9', 30], ['Open Mic Final', 'Comedy', 'Wed 1 Apr', 'The Cellar', 15],
  ['Coastal Cup', 'Sports', 'Sat 4 Apr', 'Bay Oval', 42], ['The Long Way Up', 'Theatre', 'Fri 10 Apr', 'Pier Hall', 38],
].map(([title, kind, when, venue, price], art) => ({ title, kind, when, venue, price, art }));
const HUES = [['#3b2a8c', '#ff9fc6'], ['#d3246f', '#ffcd42'], ['#0a6fbd', '#8bdb90'], ['#ffcd42', '#6440d6'], ['#0b2027', '#74c6f8'], ['#ff8a5c', '#0b2027'], ['#1c8540', '#fff3c4'], ['#ff9fc6', '#3b2a8c']];
const SAY = {
  buyer: ['Are they still on sale?', 'Are they seated together?', 'Great, thank you!'],
  seller: ['Yes, they are.', 'Yes, near the front.', 'Enjoy the show!'],
};

const W = 460, H = 900, PW = 2.5, PH = (PW * H) / W;       // a phone, painted and real
const WW = 760, WH = 560, SW = 4.6, SH = (SW * WH) / WW;   // the website
const PAD = 32, IN = W - PAD * 2, LIST = 150, CARD = 292;  // the list of events
const FIRST = 3;                                           // events that load behind the opening screen

// Where things stand in each part: [x, y, scale]. What is not named is away.
const POSES = {
  wide: {
    signin: { buyer: [-1.9, 0, 1], seller: [1.9, 0, 1] },
    browse: { buyer: [-3.2, 0, 1.12], wall: [2.5, 0.3, 1.08] },
    near: { buyer: [-3.9, 0, 1.08], board: [1.9, 0.1, 1.06] },
    pay: { buyer: [-4.4, 0, 1.04], server: [0.1, -0.75, 1], bank: [4.5, -0.55, 1] },
    chat: { buyer: [-2.5, 0, 1.04], seller: [2.5, 0, 1.04] },
    shared: { buyer: [-5.6, 0, 0.92], seller: [-2.9, 0, 0.92], db: [-0.2, -0.3, 0.9], web: [3.55, 0.6, 1] },
  },
  // a phone held sideways: the words take the bottom right
  short: {
    signin: { buyer: [-0.2, -0.35, 0.95], seller: [3.1, -0.35, 0.95] },
    browse: { buyer: [-4.4, -0.35, 1], wall: [1.4, 0.55, 0.95] },
    near: { buyer: [-4.6, -0.35, 1], board: [1.3, -0.15, 0.92] },
    pay: { buyer: [-4.6, -0.35, 1], server: [-0.6, -0.95, 0.9], bank: [3.2, -0.7, 0.85] },
    chat: { buyer: [-2.7, -0.35, 0.95], seller: [2.2, -0.35, 0.95] },
    shared: { buyer: [-4.7, -0.35, 0.95], db: [-1.5, -0.6, 0.8], web: [2.35, 0.2, 0.92] },
  },
  tall: {
    signin: { buyer: [-1.62, -0.25, 1.14], seller: [1.62, -0.25, 1.14] },
    browse: { buyer: [-1.3, 0, 1.3], wall: [1.95, 0.1, 0.92] },
    near: { buyer: [-1.62, 0, 1.18], board: [1.7, -0.1, 0.62] },
    pay: { buyer: [-1.62, 0, 1.18], server: [1.68, 2, 0.62], bank: [1.68, -1.45, 0.72] },
    chat: { buyer: [-1.62, -0.25, 1.14], seller: [1.62, -0.25, 1.14] },
    shared: { buyer: [-1.72, 0, 1.12], web: [1.6, 1.5, 0.66], db: [1.6, -1.6, 0.76] },
  },
};
// The map of the "near" part: [x, z, reach] of what stands on it.
const HALL = [1.5, -0.45, 1.45], BLOCKS = [[-2.4, -1.45, 0.55, 0.8], [-1.25, -1.5, 0.5, 1.15], [-0.2, 1.55, 0.5, 0.7], [-2.35, 0.2, 0.45, 0.6], [2.45, 1.6, 0.45, 0.75]];
const START = [-2.6, 1.35], WALK = 2.3;

// --- Painting. Every poster is drawn from a few shapes, 300 by 130.
const words = (g, text, x, y, size, { weight = 650, room = Infinity, color = INK, align = 'left' } = {}) => {
  g.font = font(weight, size);
  const w = g.measureText(text).width;
  if (w > room) g.font = font(weight, Math.floor((size * room) / w));
  g.textAlign = align; g.fillStyle = css(color); g.fillText(text, x, y); g.textAlign = 'left';
};
const pill = (g, x, y, w, h, r, fill) => { g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
const disc = (g, x, y, r, fill) => { g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const stroke = (g, pts, width, color = css(INK)) => { g.strokeStyle = color; g.lineWidth = width; g.lineCap = g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
function poster(g, e, x, y, w, h, r = 22) {
  const [a, b] = HUES[e.art], s = Math.max(w / 300, h / 130);
  g.save();
  g.beginPath(); g.roundRect(x, y, w, h, r); g.clip();
  g.fillStyle = a; g.fillRect(x, y, w, h);
  g.translate(x + w / 2, y + h / 2); g.scale(s, s); g.translate(-150, -65);
  g.fillStyle = g.strokeStyle = b;
  if (e.kind === 'Music') for (let i = 0; i < 13; i++) { const k = 18 + 52 * Math.abs(Math.sin(i * 1.3 + e.art)); pill(g, 10 + i * 22, 100 - k, 13, k, 6.5, b); }
  if (e.kind === 'Sports') { g.lineWidth = 7; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(150, 70, 14 + i * 17, 0, 7); g.stroke(); } }
  if (e.kind === 'Comedy') { disc(g, 105, 46, 16, b); disc(g, 195, 46, 16, b); g.lineWidth = 13; g.lineCap = 'round'; g.beginPath(); g.moveTo(80, 78); g.quadraticCurveTo(150, 144, 220, 78); g.stroke(); }
  if (e.kind === 'Theatre') { for (const k of [0, 1]) { g.save(); if (k) { g.translate(300, 0); g.scale(-1, 1); } g.beginPath(); g.moveTo(0, 0); g.lineTo(82, 0); g.quadraticCurveTo(72, 90, 0, 122); g.fill(); g.restore(); } disc(g, 150, 88, 24, b); }
  g.restore();
}

export function buildTickets(ctx) {
  const kit = pocketKit('tickets', ctx);
  const { scene, c } = kit;
  const soft = css(c.lift), hue = css(c.hue), ink = css(INK), grey = mix(INK, WHITE, 0.4);
  // (no dark edge under it: the buttons lie there)
  const floor = kit.model([[at(extrude(roundRect(17, 8.4, 1.4, 8), 0.34, 0.06), [0, -0.17, 1.6], [-Math.PI / 2, 0, 0]), c.lift]]);
  kit.sunlight(0, 0, 0, 9.5);

  // --- What is going on. `cues` are things to do later, `flights` things in the air.
  let mode = 'idle', clock = 0, tall = isUpright(), short = false, sel = 0;
  const cues = [], flights = [];
  const cue = (after, fn) => cues.push([clock + after, fn]);
  // Moves mesh from a to b (Vectors, or functions giving one), then calls end.
  function fly(mesh, a, b, time, end, { up = 0, s0 = 0, s1 = 0, turn = 0 } = {}) {
    const old = flights.findIndex((f) => f.mesh === mesh);
    if (old >= 0) flights.splice(old, 1);
    mesh.visible = true;
    flights.push({ mesh, a, b, time, end, up, s0, s1, turn, t: 0 });
  }
  const stop = () => { cues.length = 0; flights.forEach((f) => { f.mesh.visible = false; }); flights.length = 0; };

  // --- The things that come and go. Each is a group with a pose to move to.
  const things = {};
  const paint = kit.mat(c.white);
  const thing = (key, parts, top) => {
    const g = new Group(), t = { key, g, top, x: 0, y: 0, s: 0, now: 0, pop: 0 };
    if (parts) g.add(new Mesh(kit.track(solid(...parts)), paint));
    g.visible = false;
    scene.add(g);
    return (things[key] = t);
  };

  // --- Screens. `regions` are the buttons painted on one: tapping one calls act().
  const screens = [];
  function screen(key, parts, w, cw, ch, draw) {
    const sc = Object.assign(thing(key, parts, (w * ch) / cw / 2), { regions: [], press: null, touch: 1, w, h: (w * ch) / cw, cw, ch });
    sc.button = (g, id, text, x, y, bw, bh, { line = false, size = 38 } = {}) => {
      const down = sc.press === id;
      sc.regions.push({ id, x, y, w: bw, h: bh });
      if (line) { g.strokeStyle = ink; g.lineWidth = 5; g.beginPath(); g.roundRect(x + 2.5, y + 2.5, bw - 5, bh - 5, bh / 2); g.fillStyle = down ? hue : '#fff'; g.fill(); g.stroke(); } else pill(g, x, y, bw, bh, bh / 2, down ? css(c.deeper) : ink);
      words(g, text, x + bw / 2, y + bh / 2 + 2, size, { weight: 750, room: bw - 36, color: line ? INK : WHITE, align: 'center' });
    };
    const face = kit.screen(w, cw, ch, (g) => { sc.regions = []; draw(sc, g); });
    sc.mesh = face.mesh; sc.redraw = face.redraw;
    sc.finger = new Mesh(fingerGeo, fingerMat); // where a button was pressed
    sc.finger.visible = false; sc.finger.position.z = 0.05; sc.finger.renderOrder = 4;
    sc.g.add(face.mesh, sc.finger);
    screens.push(sc);
    return sc;
  }
  const fingerGeo = kit.track(new CircleGeometry(0.3, 28)), fingerMat = kit.basic(c.ink, 0.4);

  const title = (g, text, y = 108) => words(g, text, PAD, y, 48, { weight: 800, room: IN });
  const back = (sc, g, text) => { stroke(g, [[PAD + 20, 90], [PAD + 2, 108], [PAD + 20, 126]], 7); words(g, text, PAD + 46, 110, 42, { weight: 800, room: IN - 50 }); sc.regions.push({ id: 'back', x: 0, y: 66, w: 170, h: 84 }); };
  const field = (g, label, y, text) => { words(g, label, PAD, y, 30); pill(g, PAD, y + 26, IN, 78, 20, soft); words(g, text, PAD + 24, y + 67, 34, { room: IN - 40 }); };
  const tick = (g, x, y, r) => { disc(g, x, y, r, css(HUE.robot)); stroke(g, [[x - r * 0.42, y + r * 0.02], [x - r * 0.1, y + r * 0.34], [x + r * 0.45, y - r * 0.32]], r * 0.2); };
  const stub = (g, x, y, s) => { // a ticket, on the opening screen
    g.save(); g.translate(x, y); g.rotate(-0.16); g.scale(s, s);
    pill(g, -110, -62, 220, 124, 18, '#fff'); disc(g, -110, 0, 20, hue); disc(g, 110, 0, 20, hue);
    g.fillStyle = ink; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? 18 : 40; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.fill();
    g.restore();
  };

  const VIEW = {
    splash(sc, g) { pill(g, 0, 0, W, H, 0, hue); stub(g, W / 2, 400, 1.35); words(g, 'Tickets', W / 2, 580, 64, { weight: 800, align: 'center' }); },
    login(sc, g) {
      title(g, 'Sign in', 130);
      field(g, 'Email', 206, 'sam@example.com'.slice(0, Math.round(sc.typed * 15)));
      field(g, 'Password', 346, '* '.repeat(Math.round(sc.pass * 8)));
      sc.button(g, 'signin', 'Sign in', PAD, 482, IN, 88);
      sc.button(g, 'apple', 'Sign in with Apple', PAD, 588, IN, 88, { line: true, size: 36 });
      words(g, 'Forgot password?', W / 2, 748, 34, { weight: 700, align: 'center' });
      const w = g.measureText('Forgot password?').width;
      g.fillRect(W / 2 - w / 2, 770, w, 4);
      if (sc.press === 'forgot') { g.globalAlpha = 0.5; pill(g, 60, 712, W - 120, 72, 36, hue); g.globalAlpha = 1; }
      sc.regions.push({ id: 'forgot', x: 40, y: 700, w: W - 80, h: 100 });
    },
    mailed(sc, g) { title(g, 'Check your', 300); title(g, 'email', 356); words(g, 'A link is on its way.', PAD, 430, 34, { room: IN }); },
    reset(sc, g) {
      title(g, 'New password', 200);
      field(g, 'Password', 290, '* '.repeat(Math.round(sc.pass * 8)));
      sc.button(g, 'save', 'Save', PAD, 430, IN, 92);
    },
    hello(sc, g) { tick(g, W / 2, 370, 88); words(g, 'Signed in', W / 2, 530, 52, { weight: 800, align: 'center' }); },
    home(sc, g) {
      g.save(); g.beginPath(); g.rect(0, LIST, W, H - LIST); g.clip();
      for (let i = 0; i <= sc.shown && i < EVENTS.length; i++) {
        const y = LIST + 8 + i * CARD - sc.scroll, e = EVENTS[i];
        if (y > H || y < LIST - CARD) continue;
        if (i === sc.shown) { pill(g, PAD, y, IN, 176, 22, soft); pill(g, PAD, y + 196, 260, 28, 14, soft); pill(g, PAD, y + 236, 170, 22, 11, soft); continue; } // still loading
        poster(g, e, PAD, y, IN, 176);
        words(g, `$${e.price}`, W - PAD, y + 208, 36, { weight: 800, align: 'right' });
        words(g, e.title, PAD, y + 208, 36, { weight: 750, room: IN - 90 });
        words(g, e.venue, PAD, y + 248, 29, { weight: 550 });
        const from = Math.max(LIST, y);
        sc.regions.push({ id: `ev:${i}`, x: 0, y: from, w: W, h: y + CARD - 20 - from });
      }
      g.restore();
      title(g, 'Find an event');
    },
    event(sc, g) {
      const e = EVENTS[sel];
      back(sc, g, 'Event');
      poster(g, e, PAD, 164, IN, 226);
      words(g, e.title, PAD, 440, 46, { weight: 800, room: IN });
      words(g, e.when, PAD, 498, 34, { weight: 550 }); words(g, e.venue, PAD, 544, 34, { weight: 550 });
      words(g, `$${e.price}`, W - PAD, 522, 52, { weight: 800, align: 'right' });
      sc.button(g, 'buy', 'Buy ticket', PAD, 620, IN, 92, { size: 42 });
      sc.button(g, 'ask', 'Ask the seller', PAD, 732, IN, 92, { line: true });
    },
    checking(sc, g) {
      poster(g, EVENTS[sel], PAD, 100, IN, 226);
      words(g, 'Checking the', W / 2, 440, 46, { weight: 800, align: 'center' }); words(g, 'payment', W / 2, 496, 46, { weight: 800, align: 'center' });
      for (let i = 0; i < 3; i++) disc(g, W / 2 - 60 + i * 60, 600, 16, i === sc.beat % 3 ? ink : hue);
    },
    booked(sc, g) { pill(g, 0, 0, W, H, 0, soft); tick(g, W / 2, 180, 62); words(g, 'Ticket booked', W / 2, 296, 50, { weight: 800, room: IN, align: 'center' }); sc.regions.push({ id: 'again', x: 0, y: 0, w: W, h: H }); },
    unpaid(sc, g) {
      disc(g, W / 2, 230, 74, css(HUE.pipeline)); stroke(g, [[W / 2 - 26, 204], [W / 2 + 26, 256]], 15); stroke(g, [[W / 2 + 26, 204], [W / 2 - 26, 256]], 15);
      words(g, 'Not paid', W / 2, 380, 54, { weight: 800, align: 'center' });
      words(g, 'So nothing is booked.', W / 2, 444, 34, { room: IN, align: 'center' });
      sc.button(g, 'buy', 'Try again', PAD, 540, IN, 92, { size: 42 });
    },
    listing(sc, g) {
      title(g, 'Your listing');
      poster(g, EVENTS[sel], PAD, 164, IN, 226);
      words(g, EVENTS[sel].title, PAD, 440, 46, { weight: 800, room: IN });
      pill(g, PAD, 494, 172, 64, 32, css(HUE.robot)); words(g, 'On sale', PAD + 86, 528, 34, { weight: 700, align: 'center' });
    },
    chat(sc, g) {
      if (sc.key === 'buyer') back(sc, g, 'Seller'); else title(g, 'Buyer');
      pill(g, 0, 156, W, 66, 0, sc.same ? css(HUE.helmet) : soft);
      words(g, sc.same ? 'Same chat as before' : EVENTS[sel].title, PAD, 191, 32, { weight: 700, room: IN });
      const rows = sc.log.map((m) => {
        g.font = font(600, 36);
        const lines = [];
        for (const w of m.text.split(' ')) { const l = lines.length - 1, s = `${lines[l]} ${w}`; if (l >= 0 && g.measureText(s).width < 286) lines[l] = s; else lines.push(w); }
        return { ...m, lines, wide: Math.max(...lines.map((l) => g.measureText(l).width)) + 48, high: lines.length * 44 + 34 };
      });
      while (rows.reduce((n, r) => n + r.high + 16, 0) > 520) rows.shift();
      let y = 246;
      for (const r of rows) {
        const x = r.me ? W - PAD - r.wide : PAD;
        pill(g, x, y, r.wide, r.high, 28, r.me ? ink : soft);
        r.lines.forEach((l, i) => words(g, l, x + 24, y + 40 + i * 44, 36, { weight: 600, color: r.me ? WHITE : INK }));
        y += r.high + 16;
      }
      pill(g, PAD, 784, IN, 80, 40, sc.press === 'send' ? hue : soft);
      words(g, 'Message', PAD + 30, 826, 34, { color: grey });
      disc(g, W - PAD - 40, 824, 32, ink); stroke(g, [[W - PAD - 40, 838], [W - PAD - 40, 811]], 6, '#fff'); stroke(g, [[W - PAD - 51, 821], [W - PAD - 40, 810], [W - PAD - 29, 821]], 6, '#fff');
      sc.regions.push({ id: 'send', x: 0, y: 764, w: W, h: 136 });
    },
    // The same map the room shows, with north where the hall is.
    near(sc, g) {
      const X = (z) => W / 2 + z * 84, Y = (x) => 590 - x * 84;
      title(g, 'Near you');
      pill(g, PAD - 4, 300, IN + 8, 560, 30, soft);
      g.fillStyle = '#fff'; g.fillRect(X(0.3), 300, 46, 560); g.fillRect(PAD - 4, Y(-0.8), IN + 8, 46);
      for (const [x, z, r] of BLOCKS) pill(g, X(z) - r * 84, Y(x) - r * 84, r * 168, r * 168, 12, css(c.deep));
      g.globalAlpha = 0.75; disc(g, X(HALL[1]), Y(HALL[0]), HALL[2] * 84, inside ? css(HUE.helmet) : '#fff'); g.globalAlpha = 1;
      g.strokeStyle = ink; g.lineWidth = 5; g.beginPath(); g.arc(X(HALL[1]), Y(HALL[0]), HALL[2] * 84, 0, 7); g.stroke();
      pill(g, X(HALL[1]) - 30, Y(HALL[0]) - 30, 60, 60, 10, ink);
      disc(g, X(walker.z), Y(walker.x), 27, '#fff'); disc(g, X(walker.z), Y(walker.x), 19, css(0x0a6fbd));
      if (sc.notice > 0) { // drops in from the top edge
        const y = -190 + sc.notice * 252;
        pill(g, 18, y, W - 36, 186, 34, ink);
        disc(g, 78, y + 93, 30, css(HUE.helmet)); disc(g, 78, y + 93, 12, ink);
        words(g, 'You are near', 126, y + 66, 38, { color: WHITE, room: W - 170 }); words(g, 'Pier Hall', 126, y + 120, 48, { weight: 800, color: WHITE, room: W - 170 });
      }
    },
    shelf(sc, g) {
      title(g, 'Tickets');
      pair.forEach((e, i) => {
        const y = 156 + i * 364;
        poster(g, EVENTS[e], PAD, y, IN, 168);
        words(g, EVENTS[e].title, PAD, y + 204, 40, { weight: 750, room: IN });
        offer(sc, g, i, PAD, y + 238, IN, 84);
      });
    },
  };
  // Buy, or Sold: the same on a phone and on the website.
  const offer = (sc, g, i, x, y, w, h, size = 46) => {
    if (!sc.sold[i]) { sc.button(g, `sell:${i}`, 'Buy', x, y, w, h, { size }); return; }
    pill(g, x, y, w, h, h / 2, css(HUE.helmet)); words(g, 'Sold', x + w / 2, y + h / 2 + 2, size, { weight: 800, align: 'center' });
  };

  const pair = [0, 2], truth = [false, false];
  const phone = (key, r, notch) => {
    const shell = [[at(extrude(roundRect(PW + 0.2, PH + 0.2, r / 170 + 0.06, 8), 0.34, 0.07), [0, 0, -0.18]), INK], [at(box(0.09, 0.6, 0.14, 0.03), [PW / 2 + 0.12, 0.8, -0.18]), INK]];
    const sc = screen(key, shell, PW, W, H, (s, g) => {
      g.save(); g.beginPath(); g.roundRect(0, 0, W, H, r); g.clip();
      g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
      VIEW[s.view || 'login'](s, g);
      g.restore();
      if (notch) pill(g, W / 2 - 58, 20, 116, 32, 16, ink); else disc(g, W / 2, 36, 13, ink);
    });
    return sc;
  };
  const fresh = () => ({ view: 'login', typed: 0, pass: 0, typing: null, scroll: 0, shown: FIRST, notice: 0, log: [], same: false, beat: 0, sold: [false, false] });
  let inside = false;
  const walker = new Vector3(START[0], 0, START[1]), goal = new Vector3().copy(walker);
  const blank = fresh();
  VIEW.login = ((draw) => (sc, g) => draw({ ...blank, ...sc }, g))(VIEW.login); // (painted once before it has a state)
  const buyer = Object.assign(phone('buyer', 58, true), fresh()), seller = Object.assign(phone('seller', 30, false), fresh());
  const phones = [buyer, seller];
  const web = screen('web', [
    [at(extrude(roundRect(SW + 0.24, SH + 0.24, 0.22), 0.34, 0.07), [0, 0, -0.18]), INK], [at(box(1.1, 0.9, 0.24, 0.05), [0, -SH / 2 - 0.3, -0.25]), INK], [at(puck(1, 0.14, 0.05), [0, -SH / 2 - 0.68, -0.1]), INK],
  ], SW, WW, WH, (sc, g) => {
    pill(g, 0, 0, WW, WH, 18, '#fff');
    pill(g, 0, 0, WW, 66, [18, 18, 0, 0], soft);
    for (let i = 0; i < 3; i++) disc(g, 40 + i * 32, 33, 10, ink);
    pair.forEach((e, i) => {
      const x = 28 + i * 362;
      poster(g, EVENTS[e], x, 96, 342, 226);
      words(g, EVENTS[e].title, x, 372, 50, { weight: 800, room: 342 });
      offer({ ...sc, sold: sc.sold || truth }, g, i, x, 418, 342, 112, 62);
    });
  });
  web.sold = [false, false];
  const show = (sc, view, more) => { Object.assign(sc, { view }, more); sc.redraw(); };

  // --- Behind the screens: our server, the payment company, the shared database.
  thing('server', [
    [box(2.1, 3, 1.4, 0.14), INK],
    ...[0.95, 0, -0.95].flatMap((y) => [[at(box(1.76, 0.72, 0.12, 0.05), [0, y, 0.7]), WHITE], [at(box(0.8, 0.12, 0.06, 0.02), [-0.34, y, 0.77]), INK], [at(ball(0.11, 12), [0.62, y, 0.76]), HUE.robot]]),
  ], 1.5);
  const bank = thing('bank', [
    [at(box(3.1, 0.3, 1.6, 0.06), [0, -1.45, 0]), INK], [at(box(2.7, 1.7, 0.7, 0.04), [0, -0.5, -0.3]), c.deep], [at(box(3, 0.24, 1.5, 0.05), [0, 0.5, 0]), INK],
    ...[-1.15, -0.4, 0.4, 1.15].map((x) => [at(cylinder(0.17, 0.17, 1.75, 16), [x, -0.45, 0.45]), WHITE]),
    [at(extrude([[-1.6, 0], [1.6, 0], [0, 1.15]], 1.4, 0.06), [0, 0.6, 0]), WHITE],
  ], 1.75);
  const lie = [Math.PI / 2, 0, 0], bar = (w, x, y, r) => [at(box(w, 0.13, 0.1, 0.03), [x, y, 0.12], [0, 0, r]), INK];
  const lamps = [
    [[at(puck(0.52, 0.2, 0.05), [0, 0, 0], lie), HUE.pipeline], bar(0.6, 0, 0, 0.785), bar(0.6, 0, 0, -0.785)],
    [[at(puck(0.52, 0.2, 0.05), [0, 0, 0], lie), HUE.robot], bar(0.28, -0.15, -0.06, -0.785), bar(0.52, 0.1, 0.02, 0.86)],
  ].map((p) => { const m = new Mesh(kit.track(solid(...p)), paint); m.position.set(0, 1.0, 0.85); bank.g.add(m); return m; });
  let paid = true, lit = 0; // what the payment company answers
  const answer = (yes) => { paid = yes; lamps[0].visible = !yes; lamps[1].visible = yes; lit = 1; };
  answer(true);
  thing('db', [0, 1, 2].flatMap((i) => [[at(puck(1, 0.72, 0.1), [0, -0.85 + i * 0.85, 0]), WHITE], [at(puck(0.94, 0.2, 0.02), [0, -0.43 + i * 0.85, 0]), INK]]).slice(0, 5).concat([[at(ball(0.1, 10), [0.4, -0.85, 0.9]), HUE.robot], [at(ball(0.1, 10), [0.4, 0, 0.9]), HUE.robot], [at(ball(0.1, 10), [0.4, 0.85, 0.9]), HUE.robot]]), 1.25);

  // --- The events waiting to be loaded: a wall of posters. A copy flies to the phone.
  const wall = thing('wall', null, 2.2);
  const tileBack = kit.track(solid([at(extrude(roundRect(1.5, 1.2, 0.16), 0.16, 0.04), [0, 0, -0.1]), INK]));
  const tiles = EVENTS.map((e, i) => {
    const group = new Group(), face = kit.screen(1.4, 280, 220, (g) => poster(g, e, 0, 0, 280, 220, 26)).mesh;
    group.add(new Mesh(tileBack, paint), face);
    wall.g.add(group);
    const copy = new Mesh(face.geometry, face.material);
    copy.visible = false; copy.renderOrder = 6; scene.add(copy);
    return { group, face, copy, i, on: 1 };
  });
  const from = (o) => o.getWorldPosition(new Vector3());

  // --- The map: a tilted board, Pier Hall, the area round it and someone walking.
  const board = thing('board', null, 2.3), land = new Group();
  board.g.add(land);
  const flat = [-Math.PI / 2, 0, 0];
  const ground = new Mesh(kit.track(solid(
    [at(extrude(roundRect(6.5, 4.7, 0.4, 8), 0.3, 0.06), [0, -0.16, 0], flat), WHITE],
    [at(box(6.5, 0.02, 0.55), [0, 0, 0.55]), c.lift], [at(box(0.55, 0.02, 4.7), [-0.55, 0, 0]), c.lift],
    ...BLOCKS.map(([x, z, r, h]) => [at(box(r * 1.7, h, r * 1.7, 0.07), [x, h / 2, z]), c.deep]),
  )), paint);
  const hall = new Mesh(kit.track(solid([at(box(1.15, 0.7, 0.9, 0.05), [0, 0.35, 0]), INK], [at(extrude([[-0.72, 0], [0.72, 0], [0, 0.55]], 1.1, 0.04), [0, 0.7, 0]), HUE.helmet])), paint);
  hall.position.set(HALL[0], 0, HALL[1] - 0.35);
  const area = new Mesh(kit.track(new CircleGeometry(HALL[2], 48).rotateX(-Math.PI / 2)), kit.basic(HUE.helmet, 0.5));
  const edge = new Mesh(kit.track(new RingGeometry(HALL[2] - 0.07, HALL[2], 64).rotateX(-Math.PI / 2)), kit.basic(INK, 0.9));
  area.position.set(HALL[0], 0.03, HALL[1]); edge.position.set(HALL[0], 0.04, HALL[1]);
  const person = new Mesh(kit.track(solid(
    [lathe([[0, 0], [0.24, 0], [0.26, 0.08], [0.14, 0.62], [0, 0.66]], 20), 0x0a6fbd], [at(ball(0.2, 16), [0, 0.8, 0]), INK], [at(box(0.14, 0.24, 0.05, 0.02), [0.2, 0.5, 0.2]), WHITE],
  )), paint);
  land.add(ground, hall, area, edge, person);
  let glow = 0;

  // --- What travels: a ball on a wire, words over it, an envelope, a real ticket.
  const ballGeo = kit.track(new SphereGeometry(0.19, 16, 12)), ballMat = kit.basic(c.ink);
  const balls = Array.from({ length: 5 }, () => { const m = new Mesh(ballGeo, ballMat); m.visible = false; scene.add(m); return m; });
  const wireGeo = kit.track(solid([cylinder(0.045, 0.045, 1, 8), INK])), wires = [0, 1, 2].map(() => { const m = new Mesh(wireGeo, paint); m.visible = false; scene.add(m); return m; });
  const LINKS = { pay: [['buyer', 'server'], ['server', 'bank']], shared: [['seller', 'db'], ['buyer', 'db'], ['db', 'web']] };
  const behind = (o) => o.g.position.clone().setZ(-0.3); // so it comes out from behind them
  const send = (a, b, time, end) => fly(balls.find((m) => !m.visible) || balls[0], () => behind(things[a]), () => behind(things[b]), time, () => { things[b].pop = 1; end?.(); });
  const note = (text, size = 0.38) => { const m = kit.label(text, 0, 0, 0, { size, button: true }); m.visible = false; m.renderOrder = 8; return m; };
  const NOTES = { paid: note('I have paid'), ask: note('Was it paid?'), yes: note('Yes'), no: note('No') };
  const said = Object.fromEntries(['buyer', 'seller'].map((k) => [k, SAY[k].map((t) => note(t, 0.36))]));
  const speak = (key, a, b, time) => { // words pass over the wire, clear of what stands there
    const p = things[a].x, q = things[b].x, k = a === 'buyer' ? 0.62 : 0.42;
    const [u, v] = tall ? [new Vector3(1.6, 0.42, 1), new Vector3(1.6, 0.3, 1)] : [k, k + 0.16].map((n) => new Vector3(p + (q - p) * n, short ? 2.1 : 2.45, 0.4));
    fly(NOTES[key], u, v, time + 0.1);
  };
  const mail = kit.model([[box(1.5, 1, 0.14, 0.05), WHITE], [at(box(0.92, 0.08, 0.05, 0.02), [-0.36, 0.17, 0.08], [0, 0, -0.62]), INK], [at(box(0.92, 0.08, 0.05, 0.02), [0.36, 0.17, 0.08], [0, 0, 0.62]), INK]]);
  const pass = kit.model(ticket().map(([g, col]) => [at(g, [0, 1.3, 0]), col]));
  mail.visible = pass.visible = false;

  // --- The names. Each belongs to a thing and stands over it (or under it).
  const NAMES = [
    ['iPhone', 'buyer', 'signin'], ['Android', 'seller', 'signin'], ['Buyer', 'buyer', 'chat'], ['Seller', 'seller', 'chat'], ['Our server', 'server', 'pay'], ['Payment company', 'bank', 'pay', '', false], ['Payment company', 'bank', 'pay', 'under', true],
    ['iPhone', 'buyer', 'shared'], ['Android', 'seller', 'shared'], ['Database', 'db', 'shared', 'under'], ['Website', 'web', 'shared'], ['Pier Hall', 'board', 'near'],
  ].map(([text, of, part, under, narrow]) => ({ m: kit.label(text, 0, 0, 0, { size: narrow ? 0.31 : 0.38 }), of: things[of], part, under, narrow }));

  // --- The parts.
  const scenePart = () => (mode === 'idle' ? 'signin' : mode);
  function arrange() {
    const pose = POSES[tall ? 'tall' : short ? 'short' : 'wide'][scenePart()];
    for (const t of Object.values(things)) {
      const p = pose[t.key];
      if (p) { [t.x, t.y, t.s] = p; if (t.now < 0.02) t.g.position.set(t.x, t.y, 0); } else t.s = 0;
    }
    floor.position.set(0, tall ? -3.75 : -3.1, tall ? -0.4 : 0);
    floor.scale.x = tall ? 0.44 : short ? 1.7 : 1;
    // on a wide wall two rows of four, on a phone two columns
    tiles.forEach(({ group }, i) => (tall ? group.position.set((i % 2 ? 0.66 : -0.66) * 1.02, 2.35 - Math.floor(i / 2) * 1.5, 0) : group.position.set((i % 4 - 1.5) * 1.72, i < 4 ? 0.8 : -0.75, 0)));
    tiles.forEach(({ group }) => group.scale.setScalar(tall ? 0.86 : 1));
    land.rotation.y = tall ? Math.PI / 2 : 0; hall.rotation.y = -land.rotation.y;
    board.g.rotation.x = tall ? 1.05 : 0.82;
  }
  const enter = (next) => { stop(); pass.visible = false; mode = next; phones.forEach((p) => { p.press = null; p.typing = null; p.same = false; }); web.press = null; arrange(); };

  // A press the room makes itself: the finger lands, then the button acts.
  function press(sc, id) {
    point(sc, id);
    sc.press = id; sc.redraw();
    cue(0.2, () => { sc.press = null; sc.redraw(); act(sc, id); });
  }
  function point(sc, id) {
    const r = sc.regions.find((q) => q.id === id);
    if (!r) return;
    sc.finger.position.set(((r.x + r.w / 2) / sc.cw - 0.5) * sc.w, (0.5 - (r.y + r.h / 2) / sc.ch) * sc.h, 0.05);
    sc.touch = 0;
  }
  const type = (sc, ...keys) => { sc.typing = keys; };
  const letIn = (sc) => { show(sc, 'hello'); cue(0.6, () => show(sc, sc === buyer ? 'home' : 'listing', { scroll: 0, shown: FIRST })); };
  function post(sc) { // the password email: it lands on the phone and opens the app
    show(sc, 'mailed');
    fly(mail, () => new Vector3(sc.x * 0.2, 3.3, 1.6), () => sc.g.position.clone().add(new Vector3(0, -0.6, 0.7)), 0.75, () => {
      cue(0.3, () => { mail.visible = false; sc.pop = 1; show(sc, 'reset', { pass: 0 }); type(sc, 'pass'); });
    }, { up: 0.2, s0: 0.1, s1: 1 });
  }
  // The next event comes off the wall and into the list.
  function load(i, time, end) {
    const t = tiles[i];
    t.taken = true;
    fly(t.copy, () => from(t.face), () => buyer.g.position.clone().add(new Vector3(0, i < FIRST ? 0.6 - i * 0.6 : -1.7 * buyer.now, 0.4)), time, () => { t.copy.visible = false; end?.(); }, { up: 0.5, s0: 1, s1: 1.1 });
  }
  let auto = false, loading = false, glide = 0;
  const deepest = () => Math.max(0, Math.min(EVENTS.length, buyer.shown + 1) * CARD - (H - LIST) + 10);
  const inFront = () => new Vector3(buyer.g.position.x * 0.94, buyer.g.position.y - 0.82 * buyer.now, 0.75); // of the buyer's phone, as seen from here
  function pay() {
    stop(); pass.visible = false;
    show(buyer, 'checking');
    send('buyer', 'server', 0.55, () => {
      speak('ask', 'server', 'bank', 0.6);
      send('server', 'bank', 0.6, () => { lit = 1; cue(0.2, () => {
        speak(paid ? 'yes' : 'no', 'bank', 'server', 0.55);
        send('bank', 'server', 0.55, () => {
          if (!paid) { show(buyer, 'unpaid'); return; }
          fly(pass, () => things.server.g.position.clone().setZ(1), inFront, 0.75, () => { buyer.pop = 1; pass.visible = true; }, { up: 0.9, s0: 0.2, s1: tall ? 0.8 : 0.72, turn: Math.PI * 2 });
          cue(0.55, () => show(buyer, 'booked'));
        });
      }); });
    });
    speak('paid', 'buyer', 'server', 0.55);
  }
  const again = () => { pass.visible = false; show(buyer, 'event'); };
  const turn = { buyer: 0, seller: 0 };
  function say(sc) {
    const other = sc === buyer ? seller : buyer, n = turn[sc.key]++ % 3, text = SAY[sc.key][n];
    sc.same = false;
    sc.log.push({ me: true, text }); sc.redraw(); // yours shows at once
    const lift = (o) => () => new Vector3(o.g.position.x * (tall ? 0.45 : 1), o.g.position.y - 0.9, 1.1);
    fly(said[sc.key][n], lift(sc), lift(other), 0.55, () => {
      other.log.push({ me: false, text }); other.pop = 1;
      show(other, other === buyer && buyer.view === 'event' ? 'event' : 'chat');
      if (other === seller) cue(0.45, () => say(seller));
    }, { up: 1 });
  }
  function sell(sc, i) { // the database is told, then it tells the others
    if (mode !== 'shared' || truth[i]) return;
    truth[i] = true; sc.sold[i] = true; sc.pop = 1; sc.redraw();
    const src = sc.key;
    send(src, 'db', 0.45, () => ['buyer', 'seller', 'web'].filter((k) => k !== src && things[k].s > 0).forEach((k) => send('db', k, 0.45, () => { things[k].sold[i] = true; things[k].redraw(); })));
  }

  // What a painted button does.
  function act(sc, id) {
    const [what, n] = id.split(':');
    if (mode === 'idle') { mode = 'signin'; parts.done('signin'); }
    if (what === 'signin') { if (sc.typed < 1 || sc.pass < 1) { type(sc, 'typed', 'pass'); cue(1, () => letIn(sc)); } else letIn(sc); }
    else if (what === 'apple' || what === 'save') letIn(sc);
    else if (what === 'forgot') post(sc);
    else if (what === 'ev') { sel = +n; auto = false; show(buyer, 'event'); }
    else if (what === 'back') show(buyer, buyer.view === 'chat' ? 'event' : 'home');
    else if (what === 'buy') { if (mode === 'pay') pay(); else { buying = true; parts.pick('pay'); } }
    else if (what === 'again') again();
    else if (what === 'ask') { if (mode === 'chat') show(buyer, 'chat', { same: buyer.log.length > 0 }); else parts.pick('chat'); }
    else if (what === 'send') say(sc);
    else if (what === 'sell') sell(sc, +n);
  }
  let buying = false; // Buy was already pressed by the visitor

  const parts = kit.parts({
    signin() {
      enter('signin');
      phones.forEach((p) => show(p, 'login', { typed: 0, pass: 0 }));
      type(seller, 'typed');
      cue(0.35, () => press(buyer, 'apple'));
      cue(0.7, () => press(seller, 'forgot'));
      cue(2.75, () => press(seller, 'save'));
    },
    browse() {
      enter('browse');
      tiles.forEach((t) => { t.taken = false; });
      loading = true; auto = false; glide = 0;
      show(buyer, 'splash', { scroll: 0, shown: FIRST });
      for (let i = 0; i < FIRST; i++) cue(0.3 + i * 0.13, () => load(i, 0.4));
      cue(1.05, () => { loading = false; auto = true; show(buyer, 'home'); });
    },
    near() {
      enter('near');
      walker.set(START[0], 0, START[1]); goal.copy(walker); inside = false;
      show(buyer, 'near', { notice: 0 });
      cue(0.3, () => goal.set(HALL[0] - 0.25, 0, HALL[1] + 0.85));
    },
    pay() {
      enter('pay');
      answer(true);
      show(buyer, 'event');
      if (buying) { buying = false; cue(0.3, pay); } else cue(0.35, () => press(buyer, 'buy'));
    },
    chat() {
      enter('chat');
      turn.buyer = turn.seller = 0;
      show(buyer, 'event', { log: [] }); show(seller, 'listing', { log: [] });
      cue(0.3, () => press(buyer, 'ask'));
      cue(0.8, () => say(buyer));
      cue(2.9, () => press(buyer, 'back'));
      cue(3.5, () => press(buyer, 'ask'));
    },
    shared() {
      enter('shared');
      pair[0] = sel; pair[1] = sel === 2 ? 0 : 2; truth.fill(false);
      for (const p of phones) show(p, 'shelf', { sold: [false, false] });
      web.sold = [false, false]; web.redraw();
      cue(0.55, () => press(buyer, 'sell:0'));
      cue(2.1, () => press(web, 'sell:1'));
    },
  });

  // --- Dragging or rolling the list, at the speed of the finger.
  const canvas = ctx.renderer.domElement;
  let held = null;
  const down = (e) => { held = e.clientY; }, up = () => { held = null; };
  const canRoll = () => mode === 'browse' && buyer.view === 'home';
  const roll = (by) => { auto = false; glide = Math.min(deepest(), Math.max(0, glide + by)); };
  const move = (e) => { if (held === null) return; const by = held - e.clientY; held = e.clientY; if (canRoll() && by) roll((by * 2 * rig.camera.position.z * 0.384 * H) / (canvas.clientHeight * PH * buyer.now)); };
  const wheel = (e) => { if (canRoll()) roll(e.deltaY); };
  const EARS = { pointerdown: down, pointermove: move, pointerup: up, pointercancel: up, wheel };
  for (const [k, f] of Object.entries(EARS)) canvas.addEventListener(k, f, { passive: true });
  kit.track({ dispose() { for (const [k, f] of Object.entries(EARS)) canvas.removeEventListener(k, f); } });

  const rig = makeStageCamera({
    pos: [0, 0.5, 11.6], look: [0, 0, 0], fov: 42, yaw: 0.3, pitch: 0.12,
    portrait: { pos: [0, 0.6, 15.4], look: [0, 0, 0] },
  });
  arrange();
  const p0 = new Vector3(), p1 = new Vector3(), Y = new Vector3(0, 1, 0);
  const place = (v, out) => out.copy(typeof v === 'function' ? v() : v);

  return {
    scene, camera: rig.camera, parts,
    onPointerDown(ray) {
      for (const sc of screens) {
        if (sc.now < 0.3) continue;
        const uv = ray.intersectObject(sc.mesh)[0]?.uv;
        if (!uv) continue;
        const x = uv.x * sc.cw, y = (1 - uv.y) * sc.ch, hit = sc.regions.filter((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h).pop();
        if (hit) { cues.length = 0; if (sc.press) sc.press = null; point(sc, hit.id); act(sc, hit.id); }
        return;
      }
      if (mode === 'pay' && ray.intersectObject(bank.g, true)[0]) { bank.pop = 1; answer(!paid); if (buyer.view === 'booked') again(); }
      if (mode === 'shared' && ray.intersectObject(things.db.g, true)[0]) parts.pick('shared');
      if (mode === 'browse') { const t = tiles.find((q) => ray.intersectObject(q.face)[0]); if (t && buyer.view !== 'splash') act(buyer, `ev:${t.i}`); }
      if (mode === 'near') {
        const p = ray.intersectObject(ground)[0]?.point;
        if (p) { cues.length = 0; land.worldToLocal(p); goal.set(Math.min(3, Math.max(-3, p.x)), 0, Math.min(2.1, Math.max(-2.1, p.z))); }
      }
    },
    hud() {
      return { hint: {
        idle: 'Tap a button on a phone, or pick a part below. The screens are drawings and the events are made up.',
        signin: 'Apple sign-in, email, or a new password.',
        browse: 'Drag the list, or tap an event to open it.',
        near: 'Tap the map to walk somewhere else.',
        pay: 'Tap the payment company to change its answer, then buy again.',
        chat: 'Tap a message box to say more.',
        shared: truth[0] && truth[1] ? 'Sold on one, sold on all of them.' : 'Tap Buy on any screen.',
      }[mode] };
    },
    update(dt, t, io) {
      clock += dt;
      const { camera } = rig, rolling = canRoll();
      const up = camera.aspect < 1, low = !up && window.innerHeight < 480;
      if (up !== tall || low !== short) { tall = up; short = low; rig.focus(short ? [3.4, 0, 0] : null); arrange(); }
      rig.update(rolling ? { steer: io?.steer || 0, throttle: 0 } : io, dt);
      for (let i = 0; i < cues.length; i++) if (cues[i][0] <= clock) { const [[, fn]] = cues.splice(i, 1); i = -1; fn(); }

      const ease = 1 - Math.exp(-dt * 9);
      Object.values(things).forEach((o, i) => {
        o.now += (o.s - o.now) * ease;
        o.pop = Math.max(0, o.pop - dt * 3.2);
        o.g.visible = o.now > 0.02;
        o.g.position.x += (o.x - o.g.position.x) * ease;
        o.g.position.y += (o.y + Math.sin(clock * 1.3 + i * 1.7) * 0.035 - o.g.position.y) * ease;
        o.g.scale.setScalar(Math.max(0.001, o.now * (1 + Math.sin(o.pop * Math.PI) * 0.05)));
      });

      for (let i = flights.length - 1; i >= 0; i--) {
        const f = flights[i];
        f.t = Math.min(1, f.t + dt / f.time);
        const k = f.t * f.t * (3 - 2 * f.t);
        f.mesh.position.lerpVectors(place(f.a, p0), place(f.b, p1), k);
        f.mesh.position.y += Math.sin(k * Math.PI) * f.up;
        if (f.s0) f.mesh.scale.setScalar(f.s0 + (f.s1 - f.s0) * k);
        if (f.turn) f.mesh.rotation.y = f.turn * k;
        if (f.t < 1) continue;
        flights.splice(i, 1);
        f.mesh.visible = f.mesh === mail; // the envelope waits a moment
        f.end?.();
      }
      if (pass.visible && !flights.some((f) => f.mesh === pass)) { pass.position.copy(inFront()); pass.rotation.y = Math.sin(clock * 1.4) * 0.28; }

      for (const sc of phones) {
        if (sc.typing) {
          const key = sc.typing.find((q) => sc[q] < 1), was = Math.round(sc[key] * 15);
          if (!key) sc.typing = null; else { sc[key] = Math.min(1, sc[key] + dt * 2.2); if (Math.round(sc[key] * 15) !== was) sc.redraw(); }
        }
        if (sc.view === 'checking' && Math.floor(clock * 5) !== sc.beat) { sc.beat = Math.floor(clock * 5); sc.redraw(); }
      }
      for (const sc of screens) { sc.touch = Math.min(1, sc.touch + dt * 2.4); sc.finger.visible = sc.touch < 1; sc.finger.scale.setScalar(0.55 + Math.sin(sc.touch * Math.PI) * 0.6); }

      if (rolling) {
        if (auto) { glide = Math.min(deepest(), glide + dt * 760); if (buyer.shown === EVENTS.length && glide >= deepest()) auto = false; }
        else if (held === null && io?.throttle) roll(-io.throttle * dt * 900);
        const next = buyer.scroll + (glide - buyer.scroll) * (1 - Math.exp(-dt * 16));
        if (Math.abs(next - buyer.scroll) > 0.3) { buyer.scroll = next; buyer.redraw(); }
        if (!loading && buyer.shown < EVENTS.length && buyer.scroll > deepest() - CARD - 60) {
          loading = true;
          load(buyer.shown, 0.3, () => { buyer.shown++; loading = false; buyer.redraw(); });
        }
      }
      if (wall.g.visible) for (const q of tiles) { q.on += ((q.taken ? 0 : 1) - q.on) * ease; q.group.position.z = -0.5 * (1 - q.on); q.group.scale.setScalar((tall ? 0.86 : 1) * (0.8 + 0.2 * q.on)); }

      if (mode === 'near') {
        p0.copy(goal).sub(walker); const d = p0.length();
        if (d > 0.02) {
          walker.addScaledVector(p0, Math.min(1, (WALK * dt) / d));
          // round the buildings, not through them
          for (const [x, z, r] of [...BLOCKS, [HALL[0], HALL[1] - 0.35, 0.55]]) { const dx = walker.x - x, dz = walker.z - z, far = Math.hypot(dx, dz) || 0.01, keep = r + 0.3; if (far < keep) { walker.x = x + (dx / far) * keep; walker.z = z + (dz / far) * keep; } }
          person.rotation.y = Math.atan2(p0.x, p0.z);
        }
        const was = inside, drop = buyer.notice;
        inside = Math.hypot(walker.x - HALL[0], walker.z - HALL[1]) < HALL[2];
        if (inside && !was) { glow = 1; buyer.pop = 1; }
        buyer.notice = Math.min(1, Math.max(0, drop + (inside ? dt : -dt) * 4));
        if (d > 0.02 || drop !== buyer.notice || was !== inside) buyer.redraw();
        person.position.copy(walker); person.position.y = d > 0.05 ? Math.abs(Math.sin(clock * 11)) * 0.09 : 0;
        glow = Math.max(0, glow - dt * 1.4);
        area.material.opacity = inside ? 0.85 : 0.4 + Math.sin(clock * 3) * 0.12;
        edge.scale.setScalar(1 + Math.sin(glow * Math.PI) * 0.12);
      }
      lit = Math.max(0, lit - dt * 2.4);
      lamps.forEach((m) => m.scale.setScalar(1 + Math.sin(lit * Math.PI) * 0.4));

      wires.forEach((m, i) => {
        const [a, b] = (LINKS[mode]?.[i] || []).map((k) => things[k]);
        m.visible = !!a && a.now > 0.3 && b.now > 0.3;
        if (!m.visible) return;
        p0.copy(b.g.position).sub(a.g.position);
        m.position.copy(a.g.position).addScaledVector(p0, 0.5); m.position.z = -0.3;
        m.scale.y = p0.length(); m.quaternion.setFromUnitVectors(Y, p0.normalize());
      });
      const here = scenePart();
      for (const n of NAMES) {
        const o = n.of;
        n.m.visible = n.part === here && o.s > 0 && o.now > o.s * 0.8 && (n.narrow === undefined || n.narrow === tall);
        if (!n.m.visible) continue;
        if (o === board) { land.localToWorld(n.m.position.set(HALL[0] + (tall ? 1.25 : 0), tall ? 1.5 : 1.95, HALL[1] - (tall ? 0 : 0.35))); continue; }
        const below = n.under && tall;
        n.m.position.set(o.g.position.x, o.g.position.y + (below ? -1 : 1) * (o.top * o.now + 0.38), below ? 0.8 : 0.2);
      }
      kit.finish(camera);
    },
    dispose: kit.dispose,
  };
}
