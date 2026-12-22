import React, { Suspense, memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useOS } from '../context/OSContext';
import { appVars } from '../data/apps';
import { systemSounds } from '../utils/sounds';
import { getWorkArea, clampDrag, snapZone, snapRect, MIN_W, MIN_H } from '../utils/layout';
import { createTilt, rise, sink } from '../utils/windowMotion';
import { prefersReducedMotion } from '../utils/useReducedMotion';
import AppArt from './AppArt';
import Icon from './Icon';
import SnapPreview from './SnapPreview';
import { VIEWS } from './views';

const DRAG_THRESHOLD = 6;
const RESIZE_DIRS = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];
const sameRect = (a, b) => a && b && a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;

// An app that fails to load (offline, or the site was updated meanwhile)
// says so inside its own window.
class AppBoundary extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="app app-pad win-failed" role="alert">
        <p className="h2">This app did not load.</p>
        <button type="button" className="btn" onClick={() => window.location.reload()}>Reload the page</button>
      </div>
    );
  }
}

const ControlButton = ({ label, icon, onClick, danger }) => (
  <button type="button" className={danger ? 'win-btn win-btn--close' : 'win-btn'}
    aria-label={label} title={label} onClick={onClick}>
    <Icon name={icon} size={18} />
  </button>
);

// The app itself. Memoised, so dragging the frame does not redraw it.
const Content = memo(({ win }) => {
  const View = VIEWS[win.id];
  return (
    <AppBoundary>
      <Suspense fallback={<div className="app" aria-busy="true" />}><View win={win} /></Suspense>
    </AppBoundary>
  );
});
Content.displayName = 'Content';

