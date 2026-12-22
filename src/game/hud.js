import { isCoarsePointer, trackLinkClick } from './page.js';

// Everything on top of the 3D view: the way back to the site, the map, one
// line of help until you have got going, the card at each stop, and the few
// things a pocket world needs. Plain DOM; it changes only when the game says
// something changed, apart from the car on the map and the thumb stick.

const el = (tag, props = {}, ...children) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') n.className = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'html') n.innerHTML = v;
    else if (v !== false && v != null) n.setAttribute(k, v === true ? '' : v);
  }
  n.append(...children.filter(Boolean));
  return n;
};
const icon = (d) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICONS = {
  back: icon('<path d="M20 12H5M11 5.500 4.500 12l6.500 6.500"/>'),
  on: icon('<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4.200 4.200 0 0 1 0 6M18.200 6.200a8.200 8.200 0 0 1 0 11.600"/>'),
  off: icon('<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5"/>'),
  close: icon('<path d="M6 6l12 12M18 6 6 18"/>'),
};
const CAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 20 21l-8-4-8 4z" fill="#0b2027" stroke="#fff" stroke-width="2.600" stroke-linejoin="round"/></svg>';
const KEYS = '<span class="keys" aria-hidden="true"><kbd>↑</kbd><kbd>←</kbd><kbd>↓</kbd><kbd>→</kbd></span>';

