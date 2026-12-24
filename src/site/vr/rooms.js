// The eight places, in the order of the page. Each one says where its dots go
// and what there is to hold, press and hear. Sample data is the page's own.
import { N } from '../shapes.js';
import { createRobot, METAL } from '../demos/robot-sim.js';
import { EVENTS, HUES } from '../demos/tickets.js';
import { ITEMS, SHOPS, forecast } from '../demos/discountmate.js';
import { PRODUCTS, RULES } from '../demos/iot.js';
import { federation, predict } from '../fed-core.js';
import * as M from './models.js';
import { FONT, css } from './panel.js';
import { tone } from './sound.js';
import { NONE, TAU, about, add, around, clamp, facing, len, matrix, mix, pitch, smooth, spiral, sub, times, turn, yaw } from './math.js';

const { INK, DARK, COLOUR } = M;
const CARD = [0.086, 0.212, 0.247], QUIET = [0.64, 0.74, 0.74], DEEP = [0.06, 0.165, 0.195], GOOD = [0.545, 0.859, 0.565], BAD = [1, 0.541, 0.361];
const T = M.TABLE.y;
const card = (g, W, H, r = 44) => { g.fillStyle = css(CARD); g.beginPath(); g.roundRect(0, 0, W, H, r); g.fill(); };
const type = (g, size, weight = 700, colour = INK) => { g.font = `${weight} ${size}px ${FONT}`; g.fillStyle = css(colour); };
const money = (x) => `$${x.toFixed(2)}`;

// ── the first room: the portrait ──
const portrait = (vr) => {
  const at = { size: 1.15, turn: 0, from: null };
  return {
    title: 'Abhinav Sharma', pad: [0, 3, 7], gather: true, made: 'portrait',
    say: 'Pull the trigger to gather dots, and let go to throw them. Use both hands to stretch or turn the portrait.',
    place: () => [0, 1.72, -2.3, at.size, at.turn],
    start() { at.size = 1.15; at.turn = 0; at.from = null; },
    frame(dt) {
      const [a, b] = vr.hands.filter((h) => h.free); this.gather = !b;
      if (!b) { at.from = null; if (Math.abs(at.size - 1.15) + Math.abs(at.turn) > 0.002 && !a) { at.size += (1.15 - at.size) * dt * 0.5; at.turn -= at.turn * dt * 0.5; } return; }
      const d = sub(b.at, a.at), wide = len(d), way = Math.atan2(-d[2], d[0]);
      if (!at.from) { at.from = { wide, way, size: at.size, turn: at.turn }; vr.sound.chord([5, 8], { vol: 0.05 }); }
      at.size = clamp(at.from.size * wide / at.from.wide, 0.35, 1.9); let t = way - at.from.way; t = Math.atan2(Math.sin(t), Math.cos(t)); at.turn = clamp(at.from.turn + t, -1.3, 1.3);
    },
  };
};

