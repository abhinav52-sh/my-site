import React, { useEffect, useRef } from 'react';
import { createBoxes } from './boxes';

// The 3D board of a game, as large as the space it is given. `paint(now, dt)`
// returns what boxes.js draws, plus `busy` while something still moves; the
// loop stops when nothing does and starts again whenever the game renders.
const BoxStage = ({ paint, label, children, onFail, ...rest }) => {
  const ref = useRef(null);
  const latest = useRef(paint);
  const wake = useRef(null);
  const fail = useRef(onFail);

  useEffect(() => { latest.current = paint; wake.current?.(); });
  useEffect(() => {
    // A canvas of its own for every mount: a disposed context cannot be reused.
    const canvas = document.createElement('canvas');
    canvas.className = 'gm-canvas';
    ref.current.prepend(canvas);
    const scene = createBoxes(canvas);
    if (!scene) { canvas.remove(); fail.current?.(); return undefined; }
    let frame = 0, last = 0;
    const tick = (now) => {
      frame = 0;
      const next = canvas.getClientRects().length ? latest.current(now, Math.min(0.05, last ? (now - last) / 1000 : 0.016)) : null;
      last = now;
      if (!next) return;
      scene.draw(next);
      if (next.busy) frame = requestAnimationFrame(tick); else last = 0;
    };
    const start = () => { if (!frame) frame = requestAnimationFrame(tick); };
    wake.current = start;
    const sized = new ResizeObserver(start);
    sized.observe(canvas);
    return () => { cancelAnimationFrame(frame); sized.disconnect(); wake.current = null; scene.dispose(); canvas.remove(); };
  }, []);

  return <div ref={ref} className="gm-space" role="img" aria-label={label} {...rest}>{children}</div>;
};

export default BoxStage;
