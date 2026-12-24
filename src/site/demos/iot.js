// What "a source for every field" means. The products and texts are made up,
// and simple text rules stand in for the language models of the real pipeline.
import { stage } from './kit.js';

const SOURCES = { listing: 'App listing', app: 'Android app', web: 'Public source' };
export const PRODUCTS = {
  'Door lock': {
    listing: 'Unlock your front door from anywhere. Works over Bluetooth and Wi-Fi. Made by Hallway Labs.',
    app: 'uses-permission: BLUETOOTH_CONNECT, ACCESS_FINE_LOCATION. http://api.hallway.example/v1',
    web: 'Support page: security updates until June 2028. Default PIN is 0000, please change it.',
  },
  Camera: {
    listing: 'Watch your pets while you are out. Connects to Wi-Fi. Made by Petwatch.',
    app: 'uses-permission: CAMERA, RECORD_AUDIO. https://cloud.petwatch.example',
    web: 'Support page: security updates until May 2026. Each camera has its own password.',
  },
  'Light bulb': {
    listing: 'Sixteen million colours, no hub needed. Works over Zigbee and Bluetooth. Made by Lumo.',
    app: 'uses-permission: BLUETOOTH_CONNECT. https://home.lumo.example',
    web: 'Support page: no end date for updates is given.',
  },
};
// field name, where to look, what to match, how to read it
export const RULES = [
  ['Maker', 'listing', /Made by ([A-Z]\w+(?: [A-Z]\w+)?)/, (m) => m[1]],
  ['Connects by', 'listing', /(?:over|to) ((?:Bluetooth|Wi-Fi|Zigbee)(?: and (?:Bluetooth|Wi-Fi|Zigbee))?)/, (m) => m[1]],
  ['App may use', 'app', /uses-permission: ([A-Z_, ]+)/, (m) => m[1].split(', ').map((p) => ({ BLUETOOTH_CONNECT: 'Bluetooth', ACCESS_FINE_LOCATION: 'location', CAMERA: 'camera', RECORD_AUDIO: 'microphone' })[p]).join(', ')],
  ['Traffic', 'app', /https?:\/\/[\w./]+/, (m) => (m[0].startsWith('https') ? 'Encrypted' : 'Not encrypted'), (v) => v === 'Not encrypted'],
  ['Updates until', 'web', /until (\w+ \d{4})|no end date for updates is given/, (m) => m[1] || 'Not stated', (v) => v === 'Not stated'],
  ['Password', 'web', /Default PIN is \d+|its own password/, (m) => (m[0].startsWith('Default') ? 'Same on every device' : 'Different on each device'), (v) => v.startsWith('Same')],
];

export default function mount(el, { reduced } = {}) {
  const s = stage(el, 'iot');
  let product = 'Door lock', held = null, step = RULES.length; const off = new Set(); let run = 0;
  s.root.innerHTML = '<div class="io__pick" role="group" aria-label="Choose a product"></div><div class="io__cols"><div class="io__src"></div><dl class="io__rec"></dl></div><p class="io__note">Made-up products and fields. Simple rules stand in for the language models here.</p>';
  const $ = (q) => s.root.querySelector(q);
  const paint = () => {
    const texts = PRODUCTS[product];
    $('.io__pick').innerHTML = Object.keys(PRODUCTS).map((p) => `<button data-p="${p}" aria-pressed="${p === product}">${p}</button>`).join('');
    const out = RULES.map(([name, src, re, read, warn], i) => { const m = !off.has(src) && i < step && texts[src].match(re); return { name, src, hit: m && (m[1] || m[0]), value: m ? read(m) : '', warn: m && warn?.(read(m)) }; });
    $('.io__src').innerHTML = Object.entries(SOURCES).map(([k, n]) => {
      let t = texts[k];
      out.forEach((o, i) => { if (o.src === k && o.hit) t = t.replace(o.hit, `<mark data-f="${i}" class="${held === i ? 'is-on' : ''}">${o.hit}</mark>`); });
      return `<div class="${off.has(k) ? 'is-off' : ''} is-${k}"><button role="switch" aria-checked="${!off.has(k)}" data-src="${k}">${n}</button><p>${t}</p></div>`;
    }).join('');
    $('.io__rec').innerHTML = out.map((o, i) => `<div data-f="${i}" tabindex="0" class="${held === i ? 'is-on' : ''} ${o.value ? '' : 'is-none'} ${o.warn ? 'is-warn' : ''}"><dt>${o.name}</dt><dd>${o.value || 'Unknown'}<small>${o.value ? SOURCES[o.src] : 'no source'}</small></dd></div>`).join('');
  };
  const start = () => { s.clear(run); if (reduced) { step = RULES.length; paint(); return; } step = 0; paint(); run = s.every(170, () => { step++; paint(); if (step >= RULES.length) s.clear(run); }); };
  const hold = (e) => {
    const f = e.target.closest('[data-f]'), next = f ? +f.dataset.f : null; if (next === held) return;
    held = next;
    s.root.querySelectorAll('[data-f]').forEach((n) => n.classList.toggle('is-on', +n.dataset.f === held));
  };
  s.on(s.root, 'pointerover', hold); s.on(s.root, 'focusin', hold); s.on(s.root, 'pointerleave', () => hold({ target: s.root }));
  s.on(s.root, 'click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.p) { product = b.dataset.p; start(); s.root.querySelector(`[data-p="${product}"]`).focus({ preventScroll: true }); }
    else { const k = b.dataset.src; if (!off.delete(k)) off.add(k); step = RULES.length; s.clear(run); paint(); s.root.querySelector(`[data-src="${k}"]`).focus({ preventScroll: true }); }
  });
  start();
  return { destroy: s.destroy };
}
