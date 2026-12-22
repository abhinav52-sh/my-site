// Window geometry. Single source of truth for where windows may go.
// BAR_H, DOCK_H and TITLE_H mirror --bar-h, --dock-h and --title-h in src/design/system.css.

export const BAR_H = 56;        // top bar
export const GAP = 12;          // inset around the work area, gap between tiles
export const MOBILE_MAX = 768;  // viewport below this is "mobile"
export const DOCK_H = 84;       // the dock and the space around it
export const MAIN_SHARE = 0.62; // main tile's share of the width (tile mode)
export const TITLE_H = 46;      // window title bar
export const MIN_W = 320;
export const MIN_H = 220;

export const SHORT_MAX = 480;    // a phone held sideways is "mobile" too

export const isMobileView = ({ width, height }) => width < MOBILE_MAX || height < SHORT_MAX;

// Windows open larger on a very large screen.
export const roomy = ({ width, height }) => Math.min(1.4, Math.max(1, Math.min(width / 1700, height / 960)));

export const readViewport = () => ({ width: window.innerWidth, height: window.innerHeight });

// The rectangle windows may occupy. On a phone a window fills everything under the bar.
export const getWorkArea = (viewport = readViewport()) => {
  const { width, height } = viewport;
  if (isMobileView(viewport)) return { x: 0, y: BAR_H, w: width, h: Math.max(1, height - BAR_H) };
  return { x: GAP, y: BAR_H, w: Math.max(1, width - GAP * 2), h: Math.max(1, height - BAR_H - DOCK_H) };
};

// ── the space the dots stand in ───────────────────────────────────────
// The largest empty rectangle between the windows, judged by how big a clock
// (about two units wide to one high) fits in it. `area` overrides the bounds.
export const freeRect = (viewport, rects, area = getWorkArea(viewport)) => {
  const right = area.x + area.w, bottom = area.y + area.h;
  const near = rects.map((r) => ({ x0: Math.max(area.x, r.x - 20), x1: Math.min(right, r.x + r.w + 20), y0: Math.max(area.y, r.y - 14), y1: Math.min(bottom, r.y + r.h + 14) }))
    .filter((r) => r.x1 > r.x0 && r.y1 > r.y0);
  if (!near.length) return { ...area };
  const xs = [...new Set([area.x, right, ...near.flatMap((r) => [r.x0, r.x1])])].sort((a, b) => a - b);
  const ys = [...new Set([area.y, bottom, ...near.flatMap((r) => [r.y0, r.y1])])].sort((a, b) => a - b);
  let best = { x: area.x, y: area.y, w: 0, h: 0 }, score = 0;
  for (let i = 0; i < xs.length; i++) for (let j = i + 1; j < xs.length; j++) for (let k = 0; k < ys.length; k++) for (let l = k + 1; l < ys.length; l++) {
    const w = xs[j] - xs[i], h = ys[l] - ys[k];
    const s = Math.min(w / 2, h);
    if (s <= score || near.some((r) => r.x0 < xs[j] && r.x1 > xs[i] && r.y0 < ys[l] && r.y1 > ys[k])) continue;
    score = s; best = { x: xs[i], y: ys[k], w, h };
  }
  return best;
};

// A new window opens to the right, so the dots keep the left; in the middle
// when the screen has no room to spare. Later windows step down and left.
export const placeWindow = (w, h, viewport, cascade = 0) => {
  const area = getWorkArea(viewport);
  const rect = centredRect(w, h, area, 0);
  const spare = area.w - rect.w;
  if (spare < 300) return centredRect(w, h, area, cascade);
  return clampToArea({ ...rect, x: area.x + spare - Math.min(64, spare * 0.1) - cascade * 1.5, y: rect.y + cascade * 0.5 }, area);
};

// ── floating ──────────────────────────────────────────────────────────

// Size a new window from its registry size, clamped to the area.
export const fitSize = (w, h, area) => ({
  w: Math.round(Math.min(Math.max(MIN_W, w), area.w)),
  h: Math.round(Math.min(Math.max(MIN_H, h), area.h)),
});