// slot = { rect, role, z } from computeLayout. role is one of
// float | max | main | tile | mobile | hidden | closing.
const Window = ({ win, slot, isActive, tiling }) => {
  const { focusApp, closeApp, minimizeApp, maximizeApp, setWindowGeometry, makeMainApp, soundEnabled, viewport } = useOS();
  const { role } = slot;
  const mobile = role === 'mobile';
  const movable = role === 'float' || (role === 'max' && !tiling);  // drag and snap (never in tile mode)
  const resizable = role === 'float';

  // The last rect this window had, so a closing tile fades where it stood.
  const [lastRect, setLastRect] = useState(slot.rect);
  if (slot.rect && !sameRect(slot.rect, lastRect)) setLastRect(slot.rect);

  // Live geometry while the pointer is dragging or resizing; null otherwise.
  const [live, setLive] = useState(null);
  const [snap, setSnap] = useState(null);
  const gesture = useRef(null);

  const rect = live || slot.rect || lastRect;
  const { title } = win;
  const rootRef = useRef(null);
  const tilt = useRef(null);
  useEffect(() => () => tilt.current?.stop(), []);

  // It comes out of its icon, and goes back into it when it is put away: the
  // window stays on screen (`leaving`) until that is over.
  const hidden = role === 'hidden';
  const [was, setWas] = useState(hidden);
  const [leaving, setLeaving] = useState(false);
  if (was !== hidden) { setWas(hidden); setLeaving(hidden && !prefersReducedMotion()); }
  useLayoutEffect(() => {
    if (hidden) return undefined;
    const run = rise(rootRef.current, win.id);
    return () => run?.cancel();
  }, [hidden, win.id]);
  useLayoutEffect(() => {
    if (!leaving) return undefined;
    const run = sink(rootRef.current, win.id);
    const done = () => setLeaving(false);
    if (run) run.onfinish = done; else done();
    return () => run?.cancel();
  }, [leaving, win.id]);

  // A new window takes the keyboard, unless its app put the cursor somewhere.
  useEffect(() => {
    if (!rootRef.current?.contains(document.activeElement)) rootRef.current?.focus({ preventScroll: true });
  }, []);

  // ── title bar drag ────────────────────────────────────────────────────
  const onHeaderPointerDown = (e) => {
    if (e.button !== 0 || !movable || e.target.closest('.win-controls')) return;
    e.preventDefault(); // no text selection while dragging
    e.currentTarget.setPointerCapture(e.pointerId);
    gesture.current = {
      type: 'drag', started: false,
      startX: e.clientX, startY: e.clientY,
      start: { ...slot.rect },
      fromMax: role === 'max',
      // where on the title bar the pointer grabbed, as a share of the width
      ratio: (e.clientX - slot.rect.x) / slot.rect.w,
    };
  };

  const onHeaderPointerMove = (e) => {
    const g = gesture.current;
    if (!g || g.type !== 'drag') return;
    const dx = e.clientX - g.startX;
    const dy = e.clientY - g.startY;
    if (!g.started) {
      if (Math.hypot(dx, dy) <= DRAG_THRESHOLD) return;
      g.started = true;
      document.documentElement.classList.add('is-dragging');
      if (g.fromMax) {
        // Leave maximise at the window's own size, keeping the grab point under the pointer.
        const w = Math.min(win.width, viewport.width);
        g.start = { x: e.clientX - w * g.ratio, y: g.startY - 14, w, h: win.height };
        g.startX = e.clientX;
        g.startY = e.clientY;
      }
    }
    const next = clampDrag({ ...g.start, x: g.start.x + e.clientX - g.startX, y: g.start.y + e.clientY - g.startY }, getWorkArea(viewport));
    if (!prefersReducedMotion()) (tilt.current ||= createTilt(rootRef.current)).push(e.clientX - (g.lastX ?? g.startX), e.clientY - (g.lastY ?? g.startY));
    g.lastX = e.clientX; g.lastY = e.clientY;
    g.rect = next;
    g.zone = snapZone(e.clientX, e.clientY, viewport);
    setLive(next);
    setSnap(g.zone);
  };

  const endGesture = (e) => {
    const g = gesture.current;
    gesture.current = null;
    tilt.current?.drop();
    document.documentElement.classList.remove('is-dragging');
    if (!g || (g.type === 'drag' && !g.started)) return;
    const cancelled = e.type === 'pointercancel';
    if (g.type === 'drag' && g.zone && !cancelled) {
      if (g.zone === 'top') {
        setWindowGeometry(win.id, g.rect);
        maximizeApp(win.id);
      } else {
        setWindowGeometry(win.id, snapRect(g.zone, getWorkArea(viewport)));
      }
    } else if (g.rect && !cancelled) {
      setWindowGeometry(win.id, g.rect);
    }
    setLive(null);
    setSnap(null);
  };

  // ── resize (floating only) ────────────────────────────────────────────
  const onResizeDown = (dir) => (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    focusApp(win.id);
    document.documentElement.classList.add('is-dragging');
    gesture.current = { type: 'resize', dir, startX: e.clientX, startY: e.clientY, start: { ...slot.rect } };
  };

  const onResizeMove = (e) => {
    const g = gesture.current;
    if (!g || g.type !== 'resize') return;
    const area = getWorkArea(viewport);
    const dx = e.clientX - g.startX;
    const dy = e.clientY - g.startY;
    let { x, y, w, h } = g.start;
    const right = x + w;
    const bottom = y + h;
    if (g.dir.includes('e')) w = Math.min(Math.max(MIN_W, w + dx), area.x + area.w - x);
    if (g.dir.includes('s')) h = Math.min(Math.max(MIN_H, h + dy), area.y + area.h - y);
    if (g.dir.includes('w')) { x = Math.min(Math.max(area.x, x + dx), right - MIN_W); w = right - x; }
    if (g.dir.includes('n')) { y = Math.min(Math.max(area.y, y + dy), bottom - MIN_H); h = bottom - y; }
    g.rect = { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) };
    setLive(g.rect);
  };

  // ── controls ──────────────────────────────────────────────────────────
  const onMinimise = () => {
    if (soundEnabled) systemSounds.click();
    minimizeApp(win.id);
  };
  const onMaximise = () => {
    if (soundEnabled) systemSounds.click();
    maximizeApp(win.id);
  };

  const classes = [
    'win',
    `win--${leaving ? 'leaving' : role}`,
    isActive && 'is-active',
    live && 'is-gesture',
  ].filter(Boolean).join(' ');

  const isMax = role === 'max';

  return (
    <>
      {snap && <SnapPreview rect={snap === 'top' ? getWorkArea(viewport) : snapRect(snap, getWorkArea(viewport))} z={slot.z} />}
      <section
        id={`window-${win.id}`}
        ref={rootRef}
        className={classes}
        style={rect ? { ...appVars(win.color), left: rect.x, top: rect.y, width: rect.w, height: rect.h, zIndex: live ? 4500 : slot.z /* above every window, below the bar */ } : appVars(win.color)}
        tabIndex={-1}
        inert={hidden || role === 'closing'}
        aria-hidden={hidden || undefined}
        aria-label={title}
        data-context="window"
        data-id={win.id}
        data-active={isActive}
        onPointerDownCapture={() => { if (!isActive) focusApp(win.id); }}
        onFocus={() => { if (!isActive) focusApp(win.id); }}
      >
        <header
          className="win-bar"
          onPointerDown={onHeaderPointerDown}
          onPointerMove={onHeaderPointerMove}
          onPointerUp={endGesture}
          onPointerCancel={endGesture}
          onDoubleClick={(e) => { if (!mobile && !e.target.closest('.win-controls')) onMaximise(); }}
        >
          <span className="win-title">
            <AppArt name={win.id} />
            <span className="win-title-text">{title}</span>
          </span>
          <span className="win-controls">
            {tiling && role === 'tile' && <ControlButton label="Make main" icon="main" onClick={() => makeMainApp(win.id)} />}
            {!mobile && <ControlButton label="Minimise" icon="minimise" onClick={onMinimise} />}
            {!mobile && <ControlButton label={isMax ? 'Restore' : 'Maximise'} icon={isMax ? 'restore' : 'maximise'} onClick={onMaximise} />}
            <ControlButton label="Close" icon="close" onClick={() => closeApp(win.id)} danger />
          </span>
        </header>

        <div className="window-content">
          <Content win={win} />
        </div>

        {resizable && RESIZE_DIRS.map(dir => (
          <span key={dir} className={`win-resize win-resize--${dir}`} aria-hidden="true"
            onPointerDown={onResizeDown(dir)} onPointerMove={onResizeMove}
            onPointerUp={endGesture} onPointerCancel={endGesture} />
        ))}
      </section>
    </>
  );
};

export default Window;
