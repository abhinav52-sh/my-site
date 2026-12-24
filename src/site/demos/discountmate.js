// Price comparison: the same basket priced at three shops, and a forecast that
// is worked out here from the past prices. Drag a past price and it follows.
import { icon, money, stage } from './kit.js';

export const SHOPS = ['Shop A', 'Shop B', 'Shop C'];
// name, price now at each shop, the last ten weeks at the cheapest shop
export const ITEMS = [
  ['Sourdough bread', [4.5, 5.2, 4.9], [5.4, 5.3, 5.4, 5.1, 5.0, 5.1, 4.8, 4.7, 4.6, 4.5]],
  ['Milk, 2 litres', [3.6, 3.1, 3.4], [3.0, 3.0, 3.1, 3.3, 3.2, 3.1, 3.2, 3.0, 3.1, 3.1]],
  ['Olive oil', [13.0, 12.5, 11.0], [9.0, 9.2, 9.6, 9.5, 10.0, 10.3, 10.2, 10.7, 10.8, 11.0]],
  ['Apples, 1 kg', [4.2, 3.9, 4.6], [4.8, 4.4, 4.9, 4.3, 4.6, 4.1, 4.4, 4.0, 4.2, 3.9]],
  ['Coffee, 500 g', [17.0, 19.0, 18.0], [15.5, 16.0, 16.5, 16.2, 16.8, 17.2, 17.0, 17.4, 17.2, 17.0]],
  ['Eggs, 12', [6.8, 6.5, 5.9], [6.6, 6.6, 6.4, 6.5, 6.2, 6.3, 6.1, 6.0, 6.0, 5.9]],
].map(([name, now, past]) => ({ name, now, past }));
const W = 420, H = 196, NEXT = 4;

// Least squares through the past weeks, carried forward.
export const forecast = (past, weeks) => {
  const n = past.length, mx = (n - 1) / 2, my = past.reduce((a, b) => a + b) / n;
  const slope = past.reduce((a, y, x) => a + (x - mx) * (y - my), 0) / past.reduce((a, _, x) => a + (x - mx) ** 2, 0);
  return Array.from({ length: weeks }, (_, i) => Math.max(0.1, my + slope * (n + i - mx)));
};

