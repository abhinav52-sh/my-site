// Everything solid in the VR room, built from a few plain forms. Metres.
import { build } from './solid.js';
import { TAU, about, pitch, times, yaw } from './math.js';

export const INK = [0.918, 0.949, 0.937], DARK = [0.06, 0.13, 0.155], STEEL = [0.45, 0.54, 0.57], GROUND = [0.055, 0.157, 0.188];
export const COLOUR = { tickets: [1, 0.624, 0.776], discountmate: [0.455, 0.776, 0.973], iot: [1, 0.541, 0.361], thesis: [0.733, 0.659, 1], helmet: [1, 0.804, 0.259], robot: [0.545, 0.859, 0.565] };
const { tickets: PINK, discountmate: BLUE, iot: ORANGE, thesis: VIOLET, helmet: YELLOW, robot: GREEN } = COLOUR;
const WOOD = [0.55, 0.37, 0.24], CRUST = [0.8, 0.55, 0.3], RED = [0.86, 0.27, 0.23];
const X = about([1, 0, 0], TAU / 4), Z = about([0, 0, 1], TAU / 4);
const rough = (k) => { const s = Math.sin(k * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

// ── the place ──
export const stage = () => {
  const b = build();
  b.lathe([[0, 0], [3.5, 0], [3.62, -0.05], [3.62, -0.3]], [[0.075, 0.195, 0.23], [0.13, 0.29, 0.335], [0.05, 0.14, 0.17]], {}, 72);
  b.lathe([[0, -0.3], [40, -0.3]], [0.045, 0.13, 0.155], {}, 48);
  for (const [r, y, tall, c, seed] of [[12, -0.3, 2.2, [0.1, 0.27, 0.3], 1], [17, -0.3, 4, [0.12, 0.31, 0.35], 9], [24, -0.3, 6.6, [0.15, 0.37, 0.41], 23]]) { // hills
    const n = 54, at = (i, k) => { const a = (i / n) * TAU, rr = r * (1 + 0.1 * rough(i % n + seed)) + k * 2.4; return [Math.sin(a) * rr, k ? y + tall * (0.35 + 0.65 * rough((i % n) * 1.7 + seed)) : y, -Math.cos(a) * rr]; };
    for (let i = 0; i < n; i++) { const shade = c.map((x) => x * (0.9 + 0.25 * rough(i + seed * 3))); b.face([at(i, 0), at(i + 1, 0), at(i + 1, 1)], shade); b.face([at(i, 0), at(i + 1, 1), at(i, 1)], shade); }
  }
  for (let i = 0; i < 46; i++) { // pines
    const a = i * 2.399963, ahead = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.75, r = (ahead ? 10.5 : 6.4) + rough(i) * (ahead ? 1.6 : 5.2), h = (0.9 + rough(i + 50) * 1.3) * (ahead ? 0.75 : 1), o = { at: [Math.sin(a) * r, -0.3, -Math.cos(a) * r], s: h }, c = [0.08 + rough(i + 9) * 0.03, 0.27 + rough(i + 3) * 0.06, 0.26];
    b.rod(0.05, 0.3, [0.2, 0.18, 0.17], { ...o, at: [o.at[0], -0.3 + 0.12 * h, o.at[2]] }, 6);
    b.lathe([[0, 0.2], [0.36, 0.2], [0, 0.75]], c, o, 7); b.lathe([[0, 0.5], [0.27, 0.5], [0, 1.02]], c.map((x) => x * 1.12), o, 7);
  }
  return b;
};
export const rim = () => build().ring(3.56, 0.012, INK, { at: [0, -0.01, 0] }, 90);
const TOP = [0.8, 0.86, 0.85], SIDE = [0.13, 0.29, 0.335];
export const TABLE = { y: 0.86, r0: 0.52, r1: 0.88 };
export const table = (from, to) => {
  const b = build().crescent(TABLE.r0, TABLE.r1, from, to, TABLE.y, 0.035, TOP, SIDE);
  for (const t of [0.14, 0.86]) { const a = from + (to - from) * t; b.rod(0.028, TABLE.y - 0.03, SIDE, { at: [Math.sin(a) * 0.7, (TABLE.y - 0.03) / 2, -Math.cos(a) * 0.7] }); b.rod(0.13, 0.02, SIDE, { at: [Math.sin(a) * 0.7, 0.01, -Math.cos(a) * 0.7] }, 24); }
  return b;
};
export const easel = (w, h) => build().slab(w + 0.03, h + 0.03, 0.028, 0.045, SIDE, { at: [0, 0, -0.018] });
export const post = () => build().rod(0.028, 0.9, SIDE, { at: [0, 0.45, 0] }).rod(0.2, 0.024, SIDE, { at: [0, 0.012, 0] }, 28);
export const screen = (w, h) => build().slab(w + 0.06, h + 0.06, 0.05, 0.05, DARK, { at: [0, 0, -0.03] });
export const plate = (c) => build().ring(0.092, 0.01, c, { at: [0, 0.008, 0] }).rod(0.086, 0.01, SIDE, { at: [0, 0.005, 0] }, 28);
export const halo = () => build().ring(0.066, 0.005, [1, 1, 1], { at: [0, 0.006, 0] });
export const joint = () => build().ball(1, [0.86, 0.9, 0.89], {}, 10);
export const wand = () => build().rod(0.017, 0.11, [0.8, 0.86, 0.85], { turn: X, at: [0, -0.012, 0.045] }).ring(0.03, 0.006, STEEL, { turn: pitch(0.5), at: [0, 0.004, -0.02] }).rod(0.02, 0.012, DARK, { at: [0, 0.006, 0.004] });

// ── the mine ──
export const mine = () => {
  const b = build(), SEG = 11, LONG = 22, z = (i) => 3.2 - i * 0.95;
  const wall = (i, k) => { const a = Math.PI * (k / SEG), r = 1.95 + (rough(i * 13.7 + k * 3.1) - 0.5) * 0.42; return [Math.cos(a) * r, Math.max(0, Math.sin(a) * r * 1.22), z(i) + (rough(i * 5.1 + k * 7.7) - 0.5) * 0.4]; };
  for (let i = 0; i < LONG; i++) {
    for (let k = 0; k < SEG; k++) { const c = 0.8 + 0.5 * rough(i * 3 + k * 17), rock = [0.36 * c, 0.29 * c, 0.25 * c]; b.face([wall(i, k), wall(i + 1, k + 1), wall(i + 1, k)], rock); b.face([wall(i, k), wall(i, k + 1), wall(i + 1, k + 1)], rock.map((x) => x * 0.9)); }
    b.face([[-2.3, 0, z(i)], [2.3, 0, z(i)], [2.3, 0, z(i + 1)], [-2.3, 0, z(i + 1)]], [0.27, 0.22, 0.19]);
    b.slab(0.9, 0.05, 0.13, 0.01, WOOD.map((x) => x * 0.7), { at: [0, 0.025, z(i) - 0.4] });
  }
  for (const x of [-0.32, 0.32]) b.slab(0.045, 0.06, 20, 0.008, STEEL, { at: [x, 0.08, -6.6] });
  for (let i = 0; i < 8; i++) { // timber, every two and a half metres
    const at = 1.4 - i * 2.4 - (i ? 0.8 : 0); for (const s of [-1, 1]) b.slab(0.17, 2.15, 0.17, 0.02, WOOD, { at: [s * 1.42, 1.07, at], turn: about([0, 0, 1], s * 0.06) }); b.slab(3.05, 0.19, 0.19, 0.02, WOOD, { at: [0, 2.2, at] });
  }
  for (let i = 0; i < 16; i++) b.ball(0.08 + rough(i) * 0.14, [0.3, 0.25, 0.22], { at: [(i % 2 ? 1 : -1) * (0.95 + rough(i + 30) * 0.5), 0.05, 1 - i * 0.75] }, 6);
  return b;
};
export const endOfMine = () => build().face([[-3, -1, -17.6], [3, -1, -17.6], [3, 4, -17.6], [-3, 4, -17.6]], [0.1, 0.08, 0.07]);

// ── things to hold ──
export const PHONE = { w: 0.2, h: 0.4 };
export const phone = () => build().slab(0.216, 0.416, 0.018, 0.03, DARK, { at: [0, 0, -0.0105] }).slab(0.05, 0.05, 0.006, 0.014, STEEL, { at: [0.06, 0.15, -0.022] }).slab(0.006, 0.05, 0.008, 0.003, STEEL, { at: [0.111, 0.06, -0.01] });
export const ticket = () => {
  const b = build().slab(0.2, 0.094, 0.004, 0.01, PINK).slab(0.128, 0.066, 0.002, 0.004, INK, { at: [-0.026, 0, 0.0025] }).slab(0.128, 0.066, 0.002, 0.004, INK, { at: [-0.026, 0, -0.0025] });
  for (let i = 0; i < 9; i++) b.slab(0.003 + (i % 3) * 0.0015, 0.05, 0.002, 0.001, DARK, { at: [0.052 + i * 0.0045, 0, 0.0028] });
  for (let i = 0; i < 3; i++) b.slab(0.09 - i * 0.025, 0.007, 0.002, 0.002, i ? STEEL : DARK, { at: [-0.04 - i * 0.0125, 0.017 - i * 0.017, 0.0038] });
  return b;
};
export const lock = () => {
  const b = build().slab(0.11, 0.1, 0.05, 0.018, VIOLET, { at: [0, -0.02, 0] }, 0.006).ring(0.036, 0.011, STEEL, { turn: about([1, 0, 0], -TAU / 4), at: [0, 0.034, 0] }, 20, 0, Math.PI);
  for (const s of [-1, 1]) b.rod(0.011, 0.03, STEEL, { at: [s * 0.036, 0.026, 0] });
  for (let i = 0; i < 9; i++) b.rod(0.008, 0.006, INK, { turn: X, at: [((i % 3) - 1) * 0.024, -0.02 + (1 - Math.floor(i / 3)) * 0.024, 0.026] }, 10);
  return b;
};
export const camera = () => build().ball(0.055, INK, { at: [0, 0.02, 0] }, 20).ring(0.03, 0.007, DARK, { turn: X, at: [0, 0.022, 0.043] }).ball(0.026, BLUE, { at: [0, 0.022, 0.035] }, 14).lathe([[0, -0.062], [0.046, -0.062], [0.042, -0.05], [0.014, -0.044], [0.014, -0.02]], DARK);
export const bulb = () => build().ball(0.052, YELLOW, { at: [0, 0.024, 0] }, 20).lathe([[0.034, -0.016], [0.022, -0.034]], INK).lathe([[0.022, -0.034], [0.022, -0.06], [0.01, -0.068], [0, -0.068]], STEEL);
export const bread = () => { const b = build().slab(0.17, 0.09, 0.09, 0.034, CRUST, {}, 0.016); for (let i = 0; i < 4; i++) b.slab(0.012, 0.004, 0.06, 0.0018, [0.95, 0.8, 0.58], { at: [-0.048 + i * 0.032, 0.0455, 0], turn: yaw(0.5) }); return b; };
export const milk = () => build().rod(0.045, 0.13, INK, { at: [0, -0.015, 0] }).lathe([[0.043, 0.049], [0.018, 0.078], [0.018, 0.09]], INK).rod(0.02, 0.02, BLUE, { at: [0, 0.096, 0] }).lathe([[0.0457, -0.05], [0.0457, 0.01]], BLUE);
export const oil = () => build().lathe([[0, -0.08], [0.035, -0.08], [0.037, 0.02], [0.013, 0.05], [0.013, 0.085]], [0.62, 0.6, 0.2]).rod(0.015, 0.02, DARK, { at: [0, 0.093, 0] }).lathe([[0.0378, -0.05], [0.0378, 0.005]], INK);
export const coffee = () => build().slab(0.09, 0.13, 0.055, 0.012, [0.36, 0.22, 0.17], {}, 0.006).slab(0.06, 0.05, 0.004, 0.008, ORANGE, { at: [0, -0.005, 0.028] }).slab(0.092, 0.016, 0.02, 0.004, DARK, { at: [0, 0.066, 0] });
export const LEVER = 0.19;
export const leverBase = () => build().slab(0.16, 0.05, 0.12, 0.016, SIDE, { at: [0, 0.025, 0] }).rod(0.022, 0.05, STEEL, { turn: X, at: [0, 0.05, 0] });
export const lever = () => build().rod(0.009, LEVER, STEEL, { at: [0, LEVER / 2, 0] }).ball(0.028, VIOLET, { at: [0, LEVER, 0] }, 16);
export const marble = () => build().ball(0.034, INK, {}, 18);
export const hat = () => {
  const cap = []; for (let i = 0; i <= 9; i++) { const a = (i / 9) * TAU / 4; cap.push([Math.cos(a) * 0.135, Math.sin(a) * 0.12]); } cap[9][0] = 0;
  const b = build().lathe(cap, YELLOW, {}, 30).lathe([[0.135, 0], [0.168, -0.008], [0.168, -0.014], [0.13, -0.01]], YELLOW, {}, 30).lathe([[0.13, -0.004], [0.11, 0.05], [0, 0.1]], DARK, {}, 20);
  for (const x of [-0.045, 0, 0.045]) b.ring(Math.sqrt(0.13 ** 2 - x * x) * 0.97, 0.007, YELLOW.map((c) => c * 1.06), { turn: times(Z, pitch(0)), at: [x, 0, 0] }, 26, -TAU / 4, TAU / 4);
  b.rod(0.03, 0.026, DARK, { turn: X, at: [0, 0.05, -0.135] }).rod(0.022, 0.01, [1, 0.97, 0.85], { turn: X, at: [0, 0.05, -0.149] }); // the lamp, towards -z: the way you look
  b.slab(0.1, 0.055, 0.045, 0.008, DARK, { at: [0, 0.035, 0.14] }).rod(0.003, 0.13, STEEL, { at: [0.035, 0.12, 0.14] }).ball(0.007, ORANGE, { at: [0.035, 0.19, 0.14] }, 8);
  return b;
};
export const bigHat = () => { const b = hat(); b.rod(0.06, 0.01, SIDE, { at: [0, -0.02, 0] }); return b; };
export const remote = () => build().slab(0.21, 0.1, 0.034, 0.024, DARK, { turn: X }).rod(0.027, 0.006, STEEL, { at: [-0.06, 0.019, 0] }).rod(0.027, 0.006, STEEL, { at: [0.06, 0.019, 0] }).rod(0.004, 0.1, STEEL, { at: [0.085, 0.045, -0.05] }).ball(0.007, GREEN, { at: [0.085, 0.098, -0.05] }, 8).slab(0.03, 0.012, 0.004, 0.004, YELLOW, { turn: X, at: [0, 0.018, -0.02] });
export const stick = () => build().rod(0.007, 0.034, STEEL, { at: [0, 0.017, 0] }).ball(0.015, GREEN, { at: [0, 0.036, 0] }, 12);
export const VIEW = { w: 0.42, h: 0.236 };
export const tablet = () => build().slab(VIEW.w + 0.04, VIEW.h + 0.04, 0.02, 0.022, DARK, { at: [0, 0, -0.012] }).slab(0.05, 0.12, 0.024, 0.01, GREEN, { at: [-VIEW.w / 2 - 0.028, 0, -0.012] }).slab(0.05, 0.12, 0.024, 0.01, GREEN, { at: [VIEW.w / 2 + 0.028, 0, -0.012] });
export const field = () => {
  const b = build().slab(4.0, 2.55, 0.03, 0.12, [0.13, 0.31, 0.27], { turn: X, at: [0, -0.015, 0] });
  for (let i = 0; i < 9; i++) { const a = i * 2.399963, x = Math.cos(a) * 1.85, z = Math.sin(a) * 1.13, r = 0.07 + rough(i) * 0.09; b.ball(r, [0.5, 0.58, 0.58], { at: [x, r * 0.35, z], turn: yaw(i) }, 6); }
  for (let i = 0; i < 26; i++) { const x = (rough(i) - 0.5) * 3.7, z = (rough(i + 40) - 0.5) * 2.3; for (let k = 0; k < 3; k++) b.lathe([[0.008, 0], [0, 0.05 + 0.04 * rough(i + k)]], GREEN.map((c) => c * 0.72), { at: [x + k * 0.016, 0, z], turn: about([0, 0, 1], (k - 1) * 0.35) }, 4); }
  return b;
};
export const mock = () => { const b = build().rod(0.095, 0.035, [0.32, 0.36, 0.28], { at: [0, 0.017, 0] }, 22).rod(0.04, 0.02, RED, { at: [0, 0.042, 0] }, 16); for (let i = 0; i < 6; i++) b.ball(0.009, STEEL, { at: [Math.cos(i * TAU / 6) * 0.07, 0.036, Math.sin(i * TAU / 6) * 0.07] }, 6); return b; };
export const bolt = () => build().lathe([[0, 0.03], [0.036, 0.03], [0.036, 0.056], [0, 0.056]], YELLOW, {}, 6).rod(0.016, 0.08, STEEL, { at: [0, -0.01, 0] }).ring(0.016, 0.003, STEEL, { at: [0, -0.03, 0] }).ring(0.016, 0.003, STEEL, { at: [0, -0.018, 0] }).ring(0.016, 0.003, STEEL, { at: [0, -0.006, 0] });
export const flag = () => build().rod(0.005, 0.22, INK, { at: [0, 0.11, 0] }, 8).face([[0.004, 0.22, 0], [0.1, 0.185, 0], [0.004, 0.15, 0]], YELLOW);
export const pen = () => build().rod(0.009, 0.1, INK, { turn: X, at: [0, 0, 0.03] }).lathe([[0.009, 0], [0.002, 0.026], [0, 0.026]], [1, 1, 1], { turn: about([1, 0, 0], -TAU / 4), at: [0, 0, -0.02] });

// ── the six small ones on the right-hand table ──
export const small = {
  tickets: () => build().slab(0.062, 0.115, 0.012, 0.011, DARK).slab(0.052, 0.1, 0.002, 0.006, PINK, { at: [0, 0, 0.0068] }).slab(0.04, 0.022, 0.002, 0.004, INK, { at: [0, 0.03, 0.0082] }).slab(0.04, 0.022, 0.002, 0.004, INK, { at: [0, 0, 0.0082] }).slab(0.04, 0.014, 0.002, 0.006, DARK, { at: [0, -0.034, 0.0082] }),
  discountmate: () => { const b = build().slab(0.12, 0.05, 0.012, 0.01, SIDE, { turn: X, at: [0, -0.05, 0] }); [0.09, 0.07, 0.076, 0.05, 0.035].forEach((h, i) => b.slab(0.016, h, 0.03, 0.004, i > 2 ? BLUE : INK, { at: [(i - 2) * 0.022, -0.044 + h / 2, 0] })); return b; },
  iot: () => { const b = lock(); for (let i = 0; i < b.out.length; i += 9) if (b.out[i + 6] === VIOLET[0]) { b.out[i + 6] = ORANGE[0]; b.out[i + 7] = ORANGE[1]; b.out[i + 8] = ORANGE[2]; } return b; },
  thesis: () => { const p = [[0, 0.056], [0.046, 0.04], [0.044, -0.005], [0.026, -0.04], [0, -0.058], [-0.026, -0.04], [-0.044, -0.005], [-0.046, 0.04]].reverse(), b = build(), n = p.length; b.face(p.map(([x, y]) => [x, y, 0.011]), VIOLET); b.face(p.map(([x, y]) => [x, y, -0.011]).reverse(), VIOLET); for (let i = 0; i < n; i++) { const a = p[i], c = p[(i + 1) % n]; b.face([[...a, -0.011], [...c, -0.011], [...c, 0.011], [...a, 0.011]], VIOLET.map((x) => x * 0.8)); } return b.slab(0.014, 0.05, 0.004, 0.004, INK, { at: [0.008, 0.002, 0.013], turn: about([0, 0, 1], -0.62) }).slab(0.012, 0.026, 0.004, 0.004, INK, { at: [-0.014, -0.006, 0.013], turn: about([0, 0, 1], 0.7) }); },
  helmet: () => { const b = build(), s = hat().out; for (let i = 0; i < s.length; i += 9) b.out.push(s[i] * 0.4, s[i + 1] * 0.4 - 0.02, s[i + 2] * 0.4, ...s.slice(i + 3, i + 9)); return b; },
  robot: () => { const b = build().slab(0.09, 0.03, 0.055, 0.005, DARK, { at: [0, -0.012, 0] }).slab(0.022, 0.026, 0.024, 0.004, INK, { at: [0.03, 0.022, 0] }).rod(0.007, 0.006, GREEN, { turn: Z, at: [0.043, 0.023, 0] }, 10).rod(0.0015, 0.05, STEEL, { at: [-0.032, 0.026, -0.015] }, 6); for (const x of [-0.03, 0.03]) for (const z of [-0.036, 0.036]) b.rod(0.021, 0.014, GREEN, { turn: X, at: [x, -0.028, z] }, 14).rod(0.009, 0.016, DARK, { turn: X, at: [x, -0.028, z] }, 10); return b; },
};
