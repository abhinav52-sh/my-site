// Draws the live training on the home page. Every score shown is computed here,
// on points the two clients did not train on.
import { federation, predict } from './fed-core.js';

const ROUNDS = 40, GRID = 44;

export default function mount(root, { reduced }) {
  const maps = [...root.querySelectorAll('canvas')];
  const scores = [...root.querySelectorAll('[data-score]')];
  const status = root.querySelector('[data-round]');
  const again = root.querySelector('[data-again]');
  const live = root.querySelector('[role="status"]');
  let runs, round, timer = 0, seed = 7, visible = false;

  const draw = () => {
    const css = getComputedStyle(root);
    const [ink, safe, threat] = ['--ink', '--safe', '--threat'].map((v) => css.getPropertyValue(v).trim());
    maps.forEach((canvas, i) => {
      const client = runs[i >> 1].clients[i & 1];
      const size = Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio || 1));
      if (!size) return;
      if (canvas.width !== size) canvas.width = canvas.height = size;
      const c = canvas.getContext('2d'), cell = size / GRID;
      c.fillStyle = safe; c.fillRect(0, 0, size, size);
      c.fillStyle = threat;
      for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) {
        const p = predict(client.w, ((x + 0.5) / GRID) * 2 - 1, 1 - ((y + 0.5) / GRID) * 2);
        c.globalAlpha = Math.min(1, Math.max(0, (p - 0.5) * 6 + 0.5));
        c.fillRect(Math.floor(x * cell), Math.floor(y * cell), Math.ceil(cell), Math.ceil(cell));
      }
      c.globalAlpha = 1;
      const r = Math.max(2, size / 90);
      for (const [x, y, t] of client.train.slice(0, 130)) {
        c.beginPath(); c.arc(((x + 1) / 2) * size, ((1 - y) / 2) * size, t ? r * 1.15 : r, 0, 7);
        c.fillStyle = t ? ink : '#fff'; c.fill();
        c.lineWidth = r * 0.45; c.strokeStyle = t ? '#fff' : ink; c.stroke();
      }
    });
    const pct = runs.map((run) => { const [a, b] = run.scores(); return Math.round((a + b) * 50); });
    scores.forEach((el, i) => { el.textContent = `${pct[i]}%`; });
    status.textContent = round < ROUNDS ? `Round ${round} of ${ROUNDS}` : `Trained for ${ROUNDS} rounds, just now, on your device`;
    return pct;
  };
  const step = () => {
    round++; runs.forEach((run) => run.round());
    const pct = draw();
    if (round >= ROUNDS) {
      clearInterval(timer); timer = 0; again.disabled = false;
      live.textContent = `Finished. Sharing the whole model: ${pct[0]}% right. Keeping the final layer private: ${pct[1]}% right.`;
    }
  };
  const go = () => { if (!timer && round < ROUNDS && visible) timer = setInterval(step, 130); };
  const begin = () => {
    runs = ['all', 'base'].map((share) => federation(share, seed));
    round = 0; again.disabled = true;
    if (reduced) { while (round < ROUNDS - 1) { round++; runs.forEach((run) => run.round()); } step(); } else { draw(); go(); }
  };
  again.addEventListener('click', () => { seed = (Math.random() * 1e9) | 0; begin(); });
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) go(); else { clearInterval(timer); timer = 0; }
  }, { threshold: 0.35 }).observe(root);
  new ResizeObserver(() => draw()).observe(maps[0]);
  begin();
}