// ── the ticket app: a phone in the hand, the website on the wall, one server behind both ──
const TICKETS = 43, EACH = 93; // 43 x 93 = 3,999
const tickets = (vr) => {
  const SHOW = EVENTS.slice(0, 4), st = { page: 'list', pick: 0, sold: new Set(), paid: 0, step: -1, spin: 0, cheer: 0, from: 'phone' };
  const STEPS = [['Making a payment page.', 0], ['Our server asks: was it paid?', 1.4], ['Yes. Your ticket is booked.', 3]];
  const poster = (g, e, x, y, w, h, r) => {
    const [a, b] = HUES[e.art]; g.save(); g.beginPath(); g.roundRect(x, y, w, h, r); g.clip(); g.fillStyle = a; g.fillRect(x, y, w, h); g.fillStyle = g.strokeStyle = b;
    if (e.kind === 'Music') for (let i = 0; i < 13; i++) { const k = h * (0.2 + 0.55 * Math.abs(Math.sin(i * 1.3 + e.art))); g.beginPath(); g.roundRect(x + w * (0.05 + i * 0.07), y + h * 0.86 - k, w * 0.042, k, w * 0.02); g.fill(); }
    else if (e.kind === 'Sports') { g.lineWidth = h * 0.055; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(x + w / 2, y + h / 2, h * (0.1 + i * 0.13), 0, TAU); g.stroke(); } }
    else if (e.kind === 'Comedy') { for (const s of [-1, 1]) { g.beginPath(); g.arc(x + w / 2 + s * h * 0.34, y + h * 0.4, h * 0.11, 0, TAU); g.fill(); } g.lineWidth = h * 0.1; g.lineCap = 'round'; g.beginPath(); g.arc(x + w / 2, y + h * 0.42, h * 0.42, 0.45, Math.PI - 0.45); g.stroke(); }
    else { g.beginPath(); g.moveTo(x, y); g.lineTo(x + w * 0.24, y); g.quadraticCurveTo(x + w * 0.22, y + h * 0.7, x, y + h * 0.85); g.moveTo(x + w, y); g.lineTo(x + w * 0.76, y); g.quadraticCurveTo(x + w * 0.78, y + h * 0.7, x + w, y + h * 0.85); g.fill(); g.beginPath(); g.arc(x + w / 2, y + h * 0.68, h * 0.18, 0, TAU); g.fill(); }
    g.restore();
  };
  const buy = (from) => { if (st.page === 'pay' || st.sold.has(st.pick)) return; Object.assign(st, { page: 'pay', paid: vr.time, step: -1, from }); };
  const press = (name) => {
    if (name[0] === 'e') { st.pick = +name[1]; st.page = 'event'; } else if (name === 'list') st.page = 'list'; else if (name === 'buy') buy('phone');
    else if (name[0] === 'w') { if (st.page !== 'pay') { st.pick = +name[1]; buy('wall'); } }
  };
  const phone = vr.thing({ mesh: vr.mesh(M.phone()), home: { p: around(-0.68, 0.7, 1.2), q: facing(-0.68, 0.12) }, r: 0.17, float: true, hint: true });
  const PW = 400, PH = 800;
  const face = vr.panel({
    w: M.PHONE.w, h: M.PHONE.h, W: PW, H: PH, press, key: () => [st.page, st.pick, st.step, st.sold.size].join(),
    paint(g, p) {
      const e = SHOW[st.pick]; g.fillStyle = '#fff'; g.beginPath(); g.roundRect(0, 0, PW, PH, 48); g.fill(); g.fillStyle = css(DARK); g.beginPath(); g.roundRect(PW / 2 - 52, 16, 104, 26, 13); g.fill();
      if (st.page === 'list') {
        type(g, 40, 800, DARK); g.fillText('Find an event', 26, 98);
        SHOW.forEach((s, i) => { const y = 122 + i * 166; p.hits.push([`e${i}`, 14, y, PW - 28, 156]); if (p.hover === `e${i}`) { g.fillStyle = css(COLOUR.tickets, 0.55); g.beginPath(); g.roundRect(12, y - 6, PW - 24, 164, 26); g.fill(); } poster(g, s, 24, y + 4, PW - 48, 94, 18); type(g, 25, 750, DARK); g.fillText(s.title, 26, y + 130, 230); g.textAlign = 'right'; g.fillText(st.sold.has(i) ? 'Sold' : money(s.price), PW - 28, y + 130); g.textAlign = 'left'; });
        return;
      }
      poster(g, e, 24, 66, PW - 48, 226, 26); type(g, 38, 800, DARK); const y = p.wrap(e.title, 26, 348, PW - 52, 42, 2);
      type(g, 25, 500, [0.25, 0.36, 0.4]); g.fillText(e.when, 26, y + 2); g.fillText(e.venue, 26, y + 38);
      if (st.page === 'event') { type(g, 46, 800, DARK); g.fillText(money(e.price), 26, y + 108); const sold = st.sold.has(st.pick); p.pill(sold ? 'list' : 'buy', sold ? 'Sold. See others' : 'Buy ticket', 24, 610, PW - 48, 76, { fill: DARK, size: 32 }); p.pill('list', 'Back', 24, 700, PW - 48, 66, { fill: [0.88, 0.92, 0.91], ink: DARK, size: 28 }); return; }
      STEPS.forEach(([s], i) => { const on = st.step >= i; g.fillStyle = css(on ? GOOD : [0.86, 0.9, 0.89]); g.beginPath(); g.arc(44, y + 92 + i * 66, 15, 0, TAU); g.fill(); type(g, 23, on ? 700 : 500, on ? DARK : [0.5, 0.6, 0.62]); g.fillText(s, 72, y + 100 + i * 66, PW - 96); });
      if (st.step === 2) p.pill('list', 'Done', 24, 700, PW - 48, 66, { fill: DARK, size: 28 });
    },
  });
  const wall = vr.panel({
    w: 1.36, h: 0.92, W: 1150, H: 778, press, key: () => [st.sold.size, [...st.sold].join(), st.page === 'pay' && st.step < 2 ? st.pick : ''].join(),
    paint(g, p) {
      card(g, 1150, 778); type(g, 52, 800); g.fillText('The website', 46, 86); type(g, 29, 500, QUIET); g.fillText('Same events, same server. These ones are made up.', 46, 130);
      SHOW.forEach((s, i) => { const x = 46 + (i % 2) * 538, y = 162 + Math.floor(i / 2) * 296, sold = st.sold.has(i); poster(g, s, x, y, 520, 156, 24); type(g, 34, 750); g.fillText(s.title, x + 4, y + 202, 320); type(g, 26, 500, QUIET); g.fillText(`${s.venue}, ${money(s.price)}`, x + 4, y + 240, 320);
        if (sold) { g.fillStyle = css(COLOUR.helmet); g.beginPath(); g.roundRect(x + 346, y + 176, 174, 66, 33); g.fill(); type(g, 34, 800, DARK); g.textAlign = 'center'; g.fillText('Sold', x + 433, y + 221); g.textAlign = 'left'; } else p.pill(`w${i}`, 'Buy', x + 346, y + 176, 174, 66, { size: 34 }); });
    },
  });
  face.owner = phone; wall.p = around(0.62, 2.35, 1.72); wall.q = facing(0.62);
  const back = vr.mesh(M.screen(1.36, 0.92)), paper = vr.mesh(M.ticket()), stubs = [];
  return {
    title: 'Ticket app', pad: [2, 5, 8], gather: true, panels: [face, wall], things: [phone],
    say: 'Pick up the phone and buy a ticket. Then look at the website on your right.',
    words: () => (st.page === 'pay' ? STEPS[Math.max(0, st.step)][0] : st.sold.size === 4 ? 'All sold. Come back and they are on sale again.' : st.sold.size ? 'Sold on one, sold on both.' : ''),
    start() { Object.assign(st, { page: 'list', step: -1 }); st.sold.clear(); stubs.splice(0).forEach((t) => vr.remove(t)); },
    frame(dt) {
      face.p = add(phone.p, turn(phone.q, [0, 0, 0.0012])); face.q = phone.q; face.show = phone.shown;
      st.spin += dt * (1 + st.cheer * 9); st.cheer = Math.max(0, st.cheer - dt * 0.7);
      if (st.page !== 'pay' || st.step === 2) return;
      const step = STEPS.filter(([, at]) => vr.time - st.paid >= at).length - 1; if (step === st.step) return; st.step = step;
      if (step < 2) { vr.sound.note(tone(5 + step * 2), { at: phone.p, vol: 0.08 }); return; }
      st.sold.add(st.pick); st.cheer = 1; vr.sound.chord([5, 7, 9, 12], { at: phone.p, vol: 0.1 }); vr.sound.note(tone(10), { at: wall.p, vol: 0.2, delay: 0.55, long: 0.8 }); vr.hands.forEach((h) => vr.buzz(h, 0.7, 120));
      // the ticket slides out of the top of the phone, for you to take
      const up = turn(phone.q, [0, 1, 0]), p = add(phone.p, up, 0.29), t = vr.thing({ mesh: paper, home: { p, q: phone.q }, r: 0.1, float: true, hint: true, from: add(phone.p, up, 0.1) }); stubs.push(t); this.things = [phone, ...stubs]; vr.finish('tickets');
    },
    draw(d) { d.draw(back, matrix(wall.p, wall.q, Math.max(0.001, wall.show))); },
    dots(o, t) {
      const near = 1.55;
      for (let n = 0; n < N; n++) {
        const i = Math.floor(n / EACH), k = n - i * EACH, p = n * 5, r = near + ((i * 0.618) % 1) * 1.5, a = i * 2.4 + st.spin * (0.1 + 0.08 * ((i * 0.37) % 1)) * (i % 2 ? 1 : -1), tilt = Math.sin(t * 0.7 + i) * 0.5;
        const col = k % 13, row = Math.floor(k / 13), x = k < 91 ? (col / 12 - 0.5) * 0.36 : 0.1, y = k < 91 ? (row / 6 - 0.5) * 0.17 : (k - 91.5) * 0.02, u = x * Math.cos(tilt) - y * Math.sin(tilt), w = x * Math.sin(tilt) + y * Math.cos(tilt), way = a + Math.sin(t * 0.5 + i * 2) * 0.6;
        o[p] = Math.sin(a) * r + Math.cos(way) * u; o[p + 1] = 2.15 + ((i * 0.733) % 1) * 1.1 + Math.sin(t * 0.6 + i * 1.9) * 0.08 + w; o[p + 2] = -Math.cos(a) * r + Math.sin(way) * u;
        o[p + 3] = col === 9 ? 0 : 1; o[p + 4] = (col === 0 || col === 12) && row === 3 ? 0 : 1.25;
      }
    },
  };
};

