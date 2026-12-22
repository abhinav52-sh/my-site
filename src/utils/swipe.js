// Touch input helpers shared by the games.

// True on phones/tablets — used to swap keyboard hints for touch hints
// and to show on-screen controls. Evaluated once; pointer type doesn't
// change mid-session.
export const isCoarsePointer =
  typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;

// Pointer handlers that report a four-direction swipe. Attach to an
// element together with `touchAction: 'none'` so the browser doesn't
// turn the gesture into a scroll.
//
// The gesture start point lives on the DOM node (dataset), NOT in a
// closure: these handlers are recreated on every render, and a
// re-render mid-gesture would silently drop a closure-held start.
export const swipeHandlers = (onSwipe, threshold = 24) => ({
  onPointerDown: (e) => { e.currentTarget.dataset.swipeStart = `${e.clientX},${e.clientY}`; },
  onPointerUp: (e) => {
    const s = e.currentTarget.dataset.swipeStart;
    if (!s) return;
    delete e.currentTarget.dataset.swipeStart;
    const [sx, sy] = s.split(',').map(Number);
    const dx = e.clientX - sx;
    const dy = e.clientY - sy;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < threshold) return;
    onSwipe(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
  },
  onPointerCancel: (e) => { delete e.currentTarget.dataset.swipeStart; },
});