// Centred in the area, shifted by a small cascade so windows never stack exactly.
export const centredRect = (w, h, area, cascade = 0) => {
  const size = fitSize(w, h, area);
  const x = area.x + (area.w - size.w) / 2 + cascade;
  const y = area.y + (area.h - size.h) / 2 + cascade;
  return clampToArea({ x, y, ...size }, area);
};

// Fully inside the area (used for new windows and restores).
export const clampToArea = (rect, area) => {
  const w = Math.min(rect.w, area.w);
  const h = Math.min(rect.h, area.h);
  return {
    w, h,
    x: Math.round(Math.min(Math.max(area.x, rect.x), area.x + area.w - w)),
    y: Math.round(Math.min(Math.max(area.y, rect.y), area.y + area.h - h)),
  };
};

// While dragging, a window may hang off the sides, but its title bar always
// stays reachable inside the area and never slides under the bar.
export const clampDrag = (rect, area) => {
  const keep = Math.min(140, rect.w);
  return {
    ...rect,
    x: Math.round(Math.min(Math.max(area.x - rect.w + keep, rect.x), area.x + area.w - keep)),
    y: Math.round(Math.min(Math.max(area.y, rect.y), area.y + area.h - TITLE_H)),
  };
};

// Edge-snap zone for a pointer position, or null.
export const SNAP_EDGE = 24;
export const snapZone = (px, py, viewport) => {
  const area = getWorkArea(viewport);
  const left = px < area.x + SNAP_EDGE;
  const right = px > area.x + area.w - SNAP_EDGE;
  const topEdge = py < area.y + SNAP_EDGE;
  const bottom = py > area.y + area.h - SNAP_EDGE;
  if (left && topEdge) return 'top-left';
  if (right && topEdge) return 'top-right';
  if (left && bottom) return 'bottom-left';
  if (right && bottom) return 'bottom-right';
  if (left) return 'left';
  if (right) return 'right';
  if (topEdge) return 'top';
  return null;
};

// The rect a snap zone fills. 'top' means maximise.
export const snapRect = (zone, area, gap = GAP) => {
  const halfW = Math.round((area.w - gap) / 2);
  const halfH = Math.round((area.h - gap) / 2);
  const rightX = area.x + area.w - halfW;
  const lowerY = area.y + area.h - halfH;
  switch (zone) {
    case 'left': return { x: area.x, y: area.y, w: halfW, h: area.h };
    case 'right': return { x: rightX, y: area.y, w: halfW, h: area.h };
    case 'top-left': return { x: area.x, y: area.y, w: halfW, h: halfH };
    case 'top-right': return { x: rightX, y: area.y, w: halfW, h: halfH };
    case 'bottom-left': return { x: area.x, y: lowerY, w: halfW, h: halfH };
    case 'bottom-right': return { x: rightX, y: lowerY, w: halfW, h: halfH };
    case 'top': return { ...area };
    default: return null;
  }
};

// ── tiling (optional window mode) ────────────────────────────────────

// How many tiles fit before they get too narrow to read.
export const maxTiles = (area) => {
  if (area.w >= 1280) return 4;
  if (area.w >= 1000) return 3;
  return 2;
};

// Rects for `count` tiles, main first: the main tile takes 62% of the width
// on the left (or everything when alone); the rest stack on the right.
export const tileRects = (count, area, gap = GAP) => {
  if (count <= 0) return [];
  if (count === 1) return [{ ...area }];
  const mainW = Math.round(area.w * MAIN_SHARE - gap / 2);
  const sideX = area.x + mainW + gap;
  const sideW = area.w - mainW - gap;
  const rects = [{ x: area.x, y: area.y, w: mainW, h: area.h }];
  const stack = count - 1;
  const each = (area.h - gap * (stack - 1)) / stack;
  for (let i = 0; i < stack; i++) {
    const y = Math.round(area.y + i * (each + gap));
    const bottom = i === stack - 1 ? area.y + area.h : Math.round(area.y + i * (each + gap) + each);
    rects.push({ x: sideX, y, w: sideW, h: bottom - y });
  }
  return rects;
};
