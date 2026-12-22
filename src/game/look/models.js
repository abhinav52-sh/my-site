import { Shape } from 'three';
import { FAR, GROUND_2, HUE, INK, SUNNY, WHITE, lift, mix } from '../palette.js';
import { solid } from './solid.js';
import { arc, at, ball, box, cylinder, extrude, hoop, lathe, puck, roundRect } from './forms.js';

// The objects of each piece of work, the same ones the site shows: the robot,
// the helmet and its wearer, the camera and the bulb, the phone and its
// ticket. A stop on the map carries a big one, and the room behind it uses
// them again. Everything stands on y = 0 and faces +z.

const { PI, sin, cos, max } = Math;
const F = [PI / 2, 0, 0];          // a turned form laid on its back, facing +z
const SIDE = [0, -PI / 2, 0];      // a cut-out drawn as (forward, up)
const HOT = HUE.pipeline, GLASS = HUE.capstone;
const list = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const shift = (parts, pos, rot, scale) => parts.map(([g, ...rest]) => [at(g, pos, rot, scale), ...rest]);

// ── the robot ───────────────────────────────────────────────────────────
// After the photographs: a low black box on four wheels, one of them pale, and
// a camera on a mount that pans and tilts.
export const WHEELS = [[-1.02, 0.92], [1.02, 0.92], [-1.02, -0.92], [1.02, -0.92]], WHEEL_R = 0.62;
export const roverWheel = (tyre = mix(INK, WHITE, 0.3), hub = HUE.helmet) => [
  [at(puck(WHEEL_R, 0.4, 0.06, 30), [0, 0, 0], [0, 0, PI / 2]), tyre], [at(puck(0.42, 0.46, 0.04, 24), [0, 0, 0], [0, 0, PI / 2]), hub], [at(puck(0.13, 0.54, 0.03, 14), [0, 0, 0], [0, 0, PI / 2]), INK],
  ...list(6, (k) => [at(cylinder(0.085, 0.085, 0.49, 10), [0, 0.27 * cos(k * PI / 3), 0.27 * sin(k * PI / 3)], [0, 0, PI / 2]), INK]),
  ...list(16, (k) => [at(box(0.42, 0.06, 0.1, 0.02), [0, (WHEEL_R + 0.015) * cos(k * PI / 8), (WHEEL_R + 0.015) * sin(k * PI / 8)], [k * PI / 8, 0, 0]), tyre]),
];
export const PALE_WHEEL = 3;
export const wheelOf = (i) => (i === PALE_WHEEL ? roverWheel(WHITE) : roverWheel());
export const NECK = [0, 1.32, 0.86];
export const roverBody = (hue = HUE.robot) => [
  [at(box(1.58, 0.66, 2.7, 0.07), [0, 0.86, 0]), GROUND_2], [at(box(1.66, 0.07, 2.78, 0.03), [0, 1.2, 0]), INK],
  ...[-1, 1].flatMap((x) => [-1.15, 0, 1.15].map((z) => [at(puck(0.05, 0.04, 0.01, 10), [x * 0.68, 1.25, z]), WHITE])),
  [at(box(0.5, 0.03, 0.36, 0.01), [0.2, 1.25, -0.5]), hue],
  [at(cylinder(0.03, 0.02, 1.3, 6), [0.6, 1.85, -1.15]), INK], [at(ball(0.09, 12), [0.6, 2.54, -1.15]), HOT],
  [at(puck(0.36, 0.14, 0.04), [0, 1.28, NECK[2]]), INK], [at(box(0.34, 0.3, 0.34, 0.04), [0, 1.44, NECK[2]]), GLASS],
];
// Drawn round NECK, so it can pan and tilt.
export const roverHead = () => [
  [at(box(0.3, 0.42, 0.26, 0.05), [0, 0.32, 0]), INK], [at(box(1.02, 0.82, 0.2, 0.06), [0, 0.86, 0.12]), WHITE], [at(box(0.8, 0.6, 0.08, 0.02), [0, 0.88, 0.25]), INK],
  [at(lathe([[0.3, 0], [0.3, 0.2], [0.26, 0.25], [0.21, 0.25], [0.21, 0.1], [0, 0.1]], 26), [0, 0.88, 0.27], F), GROUND_2],
  [at(ball(0.21, 18, 0.25, 1), [0, 0.88, 0.3], F), GLASS], [at(ball(0.05, 8), [-0.07, 0.96, 0.5]), WHITE], [at(box(0.13, 0.13, 0.05, 0.02), [0.38, 1.14, 0.24]), HOT],
];
export const mine = () => [
  [lathe([[0, 0], [0.56, 0], [0.62, 0.07], [0.62, 0.17], [0.54, 0.25], [0.3, 0.27], [0.27, 0.34], [0, 0.34]], 24), HOT],
  [at(ball(0.17, 12, 0, 1), [0, 0.32, 0]), INK], ...list(6, (k) => [at(box(0.12, 0.07, 0.12, 0.02), [0.43 * cos(k * PI / 3), 0.27, 0.43 * sin(k * PI / 3)], [0, -k * PI / 3, 0]), INK]),
];
export const flag = (color = HOT) => [
  [at(cylinder(0.045, 0.045, 1.9, 8), [0, 0.95, 0]), INK], [at(ball(0.08, 10), [0, 1.93, 0]), INK],
  [at(extrude([[0, 0], [1.1, 0.34], [0, 0.72]], 0.07), [0.02, 1.13, 0]), color],
];

