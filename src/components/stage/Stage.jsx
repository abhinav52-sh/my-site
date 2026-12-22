import React, { useEffect, useRef, useState } from 'react';
import { useOS } from '../../context/OSContext';
import { THEMES } from '../../data/themes';
import { appVars } from '../../data/apps';
import { freeRect } from '../../utils/layout';
import { useListen } from '../../utils/tools/listenStore';
import { useReducedMotion } from '../../utils/useReducedMotion';
import { createField } from './field';
import { SOUND, shape, SHAPES } from './shapes';
import { usePointed } from './point';

const today = () => new Date().toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long' });

// Where the dots stand and how big one unit is. The clock is wide, an object
// is about as wide as it is tall; both leave room underneath for the words.
const fit = ({ x, y, w, h }, wide, words) => {
  const room = h - words;
  const r = Math.max(10, wide ? Math.min(w / 2.95, room / 1.35, 420) : Math.min(w / 2.5, room / 2.45, 400));
  const cy = y + room / 2;
  return { x: x + w / 2, y: cy, r, under: cy + r * (wide ? 0.66 : 1.2) };
};

// The living background: a clock at rest, the app you point at otherwise.
// It stands in the largest space the windows leave free.
const Stage = ({ rects, covered, home, top = 0 }) => {
  const { osTheme, viewport, isMobile, launcherOpen, dotsOn } = useOS();
  const canvasRef = useRef(null);
  const [field, setField] = useState(null);
  const [failed, setFailed] = useState(false);
  const reduced = useReducedMotion();
  const pointed = usePointed();
  const listen = useListen();
  const hearing = listen.status === 'on' && listen.wallpaper;

  useEffect(() => {
    let live = true, made = null, idle = 0;
    document.fonts.load("850 40px 'Site Sans'").catch(() => {}).then(() => {
      if (!live) return;
      try { made = createField(canvasRef.current, { reduced }); } catch { setFailed(true); return; }
      setField(made);
      // Work the other shapes out ahead of time, one per idle moment.
      const later = window.requestIdleCallback || ((fn) => setTimeout(fn, 120));
      const queue = [...SHAPES];
      const next = () => { if (live && queue.length) { shape(queue.shift()); idle = later(next); } };
      idle = later(next);
    });
    return () => { live = false; (window.cancelIdleCallback || clearTimeout)(idle); made?.destroy(); setField(null); };
  }, [reduced]);

  const free = freeRect(viewport, rects, home);
  const small = !isMobile && (free.w < 260 || free.h < 210);
  const icon = small || (isMobile && !launcherOpen) ? null : pointed;
  const what = hearing ? 'sound' : small ? 'scatter' : icon ? icon.key : 'clock';
  const shown = small || hearing ? null : fit(free, !icon, isMobile ? 40 : 96);
  const hidden = covered || !dotsOn || (isMobile && launcherOpen);
  const spot = hearing ? { x: viewport.width / 2, y: viewport.height * 0.6, r: Math.max(viewport.width * 0.42, viewport.height * 0.5), a: hidden ? 0 : 0.85 }
    : small ? { x: viewport.width / 2, y: viewport.height / 2, r: Math.max(viewport.width, viewport.height) * 0.42, a: hidden ? 0 : 0.28 }
      : { x: shown.x, y: shown.y - top, r: shown.r, a: hidden ? 0 : 1 };

  useEffect(() => { field?.show(what); }, [field, what]);
  useEffect(() => { field?.place({ x: spot.x, y: spot.y, r: spot.r, a: spot.a }); }, [field, spot.x, spot.y, spot.r, spot.a]);
  useEffect(() => { field?.resize(); }, [field, viewport]);
  useEffect(() => { field?.run(!hidden); }, [field, hidden]);
  const color = hearing ? 'tickets' : icon?.color;
  useEffect(() => {
    if (!field) return;
    const css = getComputedStyle(document.documentElement);
    const read = (name) => css.getPropertyValue(name).trim();
    field.colours({ ink: THEMES[osTheme].text, tint: read(color ? `--d-${color}` : '--d-iot') || THEMES[osTheme].text, mark: read('--d-iot'), dark: THEMES[osTheme].mode === 'dark' });
  }, [field, osTheme, color]);

  // While Listen is on, the microphone raises the dots: low notes left, high right.
  useEffect(() => {
    if (!field || !hearing) return undefined;
    let live = true;
    Promise.all([import('../../utils/tools/listen'), import('../../utils/tools/spectrum')]).then(([mic, spectrum]) => {
      if (!live) return;
      let bytes = null, bins = null;
      field.listen((out) => {
        const analyser = mic.getAnalyser();
        if (!analyser) return;
        bytes ||= new Uint8Array(analyser.frequencyBinCount);
        bins ||= spectrum.rowBins(SOUND.cols, analyser.context.sampleRate, analyser.fftSize);
        analyser.getByteFrequencyData(bytes);
        for (let c = 0; c < SOUND.cols; c++) { // rowBins starts at the high end
          const r = SOUND.cols - 1 - c;
          let v = 0;
          for (let b = bins.lo[r]; b <= bins.hi[r]; b++) v = Math.max(v, bytes[b]);
          out[c] = Math.max(0, v / 255 - 0.22) / 0.78;
        }
      });
    });
    return () => { live = false; field.listen(null); };
  }, [field, hearing]);

  const grab = (e) => { if (e.button === 0 && e.pointerType === 'mouse') field?.grab(e); };
  const plain = failed || !dotsOn;
  return (
    <>
      <canvas ref={canvasRef} className="stage" aria-hidden="true" style={hidden ? { visibility: 'hidden' } : undefined} onPointerDown={grab} />
      {shown && !covered && !(isMobile && launcherOpen) && (
        <div className="stage-words" style={{ left: shown.x, top: (plain ? shown.y : shown.under) - top, width: Math.min(free.w, 460), ...appVars(icon?.color) }} aria-live="off">
          {icon ? (
            <div key={icon.key} className="stage-say"><p className="stage-title">{icon.title}</p>{icon.say && <p>{icon.say}</p>}</div>
          ) : (
            <div key="clock" className="stage-say">
              {plain && <p className="stage-title">{new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>}
              <p className="stage-date">{today()}</p>
            </div>
          )}
        </div>
      )}
    </>
  );
};

export default Stage;