export function createHud(root, game) {
  const { map } = game;
  const stopOf = (id) => map.stops.find((s) => s.id === id);
  // A click must not leave the button holding the keyboard: space is the brake.
  const press = (fn) => (e) => { if (e.detail) e.currentTarget.blur(); fn(e); };
  const visit = (s) => trackLinkClick('game_stop', s.href);

  const back = el('a', { class: 'pill back', href: '/', html: `${ICONS.back}<span>Back to the site</span>` });
  const leave = el('button', { class: 'pill back', type: 'button', html: `${ICONS.back}<span>Back to driving</span>`, onclick: press(() => game.exit()) });
  const sound = el('button', { class: 'pill sound', type: 'button', onclick: press(() => game.setMuted(!game.getSnapshot().muted)) });
  const coins = el('p', { class: 'coins', role: 'status' });

  // --- The map: small in the corner, and large with every stop named.
  const place = (n, x, z) => { n.style.left = `${(x / map.span + 0.5) * 100}%`; n.style.top = `${(z / map.span + 0.5) * 100}%`; };
  const marker = () => el('span', { class: 'map__car', html: CAR });
  const smallCar = marker(), bigCar = marker();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const small = el('button', { class: 'mini', type: 'button', 'aria-label': 'Open the map', onclick: press(() => openMap(true)) },
    el('span', { class: 'mini__disc' }, map.picture(Math.round(168 * dpr)), smallCar), el('span', { class: 'mini__label' }, 'Map'));
  const disc = el('div', { class: 'map__disc' });
  const big = el('dialog', { class: 'map', 'aria-labelledby': 'map-h', onclick: (e) => { if (e.target === big) openMap(false); }, onclose: () => canvasFocus() },
    el('div', { class: 'map__in' },
      el('div', { class: 'map__head' }, el('h2', { id: 'map-h' }, 'Where to?'),
        el('p', {}, 'Pick a place and the car drives there by itself.'),
        el('button', { class: 'map__close', type: 'button', 'aria-label': 'Close the map', html: ICONS.close, onclick: () => openMap(false) })),
      disc));
  disc.append(bigCar); // under the names
  for (const s of map.stops) {
    const b = el('button', { class: 'map__stop', type: 'button', style: `--c:${s.color}`, onclick: () => { openMap(false); game.driveTo(s.id); } }, s.name);
    place(b, s.x, s.z);
    disc.append(b);
  }
  function openMap(open) {
    if (!open) { big.close(); return; }
    if (!disc.querySelector('canvas')) disc.prepend(map.picture(Math.round(560 * dpr)));
    big.showModal();
  }
  function canvasFocus() { document.activeElement?.blur?.(); }

  // --- Words.
  const help = el('div', { class: 'help', role: 'status' });
  const card = el('section', { class: 'stop', 'aria-live': 'polite' });
  const pocketTop = el('div', { class: 'pocket' });
  const fact = el('div', { class: 'fact', role: 'status' });
  const parts = el('div', { class: 'parts', role: 'group', 'aria-label': 'Parts of this project' });
  const foot = el('div', { class: 'foot' }, parts, fact);
  const read = el('a', { class: 'pill read' });
  const stick = el('div', { class: 'stick', 'aria-hidden': 'true' }, el('i'));
  const cover = el('div', { class: 'swap' });

  const hud = el('div', { class: 'hud' }, back, leave, read, sound, coins, small, help, card, pocketTop, foot, isCoarsePointer && stick, cover, big);
  root.append(hud);

  const fillStop = (s) => {
    const info = stopOf(s.id);
    card.style.setProperty('--c', s.color);
    card.replaceChildren(
      el('h2', {}, s.title),
      ...s.lines.map((l) => el('p', {}, l)),
      el('div', { class: 'stop__act' },
        el('button', { class: 'btn btn--main', type: 'button', onclick: press(() => game.enter(s.id)) }, 'Go inside', !isCoarsePointer && el('kbd', {}, 'E')),
        el('a', { class: 'btn', href: info.href, onclick: () => visit(info) }, info.link)),
    );
  };
  const fillFact = (c, color) => {
    fact.style.setProperty('--c', color);
    fact.replaceChildren(...[c.title && el('h2', {}, c.title), ...c.lines.map((l) => el('p', {}, l))].filter(Boolean));
  };
  const TICK = '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="done"><path d="M4 10.500 8.500 15 16 6"/></svg>';
  const fillParts = (list) => {
    if (parts.children.length !== list.length || list.some((p, i) => parts.children[i].dataset.id !== p.id)) {
      parts.replaceChildren(...list.map((p) => el('button', { type: 'button', 'data-id': p.id, onclick: press(() => game.pickPart(p.id)) }, el('span', {}, p.name))));
    }
    list.forEach((p, i) => {
      const b = parts.children[i];
      b.setAttribute('aria-pressed', String(p.on));
      if (p.done && !b.querySelector('svg')) b.insertAdjacentHTML('afterbegin', TICK);
      else if (!p.done) b.querySelector('svg')?.remove();
    });
  };
  const helpFor = (s) => {
    if (s.autopilot) return `Driving you to ${stopOf(s.autopilot).name}. ${isCoarsePointer ? 'Touch the screen' : 'Press an arrow key'} to take over.`;
    if (s.driven) return '';
    return isCoarsePointer ? 'Drag anywhere to drive' : 'keys';
  };

  let was = {}, coinTimer = 0, helpTimer = 0;
  const update = (s) => {
    const pocket = s.mode === 'pocket';
    hud.classList.toggle('in-pocket', pocket);
    if (s.muted !== was.muted) { sound.innerHTML = `${s.muted ? ICONS.off : ICONS.on}<span>${s.muted ? 'Sound off' : 'Sound on'}</span>`; sound.setAttribute('aria-pressed', String(!s.muted)); }
    if (s.coins !== was.coins && s.found) {
      coins.textContent = s.coins.collected === s.coins.total ? `All ${s.coins.total} coins found` : `${s.coins.collected} of ${s.coins.total} coins`;
      coins.classList.add('is-on');
      clearTimeout(coinTimer);
      coinTimer = setTimeout(() => coins.classList.remove('is-on'), 3500);
    }
    const h = helpFor(s);
    if (h !== was.help) {
      clearTimeout(helpTimer);
      if (h) { if (h === 'keys') help.innerHTML = `${KEYS}<span>Drive with the arrow keys</span>`; else help.textContent = h; }
      // the first line stays a moment after you set off
      helpTimer = setTimeout(() => help.classList.toggle('is-on', !!h), h ? 0 : 1200);
    }
    if (s.stop && s.stop.id !== was.stop?.id) {
      fillStop(s.stop);
      const info = stopOf(s.stop.id);
      read.href = info.href; read.textContent = info.link; read.onclick = () => visit(info);
      hud.style.setProperty('--c', s.stop.color);
    }
    card.classList.toggle('is-on', !!s.stop && !pocket);
    card.inert = !s.stop || pocket;
    if (pocket && (s.hint !== was.hint || s.action !== was.action || s.progress !== was.progress || !was.pocket)) {
      pocketTop.replaceChildren(...[
        el('p', { role: 'status' }, s.hint || ''),
        s.progress && el('span', { class: 'pocket__count' }, `${s.progress.found} of ${s.progress.total}`),
        s.action && el('button', { class: 'btn btn--ink', type: 'button', onclick: press((e) => { game.runAction(); if (/^Copy/.test(s.action)) e.currentTarget.textContent = 'Copied'; }) }, s.action),
      ].filter(Boolean));
    }
    if (s.parts !== was.parts) fillParts(s.parts || []);
    if (s.card && s.card !== was.card) fillFact(s.card, s.stop?.color);
    fact.classList.toggle('is-on', pocket && !!s.card);
    if (s.cover !== was.cover) { if (s.cover) cover.style.background = s.cover; cover.classList.toggle('is-on', !!s.cover); }
    was = { ...s, help: h, pocket };
  };
  fact.addEventListener('click', () => game.dismissCard());

  let tick = 0;
  const knob = stick.firstChild;
  const onFrame = () => {
    if (isCoarsePointer) {
      const k = game.getStick();
      stick.classList.toggle('is-held', !!k);
      if (k) stick.style.translate = `${k.x}px ${k.y}px`; else stick.style.translate = '';
      knob.style.translate = k ? `${k.dx * 34}px ${k.dy * 34}px` : '';
    }
    if (tick++ % 3) return;
    const c = map.car(), r = Math.max(1, Math.hypot(c.x, c.z) / (map.span * 0.48)); // held at the rim when far out
    for (const m of big.open ? [smallCar, bigCar] : [smallCar]) { place(m, c.x / r, c.z / r); m.style.rotate = `${c.turn}rad`; }
  };
  const offs = [game.subscribe(update), game.onFrame(onFrame)];
  update(game.getSnapshot());

  return {
    show() { hud.classList.add('is-on'); },
    dispose() { offs.forEach((f) => f()); clearTimeout(coinTimer); clearTimeout(helpTimer); hud.remove(); },
  };
}