// ── the helmet and its wearer ───────────────────────────────────────────
export const helmet = (hue = HUE.helmet) => {
  const R = 1.28, Y = 1.02, Z = 1.14, pale = lift(hue, 0.5);
  const ridge = (r, w, x) => [at(extrude([...arc(r, 0.12, PI - 0.12, 24), ...arc(r - 0.22, PI - 0.12, 0.12, 24)], w), [x, 0, 0], SIDE, [Z, Y, 1]), pale];
  const rim = (grow) => list(44, (i) => { const a = (i / 44) * PI * 2, f = max(0, cos(a)), k = 1.5 + grow; return [sin(a) * k, cos(a) * k * 1.1 + 0.4 * f * f]; });
  const out = (x, d = 0) => [x * sin(0.98) * (1.12 + d), 0.62, cos(0.98) * (1.28 + d)];
  return [
    [at(ball(R, 36, 0, 1), [0, 0, 0], [0, 0, 0], [1, Y, Z]), hue], ridge(R + 0.13, 0.3, 0), ridge(R + 0.03, 0.15, 0.46), ridge(R + 0.03, 0.15, -0.46),
    [at(extrude(rim(0), 0.1), [0, 0, 0], F), hue], [at(extrude(rim(-0.05), 0.2), [0, 0, 0], F), hue],
    [at(lathe([[1.22, 0], [1.34, 0], [1.31, 0.2], [1.2, 0.2]], 40), [0, 0.1, 0], [0, 0, 0], [1, 1, Z]), INK],
    [at(lathe([[0, 0], [0.3, 0], [0.42, 0.14], [0.42, 0.36], [0.34, 0.36], [0.34, 0.28], [0, 0.28]], 26), [0, 0.62, 1.22], F), INK],
    [at(box(0.4, 0.3, 0.3, 0.05), [0, 0.62, 1.2]), INK], ...[-1, 1].map((x) => [at(box(0.7, 0.7, 0.26, 0.1), out(x), [0, x * 0.98, 0]), INK]),
    [at(box(0.62, 0.3, 0.62, 0.07), [0, 1.5, -0.32], [-0.18, 0, 0]), INK], [at(cylinder(0.045, 0.035, 0.6, 8), [0.16, 1.78, -0.4]), INK],
    [at(ball(0.34, 20, 0.5, 1), [0, 0.62, 1.28], F), WHITE], [at(ball(0.11, 12), [0.16, 2.1, -0.4]), WHITE],
    ...[-1, 1].map((x) => [at(lathe([[0.24, 0], [0.24, 0.07], [0.18, 0.12], [0, 0.12]], 20), out(x, 0.12), [PI / 2, x * 0.98, 0]), HUE.robot]),
  ];
};
// The miner from the waist down and up, without the hat (it goes at [0, 2.8, -0.04]).
export const miner = () => {
  const boot = mix(INK, WHITE, 0.22), skin = mix(lift(HUE.helmet, 0.5), HOT, 0.3);
  return [
    ...[-0.36, 0.36].flatMap((x) => [[at(box(0.6, 0.42, 0.95, 0.12), [x, 0.21, 0.1]), boot], [at(cylinder(0.27, 0.27, 0.3, 14), [x, 0.5, 0]), boot]]),
    [lathe([[0, 0.5], [0.72, 0.5], [0.8, 0.62], [0.78, 1], [0.62, 1.62], [0.42, 1.82], [0, 1.86]], 28), WHITE], [lathe([[0.785, 0.95], [0.83, 0.96], [0.8, 1.16], [0.74, 1.16]], 28), INK],
    ...[-1, 1].flatMap((x) => shift([[at(cylinder(0.2, 0.23, 0.85, 14), [0, -0.4, 0]), WHITE], [ball(0.23, 14), WHITE], [at(ball(0.27, 14), [0, -0.88, 0]), boot]], [x * 0.6, 1.55, 0.05], [-0.15, 0, x * 0.28])),
    [at(ball(0.86, 28), [0, 2.42, 0], [0, 0, 0], [1, 0.92, 0.98]), skin], [at(ball(0.15, 12), [0, 2.14, 0.86]), skin], ...[-1, 1].map((x) => [at(ball(0.17, 10), [x * 0.84, 2.32, 0]), skin]),
    ...[-0.3, 0.3].map((x) => [at(ball(0.1, 12), [x, 2.32, 0.8], [0, 0, 0], [1, 1.25, 0.6]), INK]),
    [at(extrude([...arc(0.24, PI * 1.15, PI * 1.85, 10), ...arc(0.17, PI * 1.85, PI * 1.15, 10)], 0.06), [0, 2.08, 0.76], [0.35, 0, 0]), INK],
  ];
};
export const hut = (roof = INK) => [
  [at(box(1.8, 1.1, 1.7, 0.06), [0, 0.55, 0]), WHITE], [at(extrude([[-1.25, 0], [1.25, 0], [1.1, 0.2], [0, 0.85], [-1.1, 0.2]], 2.1), [0, 1.04, 0]), roof],
  [at(box(0.48, 0.78, 0.1, 0.03), [-0.35, 0.39, 0.86]), INK], [at(box(0.46, 0.4, 0.1, 0.03), [0.4, 0.6, 0.86]), INK],
];
export const mast = (h) => [
  ...list(3, (i) => { const a = (i * PI * 2) / 3 + 0.5; return [at(cylinder(0.07, 0.05, h, 8), [cos(a) * 0.26, h / 2, sin(a) * 0.26], [-sin(a) * 0.14, 0, cos(a) * 0.14]), INK]; }),
  ...[0.22, 0.47, 0.72].map((k) => [at(cylinder(0.43 - k * 0.34, 0.42 - k * 0.34, 0.07, 3), [0, h * k, 0], [0, 0.55, 0]), INK]),
  [at(puck(0.6, 0.16, 0.04), [0, 0.08, 0]), INK], [at(ball(0.24, 16), [0, h + 0.1, 0]), WHITE],
];