// ── DiscountMate: products on a table, their prices as pillars around you ──
const FOOT = 0.95, RISE = 1.3, ARC = 1.95, WEEKS = 10, NEXT = 4, ALL = WEEKS + NEXT, SPAN = 2.5;
const discountmate = (vr) => {
  const GOODS = [[0, M.bread, 0.05], [1, M.milk, 0.082], [2, M.oil, 0.082], [4, M.coffee, 0.068]];
  const st = { item: 0, past: [...ITEMS[0].past], next: [], bar: -1, play: -1, low: 0, high: 1, pulled: 0, notch: -1 };
  const range = () => { const all = [...ITEMS[st.item].past, ...forecast(ITEMS[st.item].past, NEXT)], lo = Math.min(...all), hi = Math.max(...all), pad = (hi - lo) * 0.45 + 0.1; st.low = Math.max(0, lo - pad); st.high = hi + pad; };
  const load = (i) => { st.item = i; st.past = [...ITEMS[i].past]; st.next = forecast(st.past, NEXT); st.bar = st.play = -1; range(); };
  const high = (price) => clamp((price - st.low) / (st.high - st.low), 0.03, 1), angle = (i) => (i / (ALL - 1) - 0.5) * SPAN, price = (i) => (i < WEEKS ? st.past[i] : st.next[i - WEEKS]);
  const ring = around(-0.78, 0.68, T);
  const choose = (thing, i) => { load(i); vr.sound.chord([5, 7, 10], { at: ring, vol: 0.09, gap: 0.06 }); goods.forEach((g) => { if (g !== thing && g.socket) { g.socket = null; g.go(g.first); } }); thing.go({ p: [ring[0], T + thing.up + 0.012, ring[2]], q: yaw(0.78) }); thing.socket = ring; };
  const goods = GOODS.map(([i, make, up], k) => { const a = -1.12 - k * 0.24, t = vr.thing({ mesh: vr.mesh(make()), home: { p: around(a, 0.7, T + up), q: yaw(-a) }, r: 0.09 }); t.up = up; t.item = i; t.tap = () => choose(t, i); t.drop = () => { if (len(sub(t.p, ring)) < 0.24) { choose(t, i); return true; } if (t.socket) { t.socket = null; t.home = t.first; } return false; }; return t; });
  const board = vr.panel({
    w: 0.98, h: 0.62, W: 980, H: 620, key: () => st.item,
    paint(g) {
      const it = ITEMS[st.item], best = Math.min(...it.now); card(g, 980, 620); type(g, 58, 800); g.fillText(it.name, 48, 92); type(g, 30, 500, QUIET); g.fillText('Today, at three made-up shops', 48, 138);
      it.now.forEach((p, i) => { const y = 176 + i * 136, win = p === best; g.fillStyle = css(win ? COLOUR.discountmate : DEEP); g.beginPath(); g.roundRect(40, y, 900, 118, 30); g.fill(); const c = win ? DARK : INK; type(g, 44, 700, c); g.fillText(SHOPS[i], 76, y + 74); if (win) { type(g, 32, 650, c); g.fillText('Cheapest', 420, y + 71); } type(g, 56, 800, c); g.textAlign = 'right'; g.fillText(money(p), 902, y + 78); g.textAlign = 'left'; });
    },
  });
  board.p = around(0.62, 1.62, 1.92); board.q = facing(0.62, -0.05);
  const back = vr.mesh(M.screen(0.98, 0.62)), dish = vr.mesh(M.plate(COLOUR.discountmate));
  load(0);
  return {
    title: 'DiscountMate', pad: [1, 4, 6], things: goods, panels: [board], table: true,
    say: 'Hold the trigger on a white pillar and pull its price up or down. Put a product on the ring to see its prices.',
    words: () => (st.bar >= 0 && st.bar < WEEKS ? `Week ${st.bar + 1}: ${money(st.past[st.bar])}. ` : '') + `${ITEMS[st.item].name}, in four weeks: about ${money(st.next[3])}`,
    buttons: () => [['play', 'Play the prices'], ['reset', 'Put them back']],
    press(name) { if (name === 'play') { st.play = 0; st.notch = -1; } else { load(st.item); vr.sound.chord([7, 5], { vol: 0.06 }); } },
    start() { goods.forEach((g) => { g.socket = null; g.home = g.first; }); const g = goods[0]; g.socket = ring; g.home = { p: [ring[0], T + g.up + 0.012, ring[2]], q: yaw(0.78) }; load(0); st.pulled = 0; },
    use: (h) => h.bar >= 0,
    frame(dt) {
      st.bar = -1;
      for (const h of vr.hands) { // where the pointer meets the ring the pillars stand on
        if (h.hold || h.panel) { h.bar = -1; continue; }
        const a = h.dir[0] ** 2 + h.dir[2] ** 2, b = h.from[0] * h.dir[0] + h.from[2] * h.dir[2], c = h.from[0] ** 2 + h.from[2] ** 2 - (ARC - 0.1) ** 2, k = (-b + Math.sqrt(Math.max(0, b * b - a * c))) / (a || 1), x = add(h.from, h.dir, k), i = Math.round((Math.atan2(x[0], -x[2]) / SPAN + 0.5) * (ALL - 1));
        const was = h.bar; if (!h.free) h.bar = i >= 0 && i < WEEKS && x[1] > 0.6 && x[1] < 2.7 ? i : -1;
        if (h.bar >= 0 && h.bar !== was && !h.free) { vr.sound.note(tone(5 + Math.round(high(st.past[h.bar]) * 9)), { at: around(angle(h.bar), ARC, 1.4), vol: 0.05, long: 0.25 }); vr.buzz(h, 0.15, 12); }
        if (h.bar < 0) continue; st.bar = h.bar; if (!h.free) continue;
        st.past[h.bar] = Math.max(0.1, st.low + clamp((x[1] - FOOT) / RISE, 0.03, 1) * (st.high - st.low)); st.next = forecast(st.past, NEXT); st.pulled += dt;
        const notch = Math.round(high(st.past[h.bar]) * 12); if (notch !== h.notch) { h.notch = notch; vr.sound.note(tone(3 + notch), { at: around(angle(h.bar), ARC, 1.2), vol: 0.09, long: 0.35 }); vr.buzz(h, 0.25, 14); }
        if (st.pulled > 0.8) vr.finish('discountmate');
      }
      if (st.play >= 0) { st.play += dt * 4.5; const i = Math.floor(st.play); st.bar = i; if (i !== st.notch && i < ALL) { st.notch = i; vr.sound.note(tone(3 + Math.round(high(price(i)) * 12)), { at: around(angle(i), ARC, 1.4), vol: 0.14, long: 0.7 }); } if (i >= ALL) st.play = -1; }
    },
    draw(d) { d.draw(dish, matrix(ring, NONE), 0.2); d.draw(back, matrix(board.p, board.q, Math.max(0.001, board.show))); },
    dots(o) {
      const per = Math.floor(N / ALL), W = 0.105;
      for (let n = 0; n < N; n++) {
        const p = n * 5, i = Math.min(ALL - 1, Math.floor(n / per)), k = n - i * per, a = angle(i), up = high(price(i)) * RISE, top = k % 5 === 0, q = k * 0.618034 % 1, v = ((k * 7) % per) / per, side = Math.floor(q * 4), f = (q * 4 - side) * 2 - 1;
        const x = top ? f * W : side === 0 ? W : side === 1 ? -W : f * W, z = top ? (v * 2 - 1) * W : side === 2 ? W : side === 3 ? -W : f * W, r = ARC + z;
        o[p] = Math.sin(a) * r + Math.cos(a) * x; o[p + 1] = FOOT + (top ? up : v * up); o[p + 2] = -Math.cos(a) * r + Math.sin(a) * x; o[p + 3] = i >= WEEKS ? 1 : 0; o[p + 4] = i === st.bar ? 1.7 : top ? 1.3 : 0.95;
      }
    },
  };
};

