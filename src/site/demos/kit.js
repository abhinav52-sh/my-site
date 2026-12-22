// Small helpers shared by the recreations. Everything they show is made up
// unless a comment says otherwise; nothing leaves the page.
import './demos.css';

export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const money = (n) => `$${n.toFixed(2)}`;

// A root element, listeners and timers that all go away together.
export const stage = (el, name) => {
  const root = document.createElement('div');
  root.className = `demo demo--${name}`;
  el.append(root);
  const off = new AbortController(), timers = new Set();
  return {
    root,
    on: (target, type, fn, opts) => target.addEventListener(type, fn, { ...opts, signal: off.signal }),
    after: (ms, fn) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); return t; },
    every: (ms, fn) => { const t = setInterval(fn, ms); timers.add(t); return t; },
    clear: (t) => { clearTimeout(t); clearInterval(t); timers.delete(t); },
    destroy: () => { off.abort(); timers.forEach((t) => { clearTimeout(t); clearInterval(t); }); root.remove(); },
  };
};
const ICON = {
  home: 'M3 9.5 10 3l7 6.5V17h-5v-4H8v4H3z', ticket: 'M2 6h16v3a1.5 1.5 0 0 0 0 3v3H2v-3a1.5 1.5 0 0 0 0-3zM12 6v9', chat: 'M3 4h14v10H9l-4 3v-3H3z',
  search: 'M8.5 3a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11zM12.5 12.5 17 17', back: 'M12 4l-6 6 6 6', date: 'M3 5h14v12H3zM3 9h14M7 3v4M13 3v4', pin: 'M10 18s6-5.5 6-10a6 6 0 0 0-12 0c0 4.5 6 10 6 10zM10 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  tick: 'M4 10.5 8.5 15 16 6', send: 'M3 10 17 4l-4 13-3-6z', bell: 'M5 14V9a5 5 0 0 1 10 0v5l1.5 1.5h-13zM8.5 17.5h3', heart: 'M2 10h4l2-5 4 10 2-5h4',
};
export const icon = (name) => `<svg class="ico" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICON[name]}"/></svg>`;
