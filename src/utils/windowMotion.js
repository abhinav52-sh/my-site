import { prefersReducedMotion } from './useReducedMotion';

// How windows move: out of their icon and back into it, and a tilt while they
// are carried. Only transform and opacity, written straight to the element.

const SPRING = 'linear(0, 0.012, 0.05 3%, 0.2 7.5%, 0.62 17%, 0.82 23%, 0.95 30%, 1.01 37%, 1.025 45%, 1.018 56%, 1.003 75%, 1)';
const play = (el, frames, options) => {
  try { return el.animate(frames, options); } catch { return el.animate(frames, { ...options, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)' }); }
};
const pose = (x, y, turn, scale) => `translate(${x}px, ${y}px) perspective(1100px) rotateX(${turn}deg) scale(${scale})`;

// From the middle of a window to the middle of its icon.
const toIcon = (el, id) => {
  const icon = document.querySelector(`.dock [data-launch="${id}"] .app-icon, .phone [data-launch="${id}"] .app-icon`);
  const from = icon?.getBoundingClientRect();
  const box = { x: el.offsetLeft + el.offsetWidth / 2, y: el.offsetTop + el.offsetHeight / 2, w: el.offsetWidth };
  if (!from?.width) return [0, 40, 0.9];
  return [from.x + from.width / 2 - box.x, from.y + from.height / 2 - box.y, Math.max(0.05, from.width / box.w)];
};

// Each returns the running animation, or null when motion is reduced.
export const rise = (el, id) => {
  if (prefersReducedMotion() || !el.animate) return null;
  const [x, y, s] = toIcon(el, id);
  return play(el, [{ transform: pose(x, y, -38, s), opacity: 0 }, { opacity: 1, offset: 0.22 }, { transform: pose(0, 0, 0, 1), opacity: 1 }], { duration: 560, easing: SPRING });
};
export const sink = (el, id) => {
  if (prefersReducedMotion() || !el.animate) return null;
  const [x, y, s] = toIcon(el, id);
  return el.animate([{ transform: pose(0, 0, 0, 1), opacity: 1 }, { opacity: 1, offset: 0.6 }, { transform: pose(x, y, -38, s), opacity: 0 }], { duration: 300, easing: 'cubic-bezier(0.5, 0, 0.75, 0.4)', fill: 'forwards' });
};

// While a window is carried it leans into the movement, then settles.
export const createTilt = (el) => {
  const at = { x: 0, y: 0, vx: 0, vy: 0, s: 1 }, goal = { x: 0, y: 0, s: 1 };
  let frame = 0, last = 0;
  const tick = (now) => {
    const step = Math.min(2, (now - last) / 16.7 || 1); last = now;
    for (const k of ['x', 'y']) { const v = `v${k}`; at[v] = (at[v] + (goal[k] - at[k]) * 0.11 * step) * 0.74 ** step; at[k] += at[v] * step; goal[k] *= 0.86 ** step; }
    at.s += (goal.s - at.s) * 0.2 * step;
    const rest = goal.s === 1 && Math.abs(at.x) + Math.abs(at.y) + Math.abs(at.vx) + Math.abs(at.vy) < 0.03 && Math.abs(at.s - 1) < 0.0006;
    el.style.transform = rest ? '' : `perspective(1100px) rotateX(${at.y.toFixed(3)}deg) rotateY(${at.x.toFixed(3)}deg) scale(${at.s.toFixed(4)})`;
    frame = rest ? 0 : requestAnimationFrame(tick);
  };
  const wake = () => { if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } };
  const clamp = (v) => Math.max(-11, Math.min(11, v));
  return {
    push(dx, dy) { goal.x = clamp(goal.x + dx * 0.3); goal.y = clamp(goal.y - dy * 0.26); goal.s = 1.012; wake(); },
    drop() { goal.s = 1; wake(); },
    stop() { cancelAnimationFrame(frame); frame = 0; el.style.transform = ''; },
  };
};