// ── the devices: three to put on a reader, 3,999 around you ──
const iot = (vr) => {
  const SOURCES = [['listing', 'App listing', COLOUR.discountmate], ['app', 'Android app', COLOUR.robot], ['web', 'Public source', COLOUR.helmet]], NAMES = Object.keys(PRODUCTS);
  const st = { which: -1, off: new Set(), since: 0, shown: 0, check: false };
  const read = () => RULES.map(([name, from, re, value, warn]) => { const m = st.which >= 0 && !st.off.has(from) && PRODUCTS[NAMES[st.which]][from].match(re), v = m ? value(m) : ''; return { name, from, v, bad: m && warn ? warn(v) : null }; });
  const ring = around(-0.78, 0.68, T), UP = [0.072, 0.064, 0.07];
  const choose = (t, i) => { st.which = i; st.since = vr.time; st.shown = 0; st.check = false; vr.sound.air({ at: ring, from: 300, to: 1600, long: 0.5, vol: 0.06 }); devices.forEach((d) => { if (d !== t && d.socket) { d.socket = null; d.go(d.first); } }); t.socket = ring; t.go({ p: [ring[0], T + UP[i] + 0.012, ring[2]], q: yaw(0.78) }); };
  const devices = [M.lock, M.camera, M.bulb].map((make, i) => { const a = -1.15 - i * 0.28, t = vr.thing({ mesh: vr.mesh(make()), home: { p: around(a, 0.7, T + UP[i]), q: yaw(-a) }, r: 0.08, hint: !i }); t.tap = () => choose(t, i); t.drop = () => { if (len(sub(t.p, ring)) < 0.24) { choose(t, i); return true; } if (t.socket) { t.socket = null; t.home = t.first; } return false; }; return t; });
  const board = vr.panel({
    w: 0.92, h: 0.86, W: 1020, H: 953, key: () => [st.which, [...st.off].join(), st.shown, st.check].join(),
    press(name) { if (name === 'check') { st.check = !st.check; vr.sound.chord(st.check ? [5, 8] : [8, 5], { at: board.p, vol: 0.07 }); return; } const off = st.off.has(name); if (off) st.off.delete(name); else st.off.add(name); vr.sound.chord(off ? [4, 7] : [7, 3], { at: board.p, vol: 0.07 }); },
    paint(g, p) {
      card(g, 1020, 953); type(g, 56, 800); g.fillText(st.which < 0 ? 'Nothing on the reader yet' : NAMES[st.which], 46, 88, 640); type(g, 28, 500, QUIET); g.fillText('Made-up products. Each colour is where the detail came from.', 46, 132);
      read().forEach((f, i) => {
        const y = 160 + i * 88, c = SOURCES.find(([k]) => k === f.from)[2], on = f.v && i < st.shown; g.fillStyle = css(on ? c : DEEP); g.beginPath(); g.roundRect(40, y, 940, 78, 22); g.fill();
        type(g, 28, 600, on ? DARK : QUIET); g.fillText(f.name, 66, y + 49); type(g, 34, 750, on ? DARK : QUIET); if (st.which >= 0) g.fillText(on ? f.v : st.shown > i ? 'Not known' : '', 292, y + 51, 480);
        if (st.check && on && f.bad !== null) { g.fillStyle = css(f.bad ? [0.76, 0.2, 0.15] : [0.1, 0.42, 0.2]); g.beginPath(); g.roundRect(806, y + 12, 154, 54, 27); g.fill(); type(g, 27, 750, [1, 1, 1]); g.textAlign = 'center'; g.fillText(f.bad ? 'Risky' : 'Fine', 883, y + 49); g.textAlign = 'left'; }
      });
      SOURCES.forEach(([k, label, c], i) => p.pill(k, st.off.has(k) ? `${label}: off` : label, 40 + i * 316, 712, 308, 90, { fill: st.off.has(k) ? DEEP : c, ink: st.off.has(k) ? QUIET : DARK, hot: INK, size: 33 }));
      p.pill('check', st.check ? 'Hide the check' : 'Is it safe?', 40, 826, 940, 90, { size: 40 });
    },
  });
  board.p = around(0.52, 1.6, 1.72); board.q = facing(0.52);
  const back = vr.mesh(M.screen(0.92, 0.86)), dish = vr.mesh(M.plate(COLOUR.iot));
  return {
    title: '3,999 devices', pad: [0, 4, 8], things: devices, panels: [board], table: true, gather: true,
    say: 'Put a device on the ring and read it. Then switch a source off, and see what goes missing.',
    words: () => (st.which < 0 ? 'Every dot around you is one real device in my dataset.' : ''),
    start() { st.which = -1; st.off.clear(); st.shown = 0; st.check = false; devices.forEach((d) => { d.socket = null; d.home = d.first; }); },
    frame() {
      if (st.which >= 0 && st.shown < RULES.length && vr.time - st.since > 0.45 + st.shown * 0.22) { vr.sound.note(tone(4 + st.shown * 2), { at: board.p, vol: 0.09, long: 0.35 }); if (++st.shown === RULES.length) vr.finish('iot'); }
      for (const h of vr.hands) { const n = Math.floor((Math.atan2(h.dir[0], -h.dir[2]) + 9) * 5) * 31 + Math.floor(h.dir[1] * 7); if (n !== h.patch && !h.panel && !h.over && !h.hold) { h.patch = n; vr.sound.note(tone(7 + Math.abs(n * 7) % 8), { at: add(h.from, h.dir, 1.6), vol: 0.022, long: 0.3 }); } }
    },
    draw(d) { d.draw(dish, matrix(ring, NONE), 0.2); d.draw(back, matrix(board.p, board.q, Math.max(0.001, board.show))); },
    dots(o, t) {
      for (let n = 0; n < N; n++) {
        const p = n * 5, y = 1 - (2 * (n + 0.5)) / N, q = Math.sqrt(1 - y * y), a = spiral(n) + t * 0.03, dx = Math.cos(a) * q, dz = Math.sin(a) * q; let r = 2.3, size = 1.45; // each leans towards the hand that points at it
        for (const h of vr.hands) { if (h.panel || h.hold) continue; const d = dx * h.dir[0] + y * h.dir[1] + dz * h.dir[2]; if (d > 0.9) { const g = (d - 0.9) * 10; r -= g * g * 0.8; size += g * 1.1; } }
        o[p] = dx * r; o[p + 1] = Math.max(0.03, 1.6 + y * r); o[p + 2] = dz * r; o[p + 3] = 0.72 + 0.28 * Math.sin(n * 12.9898); o[p + 4] = size;
      }
    },
  };
};

