// Driving input: keyboard (WASD or arrows, space, shift) and a thumb stick
// that appears wherever a finger or the mouse button goes down. Returns
// throttle and steer in [-1, 1] plus brake and boost.

export function attachInput(element, { coarsePointer = false } = {}) {
  const keys = new Set();

  let dragId = null;
  let ox = 0, oy = 0;
  let dx = 0, dy = 0;
  const span = coarsePointer ? 64 : 110; // px from rest to full
  const dead = 0.08;

  let honkQueued = false;
  let enterQueued = false;
  let exitQueued = false;
  let resetQueued = false;
  const onKeyDown = (e) => {
    // leave keys alone while a button or a link has them (space and arrows)
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'a', 'd', 'w', 's', ' ', 'shift', 'h', 'e', 'escape', 'r'].includes(k)) {
      if (k === 'h' && !keys.has('h')) honkQueued = true; // one-shot on press
      if (k === 'e' && !keys.has('e')) enterQueued = true;
      if (k === 'escape' && !keys.has('escape')) exitQueued = true;
      if (k === 'r' && !keys.has('r')) resetQueued = true;
      keys.add(k);
      if (k.startsWith('arrow') || (k === ' ' && !e.target.closest?.('button, a'))) e.preventDefault();
    }
  };
  const onKeyUp = (e) => keys.delete(e.key.toLowerCase());

  // Tap-vs-drag: a pointer down/up cycle that barely moved is a "tap" — used
  // in scenario mode to click/touch a hotspot glyph rather than orbit the
  // camera. Queued edge-triggered (same pattern as honk/enter/exit/reset),
  // consumed via pollTap().
  const TAP_PX = 8;
  let tapQueued = null; // { x, y } in NDC (-1..1), or null

  let curClientX = 0, curClientY = 0;
  const onPointerDown = (e) => {
    if (dragId !== null) return;
    dragId = e.pointerId;
    ox = e.clientX; oy = e.clientY; dx = 0; dy = 0;
    curClientX = e.clientX; curClientY = e.clientY;
    element.setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e) => {
    if (e.pointerId !== dragId) return;
    dx = Math.max(-1, Math.min(1, (e.clientX - ox) / span));
    dy = Math.max(-1, Math.min(1, (e.clientY - oy) / span));
    curClientX = e.clientX; curClientY = e.clientY;
  };
  const endDrag = (e) => {
    if (e.pointerId !== dragId) return;
    if (Math.hypot(e.clientX - ox, e.clientY - oy) < TAP_PX) {
      const rect = element.getBoundingClientRect();
      tapQueued = {
        x: ((e.clientX - rect.left) / rect.width) * 2 - 1,
        y: -(((e.clientY - rect.top) / rect.height) * 2 - 1),
      };
    }
    dragId = null; dx = 0; dy = 0;
  };

  const onBlur = () => keys.clear(); // or a key held while switching tabs sticks
  window.addEventListener('blur', onBlur);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  element.addEventListener('pointerdown', onPointerDown);
  element.addEventListener('pointermove', onPointerMove);
  element.addEventListener('pointerup', endDrag);
  element.addEventListener('pointercancel', endDrag);
  element.addEventListener('pointerleave', endDrag);

  const applyDead = (v) => (Math.abs(v) < dead ? 0 : v);

  return {
    // `look`: the plain drag offset, for turning a pocket world's camera.
    getControls(look = false) {
      let throttle = 0, steer = 0;
      if (keys.has('arrowup') || keys.has('w')) throttle += 1;
      if (keys.has('arrowdown') || keys.has('s')) throttle -= 1;
      if (keys.has('arrowleft') || keys.has('a')) steer -= 1;
      if (keys.has('arrowright') || keys.has('d')) steer += 1;
      const brake = keys.has(' ');

      if (dragId !== null) {
        const reach = applyDead(Math.min(1, Math.hypot(dx, dy)));
        if (look) {
          throttle = applyDead(-dy);
          steer = applyDead(dx);
        } else if (dy > 0.45 && dy > Math.abs(dx)) {
          throttle = -reach; // pulled toward you: reverse
          steer = applyDead(dx);
        } else {
          // any other way goes forward, so pulling left simply turns left
          throttle = reach > 0 ? Math.max(0.4, reach) : 0;
          steer = applyDead(dx);
        }
      }
      return {
        throttle: Math.max(-1, Math.min(1, throttle)),
        steer: Math.max(-1, Math.min(1, steer)),
        brake,
        boost: keys.has('shift'),
      };
    },
    // True once per H press (edge-triggered), for the horn/shove.
    pollHonk() { const h = honkQueued; honkQueued = false; return h; },
    // True once per E press — entering a stop's scenario.
    pollEnter() { const v = enterQueued; enterQueued = false; return v; },
    // True once per Escape press — leaving a scenario.
    pollExit() { const v = exitQueued; exitQueued = false; return v; },
    // True once per R press — reset the car.
    pollReset() { const v = resetQueued; resetQueued = false; return v; },
    // Non-null once per completed tap (pointer down+up with ~no movement),
    // in NDC coordinates ready for THREE.Raycaster.setFromCamera().
    pollTap() { const v = tapQueued; tapQueued = null; return v; },
    // Live pointer position in NDC while actively held (null otherwise) —
    // for continuous drag interactions (e.g. dragging a price-alert line)
    // that need the pointer's current position every frame, not just a
    // one-shot tap.
    getPointerNDC() {
      if (dragId === null) return null;
      const rect = element.getBoundingClientRect();
      return {
        x: ((curClientX - rect.left) / rect.width) * 2 - 1,
        y: -(((curClientY - rect.top) / rect.height) * 2 - 1),
      };
    },
    // Where the stick is, for the HUD to draw: { x, y } in page pixels where it
    // was put down, { dx, dy } how far it has moved (-1..1). Null when up.
    getStick() { return dragId === null ? null : { x: ox, y: oy, dx, dy, span }; },
    isDragging() { return dragId !== null; },
    isActive() { return dragId !== null || keys.size > 0; },
    detach() {
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      element.removeEventListener('pointerdown', onPointerDown);
      element.removeEventListener('pointermove', onPointerMove);
      element.removeEventListener('pointerup', endDrag);
      element.removeEventListener('pointercancel', endDrag);
      element.removeEventListener('pointerleave', endDrag);
      keys.clear();
    },
  };
}
