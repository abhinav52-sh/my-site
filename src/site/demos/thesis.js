// The thesis idea, trained for real while you watch (fed-core.js): two clients
// with different data. Share everything, or keep the final layer private.
import { federation, predict } from '../fed-core.js';
import { stage } from './kit.js';

const ROUNDS = 40, GRID = 40;

export default function mount(el, { reduced } = {}) {
  const s = stage(el, 'thesis');
  s.root.innerHTML = `<div class="th__eyes">${[1, 2].map((n) => `<div><canvas width="10" height="10" aria-hidden="true"></canvas><b data-score></b><span>Client ${n}</span></div>`).join('')}</div>
    <div class="th__pick" role="group" aria-label="What the clients share"><button data-share="all">Share everything</button><button data-share="base">Keep the last layer private</button></div>
    <p class="th__say"><span data-round></span> <span role="status"></span></p>`;
  const maps = [...s.root.querySelectorAll('canvas')], score = [...s.root.querySelectorAll('[data-score]')], say = s.root.querySelector('[data-round]'), status = s.root.querySelector('[role="status"]');
  let share = 'base', run, round = 0, timer = 0, visible = false, seed = 7;
  const draw = () => {
    const css = getComputedStyle(s.root), threat = css.getPropertyValue('--accent').trim(), ink = css.getPropertyValue('--text').trim(), ground = css.getPropertyValue('--ground').trim();
    maps.forEach((c, i) => {
      const client = run.clients[i], size = Math.round(c.clientWidth * Math.min(2, devicePixelRatio || 1)); if (!size) return;
      if (c.width !== size) c.width = c.height = size;
      const g = c.getContext('2d'), cell = size / GRID; g.clearRect(0, 0, size, size); g.fillStyle = threat;
      // the model's answer, as dots: the surer it is of a threat, the bigger
      for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) {
        const px = ((x + 0.5) / GRID) * 2 - 1, py = 1 - ((y + 0.5) / GRID) * 2; if (px * px + py * py > 0.97) continue;
        const p = predict(client.w, px, py), r = cell * (0.06 + 0.42 * Math.min(1, Math.max(0, (p - 0.5) * 5 + 0.5)));
        g.beginPath(); g.arc((x + 0.5) * cell, (y + 0.5) * cell, r, 0, 7); g.fill();
      }
      for (const [x, y, t] of client.train.slice(0, 90)) {
        if (x * x + y * y > 0.86) continue;
        g.beginPath(); g.arc(((x + 1) / 2) * size, ((1 - y) / 2) * size, size / 62, 0, 7);
        g.fillStyle = t ? ink : ground; g.fill(); g.lineWidth = size / 170; g.strokeStyle = t ? ground : ink; g.stroke();
      }
    });
    run.scores().forEach((v, i) => { score[i].textContent = `${Math.round(v * 100)}%`; });
    say.textContent = round < ROUNDS ? `Training on your device, round ${round} of ${ROUNDS}` : 'Threats found on data neither client trained on.';
  };
  const step = () => { round++; run.round(); draw(); if (round >= ROUNDS) { s.clear(timer); timer = 0; status.textContent = share === 'all' ? 'One shared answer cannot suit both.' : 'Each client keeps its own answer.'; } };
  const go = () => { if (!timer && round < ROUNDS && visible && run) timer = s.every(110, step); };
  const begin = (next) => {
    share = next; run = federation(share, seed); round = 0; status.textContent = '';
    s.root.querySelectorAll('[data-share]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.share === share));
    if (reduced) { while (round < ROUNDS - 1) { round++; run.round(); } step(); } else { draw(); go(); }
  };
  s.on(s.root, 'click', (e) => { const b = e.target.closest('[data-share]'); if (!b) return; if (b.dataset.share === share) seed = (Math.random() * 1e9) | 0; begin(b.dataset.share); });
  const seen = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) go(); else { s.clear(timer); timer = 0; } }, { threshold: 0.3 });
  seen.observe(s.root);
  const size = new ResizeObserver(draw), theme = new MutationObserver(draw);
  begin('base'); size.observe(maps[0]); theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return { destroy() { seen.disconnect(); size.disconnect(); theme.disconnect(); s.destroy(); } };
}