// ── the thesis: two globes learning, a lever, and samples to throw at them ──
const thesis = (vr) => {
  const C = [[-1, 1.62, -1.75], [1, 1.62, -1.75]], R = 0.66, LEAN = [0.42, -0.42], ANSWERS = 3200;
  const st = { run: null, round: 0, share: 'base', wait: 0, answer: new Float32Array(ANSWERS), past: [], tried: false, point: [null, null] };
  const local = (c, p) => { const x = p[0] - C[c][0], z = p[2] - C[c][2], t = -LEAN[c]; return [(x * Math.cos(t) + z * Math.sin(t)) / R, (p[1] - C[c][1]) / R]; }; // a place on the globe, as the model sees it
  const say = (c, x, y) => predict(st.run.clients[c].w, x, y);
  const answers = () => { for (let n = 0; n < ANSWERS; n++) { const c = n < 1600 ? 0 : 1, r = Math.sqrt((n - c * 1600 + 0.5) / 1600), a = spiral(n - c * 1600); st.answer[n] = clamp((say(c, Math.cos(a) * r, Math.sin(a) * r) - 0.5) * 5 + 0.5); } };
  const train = (share) => { st.share = share; st.run = federation(share, 7); st.round = 0; st.wait = 0; st.past = []; answers(); };
  const lp = around(-0.78, 0.69, T), lq = yaw(0.78); let lean = -0.55, held = false;
  const knob = vr.thing({ mesh: null, home: { p: lp, q: NONE }, r: 0.075, float: true, hint: true, pull(h) { const v = turn([-lq[0], -lq[1], -lq[2], lq[3]], sub(h.at, add(lp, [0, 0.05, 0]))); lean = clamp(Math.atan2(v[0], Math.max(0.03, v[1])), -0.75, 0.75); held = true; }, tap() { lean = -lean; } });
  const marbles = [0, 1, 2, 3].map((i) => { const a = -1.12 - i * 0.2, t = vr.thing({ mesh: vr.mesh(M.marble()), home: { p: around(a, 0.7, T + 0.034), q: NONE }, r: 0.05, float: false, bounce: 0.5 }); t.in = -1; return t; });
  const board = vr.panel({
    w: 1.36, h: 0.68, W: 1100, H: 550, key: () => [st.round, st.share].join(),
    paint(g) {
      const s = st.run.scores(); card(g, 1100, 550); type(g, 46, 800); g.fillText(st.share === 'base' ? 'Each keeps its last layer private' : 'They share everything', 46, 76); type(g, 30, 500, QUIET); g.fillText(st.round < 40 ? `Learning. Round ${st.round} of 40` : 'Finished. Measured on made-up points', 46, 122);
      const X = (i) => 380 + i * 16.4, Y = (v) => 500 - (v - 0.4) * 560; g.lineWidth = 3; g.strokeStyle = css(DEEP); for (const v of [0.4, 0.7, 1]) { g.beginPath(); g.moveTo(380, Y(v)); g.lineTo(1050, Y(v)); g.stroke(); }
      [0, 1].forEach((c) => { const col = c ? COLOUR.helmet : COLOUR.thesis; type(g, 92, 800, col); g.fillText(`${Math.round(s[c] * 100)}%`, 46, 250 + c * 180); type(g, 28, 500, QUIET); g.fillText(`${c ? 'Right' : 'Left'} globe, correct`, 48, 290 + c * 180); g.strokeStyle = css(col); g.lineWidth = 9; g.lineJoin = 'round'; g.beginPath(); st.past.forEach((v, i) => g[i ? 'lineTo' : 'moveTo'](X(i), Y(v[c]))); g.stroke(); });
    },
  });
  board.p = [0, 2.78, -2.35]; board.q = facing(0, -0.28);
  const back = vr.mesh(M.screen(1.36, 0.68)), base = vr.mesh(M.leverBase()), arm = vr.mesh(M.lever());
  train('base');
  return {
    title: 'Threat detector', pad: [1, 3, 8], things: [knob, ...marbles], panels: [board], table: true, marbles,
    say: 'Throw a ball into a globe and ask that model: is this a threat? Pull the lever to change what the two share.',
    words() { const p = st.point.map((v, c) => (v === null ? '' : `${c ? 'Right' : 'Left'} model says: ${v > 0.5 ? 'threat' : 'normal'}, ${Math.round(Math.max(v, 1 - v) * 100)}% sure.`)).join(' ').trim(); return p || 'Bright spots are what each model would call a threat.'; },
    start() { train('base'); lean = -0.55; marbles.forEach((m) => { m.in = -1; m.tint = null; m.home = m.first; }); },
    frame(dt) {
      if (!held) lean += ((lean > 0 ? 0.55 : -0.55) - lean) * Math.min(1, dt * 12); held = false;
      const want = lean > 0.15 ? 'all' : lean < -0.15 ? 'base' : st.share; if (want !== st.share) { train(want); vr.sound.air({ at: lp, from: 700, to: 220, long: 0.12, vol: 0.2 }); vr.sound.chord(want === 'all' ? [8, 5] : [5, 8], { at: lp }); vr.hands.forEach((h) => { if (h.hold === knob) vr.buzz(h, 0.8, 60); }); }
      knob.p = add(add(lp, [0, 0.05, 0]), turn(times(lq, about([0, 0, 1], -lean)), [0, M.LEVER, 0]));
      if (st.round < 40 && vr.time - vr.moved > 1.5 && (st.wait += dt) > 0.13) { st.wait = 0; st.round++; st.run.round(); const s = st.run.scores(); st.past.push(s); answers(); if (st.round % 2) vr.sound.note(tone(Math.round((s[0] + s[1] - 1) * 14)), { at: board.p, vol: 0.05, long: 0.25 }); if (st.round === 40) vr.sound.chord([5, 7, 10], { at: board.p, vol: 0.1 }); marbles.forEach((m) => m.in >= 0 && judge(m)); }
      st.point = [null, null]; // pointing asks the same question as a ball does
      for (const h of vr.hands) if (!h.panel && !h.hold) for (const c of [0, 1]) { const v = sub(C[c], h.from), k = v[0] * h.dir[0] + v[1] * h.dir[1] + v[2] * h.dir[2], p = add(h.from, h.dir, k); if (k > 0 && len(sub(p, C[c])) < R) st.point[c] = say(c, ...local(c, p)); }
      for (const m of marbles) if (m.loose && m.in < 0) for (const c of [0, 1]) if (len(sub(m.p, C[c])) < R * 0.98) {
        m.in = c; m.loose = false; m.home = { p: add(m.p, sub(m.p, C[c]), 0.02), q: NONE }; m.float = true; const v = judge(m); vr.finish('thesis');
        if (v > 0.5) vr.sound.chord([9, 6, 9, 6], { at: m.p, vol: 0.13, gap: 0.13, type: 'triangle' }); else vr.sound.chord([5, 9], { at: m.p, vol: 0.13 });
      }
      for (const m of marbles) if (m.held && m.in >= 0) { m.in = -1; m.tint = null; m.home = m.first; m.float = false; }
    },
    draw(d) { d.draw(base, matrix(lp, lq)); d.draw(arm, matrix(add(lp, [0, 0.05, 0]), times(lq, about([0, 0, 1], -lean))), knob.lit); d.draw(back, matrix(board.p, board.q, Math.max(0.001, board.show))); },
    dots(o, t) {
      for (let n = 0; n < N; n++) {
        const p = n * 5;
        if (n < ANSWERS) {
          const c = n < 1600 ? 0 : 1, r = Math.sqrt((n - c * 1600 + 0.5) / 1600), a = spiral(n - c * 1600), x = Math.cos(a) * r, y = Math.sin(a) * r, z = Math.sqrt(1 - r * r) * 0.5, w = LEAN[c], yes = st.answer[n];
          o[p] = C[c][0] + (x * Math.cos(w) + z * Math.sin(w)) * R; o[p + 1] = C[c][1] + y * R; o[p + 2] = C[c][2] + (z * Math.cos(w) - x * Math.sin(w)) * R; o[p + 3] = yes; o[p + 4] = 0.55 + yes * 1.1;
        } else { // what they share goes to the middle and back
          const k = n - ANSWERS, side = k % 2 ? 1 : -1, u = (k * 0.618 + t * (st.round < 40 ? 0.34 : 0.12)) % 1, w = 0.02 + 0.09 * Math.sin(u * Math.PI);
          o[p] = side * (0.36 - u * 0.36); o[p + 1] = 1.62 + Math.sin(k) * w; o[p + 2] = -1.85 + Math.cos(k * 1.7) * w; o[p + 3] = 1; o[p + 4] = 1;
        }
      }
    },
  };
  function judge(m) { const v = say(m.in, ...local(m.in, m.p)); m.tint = v > 0.5 ? COLOUR.iot : COLOUR.robot; return v; }
};

