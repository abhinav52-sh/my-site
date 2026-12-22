// Pure window-manager transitions. Every function takes the window list and
// returns a new one, so OSContext can call them inside functional setState
// updaters (StrictMode may run those twice; nothing here has side effects).
//
// Window fields used here:
//   x, y, width, height   the window's own (floating) geometry
//   minimized, maximized, closing
//   zIndex  stacking and focus recency (higher = focused more recently)
//   seq     open order (higher = opened, restored or made main more
//           recently); in tile mode the highest visible one is the main tile
//
// Tile mode never overwrites x/y/width/height: tile rects are derived in
// computeLayout, so switching back to float shows each window exactly where
// it was before.
import { getWorkArea, isMobileView, maxTiles, tileRects, centredRect, placeWindow, clampDrag, roomy } from './layout';

const top = (list, key) => list.reduce((m, w) => Math.max(m, w[key] || 0), 0);
const patch = (list, id, fields) => list.map(w => (w.id === id ? { ...w, ...fields } : w));
const isVisible = (w) => !w.minimized && !w.closing;
const isTiled = (w) => isVisible(w) && !w.maximized;
const bySeq = (a, b) => b.seq - a.seq;

// Minimise the least recently focused windows until the layout fits:
// one window on mobile, maxTiles in tile mode, no limit when floating.
export const enforceLimits = (list, { viewport, mode }, keepId) => {
  const mobile = isMobileView(viewport);
  if (!mobile && mode !== 'tile') return list;
  const pick = mobile ? isVisible : isTiled;
  const max = mobile ? 1 : maxTiles(getWorkArea(viewport));
  let next = list;
  let shown = next.filter(pick);
  while (shown.length > max) {
    const victim = shown
      .filter(w => w.id !== keepId)
      .reduce((a, b) => (a.zIndex <= b.zIndex ? a : b));
    next = patch(next, victim.id, { minimized: true });
    shown = next.filter(pick);
  }
  return next;
};

export const openWindow = (list, id, appData, params, ctx) => {
  if (list.some(w => w.id === id)) return restoreWindow(list, id, params, ctx);
  const cascade = (list.filter(isVisible).length * 28) % 140;
  const rect = placeWindow((appData.width || 800) * roomy(ctx.viewport), (appData.height || 600) * roomy(ctx.viewport), ctx.viewport, cascade);
  const win = {
    id,
    ...appData,
    ...params,
    x: rect.x, y: rect.y, width: rect.w, height: rect.h,
    minimized: false,
    maximized: !!params.maximized,
    closing: false,
    zIndex: top(list, 'zIndex') + 1,
    seq: top(list, 'seq') + 1,
  };
  return enforceLimits([...list, win], ctx, id);
};

export const restoreWindow = (list, id, params = {}, ctx) => {
  const w = list.find(item => item.id === id);
  if (!w) return list;
  const fields = { ...params, minimized: false, closing: false, zIndex: top(list, 'zIndex') + 1 };
  if (w.minimized) fields.seq = top(list, 'seq') + 1; // comes back as the main tile
  return enforceLimits(patch(list, id, fields), ctx, id);
};

export const focusWindow = (list, id) => {
  const w = list.find(item => item.id === id);
  if (!w || w.zIndex === top(list, 'zIndex')) return list;
  return patch(list, id, { zIndex: top(list, 'zIndex') + 1 });
};

export const minimizeWindow = (list, id) => patch(list, id, { minimized: true });

export const toggleMaximize = (list, id, ctx) => {
  const w = list.find(item => item.id === id);
  if (!w) return list;
  const next = patch(list, id, { maximized: !w.maximized, minimized: false, zIndex: top(list, 'zIndex') + 1 });
  return w.maximized ? enforceLimits(next, ctx, id) : next;
};

// Commit a drag, resize or snap. Leaves maximise.
export const setGeometry = (list, id, rect) =>
  patch(list, id, { x: rect.x, y: rect.y, width: rect.w, height: rect.h, maximized: false });

export const centreWindow = (list, id, viewport) => {
  const w = list.find(item => item.id === id);
  if (!w) return list;
  const rect = centredRect(w.width, w.height, getWorkArea(viewport));
  return patch(list, id, {
    x: rect.x, y: rect.y, width: rect.w, height: rect.h,
    maximized: false, minimized: false, zIndex: top(list, 'zIndex') + 1,
  });
};

export const makeMain = (list, id) =>
  patch(list, id, { seq: top(list, 'seq') + 1, zIndex: top(list, 'zIndex') + 1 });

// The window to focus after `goneId` closes or minimises.
export const nextActive = (list, goneId) => {
  const rest = list.filter(w => w.id !== goneId && isVisible(w));
  if (!rest.length) return null;
  return rest.reduce((a, b) => (a.zIndex >= b.zIndex ? a : b)).id;
};

// Where every window goes for this viewport and mode.
// Returns { layout: id -> { rect, role, z }, area, mobile, tiling, mainId }.
// role: 'float' | 'max' | 'main' | 'tile' | 'mobile' | 'hidden' | 'closing'
export const computeLayout = (list, viewport, mode) => {
  const mobile = isMobileView(viewport);
  const tiling = mode === 'tile' && !mobile;
  const area = getWorkArea(viewport);
  const layout = {};

  let mainId = null;
  if (tiling) {
    const tiled = list.filter(isTiled).sort(bySeq).slice(0, maxTiles(area));
    const rects = tileRects(tiled.length, area);
    tiled.forEach((w, i) => { layout[w.id] = { rect: rects[i], role: i === 0 ? 'main' : 'tile' }; });
    mainId = tiled[0]?.id ?? null;
  }

  for (const w of list) {
    if (layout[w.id]) continue;
    if (w.minimized) layout[w.id] = { rect: null, role: 'hidden' };
    else if (w.closing) layout[w.id] = { rect: tiling || mobile ? null : floatRect(w, area), role: 'closing' };
    else if (mobile) layout[w.id] = { rect: area, role: 'mobile' };
    else if (w.maximized) layout[w.id] = { rect: area, role: 'max' };
    else if (tiling) layout[w.id] = { rect: null, role: 'hidden' }; // over the tile limit mid-transition
    else layout[w.id] = { rect: floatRect(w, area), role: 'float' };
  }
  // Stack by focus rank, not the raw counter, so z stays small (under the bar).
  [...list].sort((a, b) => a.zIndex - b.zIndex).forEach((w, i) => { layout[w.id].z = 10 + i; });
  return { layout, area, mobile, tiling, mainId };
};

// A floating window's stored geometry, kept reachable after the viewport shrinks.
const floatRect = (w, area) => clampDrag({
  x: w.x, y: w.y, w: Math.min(w.width, area.w), h: Math.min(w.height, area.h),
}, area);