export default function mount(el) {
  const s = stage(el, 'discountmate');
  const items = ITEMS.map((i) => ({ ...i, now: [...i.now], past: [...i.past] }));
  let pick = 0, drag = -1; const basket = new Set([0, 1]);
  s.root.innerHTML = `<div class="dm__side"><b class="dm__h">Products</b><ul class="dm__items"></ul></div>
    <div class="dm__main"><div class="dm__title"><b class="dm__h"></b><button class="dm__add"></button></div><div class="dm__shops"></div>
    <svg class="dm__plot" viewBox="0 0 ${W} ${H + 20}" role="group" aria-label="Past prices and a forecast"></svg><p class="dm__say" aria-live="polite"></p></div>
    <div class="dm__basket"><span><b>Your basket</b> <span class="dm__count"></span></span><div class="dm__totals"></div></div><div class="dm__toast" role="status"></div>`;
  const $ = (q) => s.root.querySelector(q);
  const range = (i) => { const all = [...i.past, ...forecast(i.past, NEXT)]; const lo = Math.min(...all), hi = Math.max(...all), pad = (hi - lo) * 0.25 + 0.2; return [lo - pad, hi + pad]; };
  let scale = range(items[0]);
  const X = (k) => 14 + (k * (W - 28)) / (items[pick].past.length + NEXT - 1), Y = (p) => H - 8 - ((p - scale[0]) / (scale[1] - scale[0])) * (H - 20);

  const plot = () => {
    const it = items[pick], next = forecast(it.past, NEXT), n = it.past.length;
    const line = it.past.map((p, k) => `${X(k)},${Y(p)}`).join(' ');
    $('.dm__plot').innerHTML = `<rect class="dm__soon" x="${X(n - 0.5)}" y="0" width="${W - X(n - 0.5)}" height="${H}" rx="8"/><polyline class="dm__line" points="${line}"/>
      <polyline class="dm__line dm__line--next" points="${X(n - 1)},${Y(it.past[n - 1])} ${next.map((p, k) => `${X(n + k)},${Y(p)}`).join(' ')}"/>
      ${it.past.map((p, k) => `<circle data-k="${k}" class="${drag === k ? 'is-held' : ''}" cx="${X(k)}" cy="${Y(p)}" r="5.5" tabindex="0" role="slider" aria-label="Price ${n - k} weeks ago" aria-valuenow="${p.toFixed(2)}" aria-valuemin="0" aria-valuemax="30" aria-valuetext="${money(p)}"/>`).join('')}
      <text x="14" y="${H + 15}">Last ten weeks</text><text x="${W - 8}" y="${H + 15}" text-anchor="end">Forecast</text>`;
    const end = next[NEXT - 1], diff = end - it.past[n - 1];
    $('.dm__say').textContent = Math.abs(diff) < 0.12 ? 'Likely to stay about the same for four weeks.' : `Likely ${diff < 0 ? 'cheaper' : 'dearer'} in four weeks, around ${money(end)}. ${diff < 0 ? 'Worth waiting.' : 'Buy it now.'}`;
  };
  const paint = () => {
    const it = items[pick], best = Math.min(...it.now);
    $('.dm__items').innerHTML = items.map((i, k) => `<li><button data-pick="${k}" aria-pressed="${k === pick}">${i.name}<b>${money(Math.min(...i.now))}</b>${basket.has(k) ? '<em aria-label="in your basket"></em>' : ''}</button></li>`).join('');
    $('.dm__title .dm__h').textContent = it.name;
    $('.dm__add').textContent = basket.has(pick) ? 'Remove' : 'Add to basket';
    $('.dm__shops').innerHTML = it.now.map((p, k) => `<div class="${p === best ? 'is-best' : ''}"><span>${SHOPS[k]}</span><b>${money(p)}</b><i style="width:${(p / Math.max(...it.now)) * 100}%"></i></div>`).join('');
    const sums = SHOPS.map((_, k) => [...basket].reduce((a, i) => a + items[i].now[k], 0)), low = Math.min(...sums);
    $('.dm__count').textContent = `${basket.size} ${basket.size === 1 ? 'item' : 'items'}`;
    $('.dm__totals').innerHTML = sums.map((t, k) => `<span class="${basket.size && t === low ? 'is-best' : ''}">${SHOPS[k]} <b>${money(t)}</b></span>`).join('');
    plot();
  };
  let gone = 0;
  const toast = (text) => { const t = $('.dm__toast'); t.innerHTML = `${icon('bell')}${text}`; t.classList.add('is-on'); s.clear(gone); gone = s.after(2200, () => t.classList.remove('is-on')); };
  const setPrice = (k, p) => {
    const it = items[pick]; it.past[k] = Math.round(Math.min(scale[1], Math.max(Math.max(0.2, scale[0]), p)) * 100) / 100;
    if (k === it.past.length - 1) { const low = it.now.indexOf(Math.min(...it.now)); it.now[low] = it.past[k]; }
  };
  s.on(s.root, 'click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.pick) { pick = +b.dataset.pick; scale = range(items[pick]); paint(); s.root.querySelector(`[data-pick="${pick}"]`).focus({ preventScroll: true }); } else {
      const had = basket.delete(pick); if (!had) basket.add(pick);
      toast(`${items[pick].name} ${had ? 'removed from' : 'added to'} your basket`); paint();
    }
  });
  const svg = $('.dm__plot');
  s.on(svg, 'pointerdown', (e) => { const c = e.target.closest('circle'); if (!c) return; drag = +c.dataset.k; svg.setPointerCapture(e.pointerId); e.preventDefault(); });
  s.on(svg, 'pointermove', (e) => { if (drag < 0) return; const r = svg.getBoundingClientRect(), y = ((e.clientY - r.top) / r.height) * (H + 20); setPrice(drag, scale[0] + ((H - 8 - y) / (H - 20)) * (scale[1] - scale[0])); plot(); });
  const drop = () => { if (drag >= 0) { drag = -1; paint(); } };
  s.on(svg, 'pointerup', drop); s.on(svg, 'pointercancel', drop);
  s.on(svg, 'keydown', (e) => { const c = e.target.closest('circle'), d = { ArrowUp: 0.1, ArrowRight: 0.1, ArrowDown: -0.1, ArrowLeft: -0.1 }[e.key]; if (!c || !d) return; e.preventDefault(); const k = +c.dataset.k; setPrice(k, items[pick].past[k] + d); paint(); svg.querySelector(`[data-k="${k}"]`).focus({ preventScroll: true }); });
  paint();
  return { destroy: s.destroy };
}