// ── the helmet: put it on, and you are underground ──
const helmet = (vr) => {
  const st = { worn: false, gas: 0.12, heart: 78, beat: 0, alert: false, sent: 0, methane: [], pulse: [], leak: null, wind: null, bad: false };
  const HP = around(-0.72, 0.68, T + 0.03);
  const wear = (on) => {
    if (on === st.worn) return; vr.blink(() => {
      st.worn = on; st.gas = 0.12; st.methane = []; st.pulse = []; hat.hidden = on; hat.home = hat.first; hat.p = [...hat.first.p]; hat.loose = false; vr.descend(on); this_.panels = on ? [board] : []; vr.sound.pad(on ? [-5, -2, 0] : this_.pad, on ? 0.05 : 0.032);
      if (on) { st.leak ||= vr.sound.loop({ at: [1.3, 0.3, -2.6], f: 2600, q: 0.5 }); st.wind ||= vr.sound.loop({ f: 160, q: 0.4 }); st.wind.set(0.05); vr.finish('helmet'); } else quiet();
    });
    vr.sound.air({ from: 200, to: 90, long: 0.5, vol: 0.3, type: 'lowpass' });
  };
  const quiet = () => { st.leak?.stop(); st.wind?.stop(); st.leak = st.wind = null; };
  const hat = vr.thing({ mesh: vr.mesh(M.hat()), home: { p: HP, q: yaw(0.72) }, r: 0.17, hint: true, tap: () => wear(true) });
  hat.drop = () => { if (len(sub(hat.p, vr.head)) < 0.34) { wear(true); return true; } return false; };
  const board = vr.panel({
    w: 0.95, h: 0.7, W: 950, H: 700, key: () => [Math.floor(vr.time * 5), st.bad].join(),
    paint(g) {
      const bg = st.bad ? COLOUR.iot : CARD, ink = st.bad ? DARK : INK; g.fillStyle = css(bg); g.beginPath(); g.roundRect(0, 0, 950, 700, 44); g.fill(); type(g, 54, 800, ink); g.fillText('Helmet 1', 46, 92);
      g.fillStyle = css(st.bad ? DARK : GOOD); g.beginPath(); g.roundRect(640, 38, 266, 76, 38); g.fill(); type(g, 38, 750, st.bad ? INK : DARK); g.textAlign = 'center'; g.fillText(st.bad ? 'Gas alert' : 'All clear', 773, 90); g.textAlign = 'left';
      [['Methane', st.methane, st.bad ? DARK : COLOUR.discountmate, 1, `${Math.round(st.gas * 95)}`], ['Heart rate', st.pulse, st.bad ? DARK : COLOUR.tickets, 160, `${Math.round(st.heart)}`]].forEach(([name, list, c, top, now], k) => {
        const y = 160 + k * 256; type(g, 38, 650, ink); g.fillText(name, 46, y + 40); type(g, 92, 800, ink); g.fillText(now, 46, y + 138); g.strokeStyle = css(c); g.lineWidth = 9; g.lineJoin = 'round'; g.beginPath(); list.forEach((v, i) => g[i ? 'lineTo' : 'moveTo'](300 + i * 10, y + 190 - (v / top) * 180)); g.stroke();
      });
      type(g, 27, 500, st.bad ? DARK : QUIET); g.fillText('The dashboard at the surface. These readings are made up.', 46, 662);
    },
  });
  board.p = around(0.6, 1.62, 1.5); board.q = facing(0.6);
  const back = vr.mesh(M.screen(0.95, 0.7)), it = { gas: 0.12, pulse: 0 };
  const this_ = {
    title: 'Mining helmet', pad: [-3, 1, 5], things: [hat], panels: [], table: true, made: 'helmet', state: it, st,
    place: () => [0, 1.68, -2.3, 1.15, Math.PI / 2 - 0.5 + Math.sin(vr.time * 0.25) * 0.5],
    get say() { return st.worn ? 'You are underground now. Hold the trigger to let gas in, and watch the dashboard on your right.' : 'Pick up the helmet and put it on your head.'; },
    words: () => (st.worn ? (st.bad ? 'Gas alert at the surface. Let go, and the air clears.' : 'The helmet sends its readings up by radio.') : ''),
    buttons: () => [st.worn ? ['off', 'Take it off'] : ['on', 'Put it on']], press: (name) => wear(name === 'on'),
    start() { st.worn = false; vr.descend(false); hat.hidden = false; st.gas = 0.12; st.heart = 78; this_.panels = []; st.bad = false; }, leave() { vr.descend(false); quiet(); },
    use: () => st.worn,
    frame(dt) {
      const letting = st.worn && vr.hands.some((h) => h.free); st.gas = clamp(st.gas + (letting ? 0.26 : -0.13) * dt, 0.08, 1); it.gas = st.worn ? st.gas : 0.12 + 0.1 * Math.sin(vr.time * 0.4); st.heart += (76 + st.gas * 55 - st.heart) * dt * 0.7;
      if (!st.worn) { if (vr.time - st.sent > 1) { st.sent = vr.time; it.pulse = performance.now(); } return; }
      st.leak?.set(letting ? 0.09 : 0);
      if (vr.time > st.beat) { st.beat = vr.time + 60 / st.heart; const loud = 0.1 + st.gas * 0.22; vr.sound.note(58, { vol: loud, long: 0.16, bright: 0, echo: 0 }); vr.sound.note(50, { vol: loud * 0.7, long: 0.18, bright: 0, echo: 0, delay: 0.17 }); vr.hands.forEach((h) => vr.buzz(h, 0.1 + st.gas * 0.3, 25)); }
      if (vr.time - st.sent > 0.2) { st.sent = vr.time; st.methane.push(st.gas); st.pulse.push(st.heart + Math.sin(vr.time * 9) * 3); if (st.methane.length > 60) { st.methane.shift(); st.pulse.shift(); } if (Math.floor(vr.time / 2) !== st.alert) { st.alert = Math.floor(vr.time / 2); vr.sound.note(tone(12), { at: [0, 1.9, 0], vol: 0.03, long: 0.18 }); if (Math.random() < 0.5) vr.sound.note(900 + Math.random() * 500, { at: [(Math.random() - 0.5) * 3, 0.1, -2 - Math.random() * 6], vol: 0.07, long: 0.09, to: 380, echo: 0.9 }); } }
      const bad = st.gas > 0.62; if (bad && (!st.bad || vr.time - st.rang > 1.1)) { st.rang = vr.time; vr.sound.chord([8, 6], { at: board.p, vol: 0.16, gap: 0.2, type: 'triangle', long: 0.4 }); } if (!bad && st.bad) vr.sound.chord([5, 7, 10], { at: board.p, vol: 0.08 }); st.bad = bad;
    },
    draw(d) { if (st.worn) d.draw(back, matrix(board.p, board.q, Math.max(0.001, board.show)), 0.05); },
    // On your head, the dots are the gas: a thin haze that thickens and rises.
    get dots() { return st.worn ? haze : null; },
  };
  const haze = (o, t) => {
    for (let n = 0; n < N; n++) {
      const p = n * 5, a = ((n * 0.754877) % 1) * 2.7 - 1.35, b = (n * 0.569840) % 1, c = (n * 0.618034) % 1, on = ((n * 0.381966) % 1) < st.gas * 1.05;
      o[p] = a + Math.sin(t * 0.3 + n) * 0.2; o[p + 1] = 0.12 + b * (0.5 + st.gas * 1.5) + Math.sin(t * 0.45 + n * 1.3) * 0.1; o[p + 2] = -0.9 - c * 6 + Math.cos(t * 0.25 + n * 0.7) * 0.25; o[p + 3] = 1; o[p + 4] = on ? 1.1 + st.gas * 1.4 : 0;
    }
  };
  return this_;
};