// ── things that connect to the internet ─────────────────────────────────
export const camera = (hue = WHITE) => [
  [at(puck(0.86, 0.26), [0, 0.13, 0]), INK], [at(cylinder(0.2, 0.2, 0.7), [0, 0.5, 0]), INK], [at(ball(0.3, 16), [0, 0.86, 0]), INK],
  [at(puck(0.98, 0.95, 0.24), [0, 1.72, 0], F), hue], [at(hoop(0.7, 0.13), [0, 1.72, 0.5], F), HUE.helmet], [at(puck(0.68, 0.1), [0, 1.72, 0.5], F), INK],
  [at(ball(0.4, 24, 0, 1), [0, 1.75, 0.52], F, [1, 0.5, 1]), GLASS], [at(puck(0.13, 0.06, 0.02), [-0.14, 1.87, 0.7], F), WHITE],
];
export const bulb = (glass = SUNNY) => [
  [lathe([[0, 0], [0.22, 0], [0.42, 0.14], ...[0, 1, 2].flatMap((i) => [[0.5, 0.2 + i * 0.17], [0.42, 0.29 + i * 0.17]]), [0, 0.7]], 26), INK],
  [at(lathe([[0, 0], [0.5, 0], [0.55, 0.06], [0.73, 0.42], [0, 0.42]], 28), [0, 0.68, 0]), WHITE], [at(ball(1.08, 28, -0.74, 1), [0, 1.88, 0]), glass],
];
export const speaker = (hue = HUE.apt) => [
  [at(box(1.8, 0.24, 1.25, 0.07), [0, 0.12, 0]), INK], [at(box(1.6, 2.1, 1.1, 0.14), [0, 1.29, 0]), hue],
  [at(hoop(0.46, 0.12), [0, 0.88, 0.56], F), WHITE], [at(puck(0.44, 0.08), [0, 0.88, 0.56], F), INK], [at(ball(0.16, 12, 0, 1), [0, 0.88, 0.58], F), INK],
  [at(hoop(0.24, 0.1), [0, 1.78, 0.56], F), WHITE], [at(puck(0.23, 0.08, 0.03), [0, 1.78, 0.56], F), INK],
];

