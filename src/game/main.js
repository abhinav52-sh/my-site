import { isCoarsePointer, prefersReducedMotion, trackGameStart } from './page.js';
import { createGame } from './engine.js';
import { createHud } from './hud.js';

// The page (game/index.html) already shows its cover; this puts the game under
// it and lifts it as soon as there is something to see. mount() returns a
// function that takes everything down again.
const SHOW_COVER_MS = 900; // long enough to read the one line on it

export function mount(root) {
  const canvas = root.querySelector('canvas'), cover = root.querySelector('.cover');
  const debug = new URLSearchParams(window.location.search).has('debug');
  let game, hud, timer = 0;
  try {
    game = createGame(canvas, { reducedMotion: prefersReducedMotion(), coarsePointer: isCoarsePointer });
  } catch (e) {
    cover.querySelector('.cover__say').textContent = 'This browser cannot show 3D graphics, so the game will not run here. The same work is on the site.';
    cover.classList.add('is-stuck');
    console.warn('Signal Courier could not start:', e.message);
    return () => {};
  }
  hud = createHud(root, game);
  if (debug) window.__COURIER_DEBUG__ = game._debug;
  const lift = () => {
    cover.classList.add('is-up');
    cover.inert = true;
    hud.show();
    game.begin();
  };
  const off = game.subscribe(() => {
    if (!game.ready) return;
    off();
    timer = setTimeout(lift, Math.max(0, SHOW_COVER_MS - performance.now()));
  });
  game.start();
  return () => {
    clearTimeout(timer);
    if (debug) delete window.__COURIER_DEBUG__;
    hud.dispose();
    game.dispose();
  };
}

const root = document.getElementById('root');
let unmount = mount(root);
trackGameStart('signal_courier');
// ?debug only: take the game down and put it up again, to check nothing leaks.
if (new URLSearchParams(window.location.search).has('debug')) {
  window.__COURIER_REMOUNT__ = () => {
    unmount();
    // a canvas keeps its old context, so the new game gets a new one
    root.querySelector('canvas').replaceWith(document.createElement('canvas'));
    unmount = mount(root);
  };
}