// ── the robot: its remote, its camera, and a field with metal in it ──
export const FIELD_AT = [0.15, 0.03, -2.0], ROBOT = 1.3;
const robot = (vr) => {
  const sim = createRobot(), FP = FIELD_AT, HILL = 0.42;
  const st = { found: 0, hum: null, tick: 0, seen: '' }, field = vr.mesh(M.field()), mock = vr.mesh(M.mock()), flag = vr.mesh(M.flag()), knob = vr.mesh(M.stick()), boltMesh = vr.mesh(M.bolt());
  const MINES = [[1.18, -0.2], [-1.2, -0.05], [0.12, 0.72]], spot = ([x, z], y = 0) => [FP[0] + x * ROBOT, FP[1] + y, FP[2] + z * ROBOT];
  const remote = vr.thing({ mesh: vr.mesh(M.remote()), home: { p: around(0.66, 0.56, 0.98), q: facing(0.66, 0.5) }, r: 0.12, float: true, hint: true });
  const tab = vr.thing({ mesh: vr.mesh(M.tablet()), home: { p: around(0.74, 0.8, 1.36), q: facing(0.74, 0.1) }, r: 0.2, float: true });
  const eyeAt = () => { const f = 0.17 * 1.55 * ROBOT, a = sim.a; return { p: [FP[0] + sim.x * ROBOT + Math.cos(a) * f, FP[1] + 0.6 * ROBOT * 0.62, FP[2] + sim.z * ROBOT - Math.sin(a) * f], q: times(yaw(a - Math.PI / 2 + sim.pan), pitch(-0.2)) }; };
  const live = vr.view(576, 324), view = vr.panel({ w: M.VIEW.w, h: M.VIEW.h, W: 576, H: 324, live: live.tex });
  const marks = vr.panel({
    w: M.VIEW.w, h: M.VIEW.h, W: 576, H: 324, key: () => st.seen,
    paint(g) { type(g, 21, 650); g.fillStyle = 'rgba(6,20,26,.7)'; g.beginPath(); g.roundRect(12, 12, 176, 38, 19); g.fill(); type(g, 21, 650); g.fillText('Robot camera', 28, 38); for (const [x, y, s] of JSON.parse(st.seen || '[]')) { g.strokeStyle = css(COLOUR.helmet); g.lineWidth = 5; g.strokeRect(x - s, y - s * 0.6, s * 2, s * 1.2); g.fillStyle = css(COLOUR.helmet); const ty = Math.max(54, y - s * 0.6 - 30); g.fillRect(x - s - 2, ty, 158, 30); type(g, 20, 750, DARK); g.fillText('Mock landmine', x - s + 6, ty + 22, 146); } },
  });
  view.owner = marks.owner = tab; const bolts = [], it = { sim };
  const look = () => { // which mock landmines are in the picture
    const e = eyeAt(), q = [-e.q[0], -e.q[1], -e.q[2], e.q[3]], out = [];
    for (const m of MINES) { const v = turn(q, sub(spot(m, 0.02), e.p)), z = -v[2]; if (z < 0.2 || z > 2.2) continue; const k = 162 / Math.tan(live.fov / 2), x = 288 + (v[0] / z) * k, y = 162 - (v[1] / z) * k, s = (0.12 / z) * k; if (x > 30 && x < 546 && y > 20 && y < 315) out.push([Math.round(x / 3) * 3, Math.round(y / 3) * 3, Math.round(Math.max(26, s))]); }
    return out.length ? JSON.stringify(out) : '';
  };
  return {
    title: 'Patrol robot', pad: [2, 4, 7], things: [remote, tab], panels: [view, marks], made: 'robot', state: it, sim, desk: [-1.02, 1.0, -0.6, 1.02], drives: true,
    say: 'Pick up the remote and push the stick, or point at the ground and hold the trigger. Four pieces of metal are buried here.',
    place: () => [FP[0], HILL, FP[2], ROBOT, 0],
    words: () => (sim.near >= 0 ? 'Metal under the robot. Pick it up.' : sim.replay ? 'Repeating the path you drove.' : st.seen ? 'Its camera has spotted a mock landmine.' : `${sim.found.filter(Boolean).length} of 4 pieces of metal found. The ticking speeds up near one.`),
    buttons: () => [['repeat', 'Repeat my path']], press() { vr.sound.chord(sim.patrol() ? [5, 8] : [3], { vol: 0.07 }); },
    start() { sim.reset(); st.found = 0; st.seen = ''; bolts.splice(0).forEach((b) => vr.remove(b)); this.things = [remote, tab]; st.hum = vr.sound.loop({ at: spot([0, 0]), type: 'triangle', f: 70, echo: 0.1 }); }, leave() { st.hum?.stop(); st.hum = null; },
    use: () => true,
    frame(dt) {
      let sent = false;
      for (const h of vr.hands) {
        const [sx, sy] = h.stick; if ((h.hold === remote || h.side !== 'right') && Math.max(Math.abs(sx), Math.abs(sy)) > 0.4) { sim.send(Math.abs(sy) > Math.abs(sx) ? (sy < 0 ? 'forward' : 'backward') : sx < 0 ? 'left' : 'right'); sent = true; break; }
        if (h.free && h.dir[1] < -0.05) { const k = (FP[1] - h.from[1]) / h.dir[1], g = add(h.from, h.dir, k), x = (g[0] - FP[0]) / ROBOT - sim.x, z = (g[2] - FP[2]) / ROBOT - sim.z; let w = Math.atan2(-z, x) - sim.a; w = Math.atan2(Math.sin(w), Math.cos(w)); if (Math.hypot(x, z) > 0.12) { sim.send(Math.abs(w) > 0.14 ? (w > 0 ? 'left' : 'right') : 'forward'); sent = true; } }
      }
      sim.step(Math.min(dt, 0.04)); const here = spot([sim.x, sim.z], 0.15); st.hum?.set(sim.moving && (sent || sim.replay) ? 0.075 : 0, sim.cmd === 'left' || sim.cmd === 'right' ? 92 : 78, here);
      let best = 9; METAL.forEach(([x, z], i) => { if (!sim.found[i]) best = Math.min(best, Math.hypot(x - sim.x, z - sim.z)); });
      if (sim.moving && best < 0.95 && vr.time > st.tick) { st.tick = vr.time + 0.07 + best * 0.55; vr.sound.note(1300, { at: here, vol: 0.05, long: 0.035, bright: 0, echo: 0.1 }); }
      sim.found.forEach((f, i) => { if (!f || bolts[i]) return; const p = spot(METAL[i], 0.36); bolts[i] = vr.thing({ mesh: boltMesh, home: { p, q: about([0, 0, 1], 0.3) }, r: 0.09, float: true, hint: true, from: spot(METAL[i], -0.1) }); this.things = [remote, tab, ...bolts.filter(Boolean)]; st.found++; vr.sound.chord([5, 7, 9, 12], { at: p, vol: 0.13, gap: 0.07 }); vr.hands.forEach((h) => vr.buzz(h, 0.9, 160)); if (st.found === 1) vr.finish('robot'); });
      for (const v of [view, marks]) { v.p = add(tab.p, turn(tab.q, [0, 0, v === marks ? 0.0022 : 0.001])); v.q = tab.q; v.show = tab.shown; }
      if ((st.n = (st.n || 0) + 1) % 5 === 0) st.seen = look();
      if (st.n % 2) live.want = eyeAt(); // half the frames are plenty
    },
    draw(d, s) {
      if (s < 0.02) return; d.draw(field, matrix(FP, NONE, s)); for (const m of MINES) d.draw(mock, matrix(spot(m), NONE, s)); METAL.forEach((m, i) => sim.found[i] && d.draw(flag, matrix(spot([m[0] + 0.12, m[1] - 0.05]), NONE, s)));
      const q = remote.q, sx = sim.cmd === 'left' ? -1 : sim.cmd === 'right' ? 1 : 0, sy = sim.cmd === 'forward' ? 1 : sim.cmd === 'backward' ? -1 : 0, on = sim.moving ? 0.42 : 0;
      for (const x of [-0.06, 0.06]) d.draw(knob, matrix(add(remote.p, turn(q, [x, 0.02, 0])), times(q, times(pitch(x < 0 ? -sy * on : 0), about([0, 0, 1], x > 0 ? -sx * on : 0))), Math.max(0.001, remote.shown)));
    },
  };
};

