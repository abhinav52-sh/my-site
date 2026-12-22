// Everything the main site runs in the browser. Pages are complete without it.
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const track = (name, params) => window.gtag?.('event', name, params);

// ── colour scheme ───────────────────────────────────────────────────────
const root = document.documentElement;
const paintChrome = () => document.querySelector('meta[name="theme-color"]')
  ?.setAttribute('content', getComputedStyle(root).getPropertyValue('--ground').trim());
paintChrome();
document.querySelector('[data-theme-toggle]')?.addEventListener('click', () => {
  root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light';
  try { localStorage.setItem('site-theme', root.dataset.theme); } catch { /* this visit only */ }
  paintChrome();
});
// A page kept by the back button, or rendered ahead of the click, may be older than the choice.
const recheck = () => {
  try { const saved = localStorage.getItem('site-theme'); if (saved) root.dataset.theme = saved === 'light' ? 'light' : 'dark'; } catch { return; }
  paintChrome();
};
addEventListener('pageshow', (e) => { if (e.persisted) recheck(); });
document.addEventListener('prerenderingchange', recheck);
addEventListener('storage', (e) => { if (e.key === 'site-theme') recheck(); });

// ── copy the address, count the links that matter ───────────────────────
let copied = 0;
document.addEventListener('click', async (e) => {
  const copy = e.target.closest('[data-copy]');
  if (copy) {
    copy.dataset.label ||= copy.textContent;
    try { await navigator.clipboard.writeText(copy.dataset.copy); copy.textContent = 'Copied'; }
    catch { copy.textContent = copy.dataset.copy; }
    clearTimeout(copied);
    copied = setTimeout(() => { copy.textContent = copy.dataset.label; }, 2000);
    return;
  }
  const link = e.target.closest('[data-track]');
  if (link?.dataset.track === 'resume') track('resume_download', { method: 'link', event_category: 'conversion', value: 1 });
  else if (link) track('link_click', { link_type: link.dataset.track, destination: link.href });
});

// ── the live training, fetched when it is about to be seen ──────────────
const fed = document.querySelector('[data-fed]');
if (fed) {
  const near = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    near.disconnect();
    import('./fed.js').then(({ default: mount }) => mount(fed, { reduced: reduced.matches })).catch(() => fed.classList.add('is-off'));
  }, { rootMargin: '300px' });
  near.observe(fed);
}

// ── the dots behind the home page ───────────────────────────────────────
const dots = document.querySelector('[data-dots]');
if (dots) import('./field.js').then(({ default: mount }) => mount(dots, { reduced: reduced.matches })).catch(() => root.classList.add('no-dots'));

// ── the working recreations, each fetched when it is about to be seen ────
const DEMOS = {
  tickets: () => import('./demos/tickets.js'), discountmate: () => import('./demos/discountmate.js'), iot: () => import('./demos/iot.js'),
  thesis: () => import('./demos/thesis.js'), helmet: () => import('./demos/helmet.js'), robot: () => import('./demos/robot.js'),
};
const soon = new IntersectionObserver((entries) => entries.forEach(({ target, isIntersecting }) => {
  if (!isIntersecting) return;
  soon.unobserve(target);
  DEMOS[target.dataset.demo]().then(({ default: mount }) => mount(target, { reduced: reduced.matches })).catch(() => target.closest('.scene')?.classList.add('is-off'));
}), { rootMargin: '900px' });
// The first view comes first: these wait for a sign of life, or a quiet moment.
let begun = false;
const begin = () => { if (begun) return; begun = true; document.querySelectorAll('[data-demo]').forEach((el) => soon.observe(el)); };
for (const type of ['scroll', 'pointermove', 'pointerdown', 'keydown']) addEventListener(type, begin, { once: true, passive: true });
if (scrollY > 0 || location.hash) begin(); else setTimeout(begin, 4000);

// ── VR: only a browser with a headset is ever asked to fetch it ──────────
const step = document.querySelector('[data-vr]');
if (step && navigator.xr) {
  let vr;
  const look = () => navigator.xr.isSessionSupported('immersive-vr').then((ok) => {
    step.hidden = !ok;
    if (ok) vr ||= import('./vr.js'); // ready before the press, which cannot wait
  }).catch(() => {});
  look();
  navigator.xr.addEventListener?.('devicechange', look);
  step.addEventListener('click', async () => {
    try { await (await vr).default({ reduced: reduced.matches }); track('vr_enter'); }
    catch { step.textContent = 'VR did not start'; }
  });
}