// ── the phone and its ticket ────────────────────────────────────────────
const HOLES = 6, TW = 3;
const holes = (side) => list(HOLES * 6, (k) => { const i = Math.floor(k / 6), a = (PI * (k % 6)) / 5; return [-TW / 2 + (TW / HOLES) * (i + 0.5) - cos(a) * 0.115, side * sin(a) * 0.115]; });
export const ticket = (paper = HUE.helmet) => {
  const star = list(10, (i) => { const a = PI / 2 + (i * PI) / 5, q = i % 2 ? 0.28 : 0.58; return [cos(a) * q, sin(a) * q]; });
  return [
    [extrude([[-TW / 2, 0], ...holes(-1), [TW / 2, 0], [TW / 2, -2.4], [TW / 2 - 0.2, -2.6], [-TW / 2 + 0.2, -2.6], [-TW / 2, -2.4]], 0.13), paper],
    [at(extrude(star, 0.05), [0, -0.98, 0.08]), INK],
    ...[0.1, 0.05, 0.16, 0.05, 0.1, 0.05, 0.16, 0.1, 0.05, 0.16].map((w, i) => [at(box(w * 1.3, 0.42, 0.04), [-1 + i * 0.22, -2.1, 0.08]), INK]),
  ];
};
export const phone = (shell = INK, w = 4.5, h = 7.4, d = 0.9) => [
  [at(extrude(roundRect(w, h, 0.7, 8), d, 0.12), [0, h / 2, 0]), shell], [at(box(0.16, 0.9, 0.36, 0.05), [w / 2 + 0.05, h * 0.7, 0]), shell],
];

// ── prices ──────────────────────────────────────────────────────────────
export const bars = (heights, tops = HUE.capstone) => heights.flatMap((h, i) => {
  const x = (i - (heights.length - 1) / 2) * 1.3;
  return [[at(box(1.06, h, 1.06, 0.06), [x, h / 2, 0]), WHITE], [at(box(1.18, 0.34, 1.18, 0.1), [x, h + 0.1, 0]), tops]];
});
export const priceTag = (paper = HUE.helmet) => [
  [extrude([[0.16, 0], [1.2, 0.6], [1.32, 0.74], [1.32, 1.36], [1.2, 1.5], [-1.2, 1.5], [-1.32, 1.36], [-1.32, 0.74], [-1.2, 0.6], [-0.16, 0]], 0.24, 0.04), paper],
  [at(cylinder(0.11, 0.11, 0.28, 14), [0, 0.32, 0], F), INK], [at(box(1.7, 0.17, 0.28, 0.03), [0, 1.16, 0]), INK], [at(box(1.1, 0.17, 0.28, 0.03), [-0.3, 0.84, 0]), INK],
];