// ── the last room: a word, and the air to draw on ──
const hello = (vr) => {
  const HUE = Object.values(COLOUR), st = { hue: 0, burst: -9, drawn: 0 };
  const go = () => { st.burst = vr.time; for (let i = 0; i < 5; i++) { const at = [Math.sin(i * 2.1) * 1.6, 2.4 + (i % 3) * 0.35, -2.6 - (i % 2) * 0.6]; vr.sound.air({ at, from: 260, to: 1500, long: 0.3, vol: 0.08, delay: i * 0.42 }); vr.sound.air({ at, from: 700, to: 90, long: 0.7, vol: 0.4, type: 'lowpass', delay: 0.3 + i * 0.42 }); vr.sound.chord([5 + i, 8 + i, 10 + i, 13 + i], { at, vol: 0.07, delay: 0.36 + i * 0.42, gap: 0.05 }); } };
  return {
    title: 'Say hello', pad: [0, 4, 7], made: 'hello', pens: true, st,
    place: () => [0, 2.0, -2.6, 1.45, 0],
    say: 'Hold the trigger and draw in the air. Each new line gets a new colour.',
    words: () => (vr.done.size === 6 ? 'You tried all six projects. Thank you for staying.' : `You have tried ${vr.done.size} of the six projects. The small ones on your right take you there.`),
    buttons: () => [['burst', 'Fireworks'], ['clear', 'Clear my drawing']], press(name) { if (name === 'burst') go(); else { vr.lines.clear(); vr.sound.air({ from: 1200, to: 300, long: 0.35, vol: 0.08 }); } },
    start() { st.burst = -9; if (vr.done.size === 6) setTimeout(() => vr.room === this && go(), 2600); },
    use: () => true,
    frame() {
      for (const h of vr.hands) {
        if (!h.free) { if (h.last) { h.last = null; st.hue++; } continue; }
        if (!h.last) h.hue = st.hue; const tip = add(h.at, h.dir, 0.06), far = vr.lines.draw(h, tip, vr.head, HUE[h.hue % 6]); if (!far) continue;
        if ((h.ran = (h.ran || 0) + far) > 0.09) { h.ran = 0; vr.sound.note(tone(Math.round((tip[1] - 0.8) * 9)), { at: tip, vol: 0.06, long: 0.4 }); vr.buzz(h, 0.12, 10); }
      }
    },
    after(o, t) { // the dots leave the word, burst five times and come back to it
      const age = t - st.burst; if (age < 0 || age > 5.2) return;
      for (let n = 0; n < N; n++) {
        const i = n % 5, u = age - 0.3 - i * 0.42; if (u < 0 || u > 2.9) continue; const p = n * 5, k = Math.floor(n / 5), y = 1 - (2 * (k + 0.5)) / 800, q = Math.sqrt(1 - y * y), a = spiral(k), r = 1.25 * (1 - Math.exp(-u * 3.2)) * (0.72 + 0.28 * ((k * 0.618) % 1)), home = smooth((u - 1.7) / 1.2);
        const x = Math.sin(i * 2.1) * 1.6 + Math.cos(a) * q * r, h = 2.4 + (i % 3) * 0.35 + y * r - u * u * 0.16, z = -2.6 - (i % 2) * 0.6 + Math.sin(a) * q * r;
        o[p] = mix(x, o[p], home); o[p + 1] = mix(h, o[p + 1], home); o[p + 2] = mix(z, o[p + 2], home); o[p + 3] = home > 0.6 ? 0 : 2 + (i % 6); o[p + 4] *= 1 + 0.6 * (1 - home) * (0.6 + 0.4 * Math.sin(t * 18 + n));
      }
    },
  };
};

export const ORDER = ['portrait', 'tickets', 'discountmate', 'iot', 'thesis', 'helmet', 'robot', 'hello'];
export const makeRooms = (vr) => [portrait, tickets, discountmate, iot, thesis, helmet, robot, hello].map((make, i) => { const room = make(vr); room.id = ORDER[i]; return room; });
