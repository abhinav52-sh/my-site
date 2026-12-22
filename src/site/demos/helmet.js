// The dashboard at the surface: a card for each helmet, made as soon as its
// first reading arrives, like the real one. The readings here are made up.
import { icon, stage } from './kit.js';

const LIMIT = { methane: 60, carbon: 30, heart: 125 }; // for this demo only
export default function mount(el, { reduced } = {}) {
  const s = stage(el, 'helmet');
  s.root.innerHTML = `<div class="hm__ctl"><label>Gas in the tunnel<input type="range" min="0" max="100" value="12"></label><button data-add>Add a helmet</button></div><div class="hm__cards"></div><p class="hm__log" role="status"></p>`;
  const cards = s.root.querySelector('.hm__cards'), log = s.root.querySelector('.hm__log'), range = s.root.querySelector('input');
  let gas = 12, n = 0; const helmets = [];
  el.gas = 0.12; // read by the dots behind the page
  const add = () => { if (helmets.length >= 3) return; n++; helmets.push({ id: `helmet-${n}`, lag: 0.25 + Math.random() * 0.3, m: gas * 0.8, c: gas * 0.3, h: 74 + Math.random() * 10, past: [] }); s.root.querySelector('[data-add]').disabled = helmets.length >= 3; };
  const row = (name, v, unit, over) => `<div class="${over ? 'is-over' : ''}"><dt>${name}</dt><dd>${Math.round(v)}${unit}</dd></div>`;
  const read = () => {
    let bad = '';
    helmets.forEach((h) => {
      const wob = () => (Math.random() - 0.5) * 3;
      h.m += (gas * 0.95 - h.m) * h.lag + wob(); h.c += (gas * 0.5 - h.c) * h.lag + wob() * 0.5; h.h += (76 + gas * 0.62 - h.h) * h.lag * 0.6 + wob() * 0.7;
      h.m = Math.max(0, h.m); h.c = Math.max(0, h.c); h.past.push(h.m); if (h.past.length > 24) h.past.shift();
      h.bad = h.m > LIMIT.methane || h.c > LIMIT.carbon; if (h.bad) bad = h.id;
    });
    cards.innerHTML = helmets.map((h) => `<article class="${h.bad ? 'is-bad' : ''}"><b>${h.id}</b><span class="hm__state">${h.bad ? 'Gas alert' : 'All clear'}</span><dl>${row('Methane', h.m, '', h.m > LIMIT.methane)}${row('Carbon monoxide', h.c, '', h.c > LIMIT.carbon)}${row('Heart rate', h.h, '', h.h > LIMIT.heart)}</dl>
      <svg viewBox="0 0 100 26" preserveAspectRatio="none" aria-hidden="true"><polyline points="${h.past.map((v, i) => `${(i / 23) * 100},${25 - Math.min(24, v / 4.2)}`).join(' ')}"/></svg></article>`).join('');
    const text = bad ? `${bad} is reading too much gas.` : 'All helmets are clear.'; if (log.dataset.t !== text) { log.dataset.t = text; log.innerHTML = `${icon('heart')}${text}`; }
    el.pulse = performance.now();
  };
  s.on(range, 'input', () => { gas = +range.value; el.gas = gas / 100; if (reduced) read(); });
  s.on(s.root, 'click', (e) => { if (e.target.closest('[data-add]')) { add(); read(); } });
  add(); add(); read(); s.every(900, () => { if (!document.hidden) read(); });
  return { destroy: s.destroy };
}
