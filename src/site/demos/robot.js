// Drive the robot. On the home page the big dots are the robot; anywhere else
// this draws its own view of the ground from above.
import { stage } from './kit.js';
import { createRobot, FIELD, METAL, SIZE } from './robot-sim.js';

const KEYS = { ArrowUp: 'forward', ArrowDown: 'backward', ArrowLeft: 'left', ArrowRight: 'right', w: 'forward', s: 'backward', a: 'left', d: 'right' };
export default function mount(el, { reduced } = {}) {
  const s = stage(el, 'robot'), sim = createRobot(), field = 'field' in el.dataset;
  el.sim = sim;
  s.root.innerHTML = `${field ? '' : '<canvas class="ro__map" aria-hidden="true"></canvas>'}<div class="ro__desk">
    <figure><canvas class="ro__cam" width="480" height="300" aria-hidden="true"></canvas><figcaption>What its camera sees</figcaption></figure>
    <div class="ro__pad" role="group" aria-label="Drive the robot">${[['forward', 'M10 4l6 9H4z'], ['left', 'M4 10l9-6v12z'], ['backward', 'M10 16l6-9H4z'], ['right', 'M16 10 7 4v12z']].map(([c, d]) => `<button data-cmd="${c}" aria-label="${c[0].toUpperCase() + c.slice(1)}"><svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="${d}"/></svg></button>`).join('')}</div>
    <div class="ro__act"><button data-act="patrol" disabled>Repeat my path</button><button data-act="reset">Start again</button><p role="status">Hold a button, or use the arrow keys.</p></div></div>`;
  const $ = (q) => s.root.querySelector(q), cam = $('.ro__cam'), map = $('.ro__map'), status = $('[role="status"]');
  let held = '', visible = false, raf = 0, before = 0, said = '';
  const tell = (t) => { if (t !== said) { said = t; status.textContent = t; } };
  const colours = () => { const c = getComputedStyle(s.root); return ['--text', '--accent', '--ground-2', '--muted'].map((v) => c.getPropertyValue(v).trim()); };

  // First-person view: ground dots and metal, from the camera on its turning mount.
  const look = ([ink, accent, bg]) => {
    const g = cam.getContext('2d'), W = 240, H = 150; g.setTransform(2, 0, 0, 2, 0, 0); g.globalAlpha = 1; g.fillStyle = bg; g.fillRect(0, 0, W, H);
    const a = sim.a + sim.pan, c = Math.cos(a), n = Math.sin(a);
    const dot = (x, z, y, r, col) => { const dx = x - sim.x, dz = z - sim.z, f = dx * c - dz * n, side = dx * n + dz * c; if (f < 0.07) return; g.globalAlpha = Math.min(1, 1.25 - f / 2.6); g.fillStyle = col; g.beginPath(); g.arc(W / 2 + (side / f) * 130, H * 0.42 + ((0.17 - y) / f) * 130, Math.min(26, r / f), 0, 7); g.fill(); };
    if (g.globalAlpha) for (let x = -FIELD.w; x <= FIELD.w + 0.01; x += 0.125) for (let z = -FIELD.d; z <= FIELD.d + 0.01; z += 0.119) dot(x, z, 0, 0.9, ink);
    for (let t = 0; t < 80; t++) { const e = t / 20, k = (e % 1) * 2 - 1, p = [[k * FIELD.w, -FIELD.d], [FIELD.w, k * FIELD.d], [k * FIELD.w, FIELD.d], [-FIELD.w, k * FIELD.d]][Math.floor(e)]; for (let y = 0; y < 3; y++) dot(p[0], p[1], 0.06 + y * 0.07, 1.5, ink); }
    METAL.forEach(([x, z], i) => { if (sim.found[i]) for (let k = 0; k < 26; k++) { const q = k * 2.4, r = Math.sqrt(k / 26) * 0.15; dot(x + Math.cos(q) * r, z + Math.sin(q) * r, 0.015, 2.6, accent); } });
    g.globalAlpha = 1;
  };
  const above = ([ink, accent, , muted]) => {
    const W = map.clientWidth, dpr = Math.min(2, devicePixelRatio || 1), H = map.clientHeight; if (!W) return;
    if (map.width !== Math.round(W * dpr)) { map.width = Math.round(W * dpr); map.height = Math.round(H * dpr); }
    const g = map.getContext('2d'), u = Math.min(W / (FIELD.w * 2.1), H / (FIELD.d * 2.1)); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); g.translate(W / 2, H / 2);
    const dot = (x, z, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x * u, z * u, r, 0, 7); g.fill(); };
    g.globalAlpha = 0.5; for (let x = -FIELD.w; x <= FIELD.w + 0.01; x += 0.1) for (let z = -FIELD.d; z <= FIELD.d + 0.01; z += 0.095) dot(x, z, 1.1, muted); g.globalAlpha = 1;
    METAL.forEach(([x, z], i) => { if (sim.found[i]) for (let k = 0; k < 60; k++) { const r = Math.sqrt(k / 60) * 0.14; dot(x + Math.cos(k * 2.4) * r, z + Math.sin(k * 2.4) * r, 2, accent); } });
    sim.path.forEach(([x, z]) => dot(x, z, 2.2, accent));
    const c = Math.cos(sim.a), n = Math.sin(sim.a), put = (f, sd, r) => dot(sim.x + (f * c + sd * n) * SIZE, sim.z + (sd * c - f * n) * SIZE, r * SIZE, ink);
    for (let f = -0.15; f <= 0.151; f += 0.03) for (let sd = -0.08; sd <= 0.081; sd += 0.027) put(f, sd, u * 0.011);
    for (const f of [-0.1, 0.1]) for (const sd of [-0.125, 0.125]) for (let k = -2; k <= 2; k++) put(f + k * 0.022, sd, u * 0.017);
    dot(sim.x + 0.12 * c * SIZE, sim.z - 0.12 * n * SIZE, u * 0.045, accent);
  };
  const frame = (t) => {
    raf = 0; const dt = Math.min(0.04, (t - before) / 1000 || 0.016); before = t;
    if (held) sim.send(held);
    sim.step(dt);
    const c = colours(); look(c); if (map) above(c);
    $('[data-act="patrol"]').disabled = !sim.recorded();
    if (sim.near >= 0) tell('Metal found under the robot.'); else if (sim.replay) tell('Driving your path again by itself.'); else if (sim.moving) tell(`Received: ${sim.cmd}`); else if (sim.recorded()) tell(sim.found.every(Boolean) ? 'You found all four pieces of metal.' : `No signal, so it stopped. ${sim.found.filter(Boolean).length} of 4 pieces of metal found.`);
    if (visible && !document.hidden) raf = requestAnimationFrame(frame);
  };
  const wake = () => { if (!raf && visible) { before = performance.now(); raf = requestAnimationFrame(frame); } };
  const press = (cmd) => { held = cmd; s.root.querySelectorAll('[data-cmd]').forEach((b) => b.classList.toggle('is-down', b.dataset.cmd === cmd)); };
  s.on(s.root, 'pointerdown', (e) => { const b = e.target.closest('[data-cmd]'); if (b) { e.preventDefault(); b.setPointerCapture(e.pointerId); press(b.dataset.cmd); } });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) s.on(s.root, t, () => press(''));
  s.on(s.root, 'contextmenu', (e) => { if (e.target.closest('[data-cmd]')) e.preventDefault(); });
  // The arrow keys drive only while the robot fills the view, and give the page back after.
  let centred = false;
  s.on(window, 'keydown', (e) => {
    const inside = s.root.contains(e.target), b = e.target.closest?.('[data-cmd]');
    if ((e.key === ' ' || e.key === 'Enter') && b) { e.preventDefault(); press(b.dataset.cmd); return; }
    const cmd = KEYS[e.key]; if (!cmd || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
    if (inside || (field && centred && (e.target === document.body || e.target.id === 'main'))) { e.preventDefault(); press(cmd); }
  });
  s.on(window, 'keyup', (e) => { if (KEYS[e.key] || e.key === ' ' || e.key === 'Enter') press(''); });
  s.on(window, 'blur', () => press(''));
  s.on(s.root, 'click', (e) => { const a = e.target.closest('[data-act]')?.dataset.act; if (a === 'patrol') sim.patrol(); if (a === 'reset') { sim.reset(); tell('Hold a button, or use the arrow keys.'); } });
  const seen = new IntersectionObserver(([e]) => { visible = e.isIntersecting; centred = e.intersectionRatio > 0.9; if (visible) wake(); else press(''); }, { threshold: [0, 0.2, 0.9] });
  seen.observe(field ? s.root : el);
  s.on(document, 'visibilitychange', wake);
  if (reduced) sim.pan = 0;
  return { destroy() { cancelAnimationFrame(raf); visible = false; seen.disconnect(); delete el.sim; s.destroy(); } };
}