export const letterbox = (paint = HOT) => {
  const front = [...arc(0.85, 0, PI, 18).map(([x, y]) => [x, y + 1.15]), [-0.85, 0], [0.85, 0]];
  return [
    [at(box(0.34, 1.9, 0.34, 0.05), [0, 0.95, 0]), INK], [at(extrude(front, 2.4, 0.08), [0, 1.8, 0]), paint],
    [at(extrude(front.map(([x, y]) => [x * 0.84, 0.16 + y * 0.84]), 0.1), [0, 1.8, 1.19]), lift(paint, 0.3)],
    [at(box(1.05, 0.17, 0.1, 0.03), [0, 2.95, 1.25]), INK], [at(box(0.5, 0.12, 0.1, 0.03), [0, 2.2, 1.25]), INK],
  ];
};
// Its flag, drawn round the hinge at [0.93, 2.75, -0.3].
export const boxFlag = () => [[at(box(0.1, 1.2, 0.16, 0.03), [0, 0.6, 0]), INK], [at(box(0.12, 0.44, 0.7, 0.04), [0, 1, 0.27]), WHITE]];

export const pine = (hue, k = 1) => list(3, (i) => [at(cylinder((0.72 - i * 0.17) * k, 0.04, 0.95 * k, 8), [0, (0.85 + i * 0.52) * k, 0], [0, i, 0]), hue]);
export const grass = (hue) => [[0, 0, 0], [0.16, 0.06, -0.3], [-0.15, 0.05, 0.32]].map(([a, b, r]) => [at(cylinder(0.075, 0, 0.62, 4), [a, 0.28, b], [r / 2, 0, r]), hue]);

// ── what stands at each stop ────────────────────────────────────────────
// The picture on the tile for "threat detector", thick and with soft edges.
const shield = (size) => {
  const s = new Shape();
  s.moveTo(0, 14); s.lineTo(12, 10); s.lineTo(12, 1);
  s.bezierCurveTo(12, -7, 7, -11.5, 0, -14); s.bezierCurveTo(-7, -11.5, -12, -7, -12, 1); s.lineTo(-12, 10);
  const tick = [[-6.5, 0.5], [-1.5, -4.5], [7, 5], [4.3, 7.4], [-1.7, 0.7], [-4, 3]];
  return shift([[extrude(s, 5.4, 1.1, 14), WHITE], [extrude(tick, 6.6, 0.4), INK]], [0, 0, 0], [0, 0, 0], size);
};
export const HERO = {
  apt: () => shift(shield(0.215), [0, 4.3, 0]).concat([[at(box(0.7, 1.4, 0.7, 0.08), [0, 0.8, 0]), INK]]),
  helmet: () => shift(helmet(WHITE), [0, 2.6, 0], [0.06, 0, 0], 2.05).concat([[at(cylinder(1.5, 1.1, 2.4, 28), [0, 1.3, 0]), INK]]),
  capstone: () => shift(bars([1.5, 2.3, 1.9, 3.2], INK), [0, 0.3, 0], [0, 0, 0], 1.15).concat(shift(priceTag(), [2.24, 4.7, 0], [0, 0, 0], 1.05)),
  robot: () => shift([...roverBody(HUE.helmet), ...WHEELS.flatMap(([x, z], i) => shift(wheelOf(i), [x, WHEEL_R, z])), ...shift(roverHead(), NECK, [0.05, -0.25, 0])], [0, 0.35, 0], [0, 0, 0], 2.05),
  tickets: () => shift(phone(INK, 3.5, 5.8, 0.9), [0, 0.3, -0.3]).concat([
    [at(extrude(roundRect(3.1, 5.4, 0.5, 8), 0.08), [0, 3.2, 0.2]), WHITE], [at(extrude(roundRect(2.6, 1.3, 0.2), 0.1), [0, 4.9, 0.24]), HUE.apt], [at(box(3, 0.4, 0.5, 0.12), [0, 3.7, 0.45]), INK],
  ], shift(ticket(), [0, 3.6, 0.62], [-0.3, 0, 0], 0.88)),
  pipeline: () => shift(camera(), [-1.25, 0.35, 0.2], [0, 0.18, 0], 2).concat(shift(bulb(), [1.75, 0.35, -0.5], [0, 0, 0], 1.35)),
  contact: () => shift([...letterbox(HOT), ...shift(boxFlag(), [0.93, 2.75, -0.3])], [0, 0.35, 0], [0, 0, 0], 1.45),
};
export const heroGeometry = (id) => solid(...HERO[id](), [at(puck(3.9, 0.34, 0.1, 40), [0, 0.17, 0]), id === 'contact' ? FAR : GROUND_2]);
