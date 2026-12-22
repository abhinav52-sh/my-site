import { useSyncExternalStore } from 'react';

// What the visitor points at in the dock or the launcher: { key, title, say,
// color } or null. Kept outside React state, so pointing redraws only the stage.
let current = null;
let timer = 0;
const listeners = new Set();
const set = (next) => { current = next; listeners.forEach((fn) => fn()); };

export const point = (icon) => { clearTimeout(timer); if (current?.key !== icon.key) set(icon); };
// Leaving waits a moment, so moving along a row does not flicker back to the clock.
export const unpoint = (now) => { clearTimeout(timer); timer = setTimeout(() => current && set(null), now === true ? 0 : 280); };

const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
export const usePointed = () => useSyncExternalStore(subscribe, () => current);

// Handlers for an icon.
export const pointing = (icon) => ({
  onPointerEnter: (e) => { if (e.pointerType !== 'touch') point(icon); },
  onPointerLeave: () => unpoint(),
  onFocus: () => point(icon),
  onBlur: () => unpoint(),
});
