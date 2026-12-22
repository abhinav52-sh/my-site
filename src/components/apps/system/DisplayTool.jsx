import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { median } from '../../../utils/tools/netstats';
import { TEST_COLOURS } from '../../../utils/tools/display';
import { Note, Row, Rows, Section, ToolHead } from './common';
import { readToken, useMedia, useMediaPick, useViewportKey, useWidth } from './hooks';

const MEASURE_MS = 2000;
const TRACE_FRAMES = 180;
const TRACE_H = 96;

const drawTrace = (canvas, width, frames) => {
  if (!canvas) return;
  const dpr = window.devicePixelRatio || 1;
  const w = Math.max(1, width);
  if (canvas.width !== Math.round(w * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(TRACE_H * dpr); }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, TRACE_H);
  const line = readToken(canvas, '--line');
  const muted = readToken(canvas, '--muted');
  const accent = readToken(canvas, '--accent');
  const font = readToken(canvas, '--font-body');
  const left = 46;
  const top = 6;
  const bottom = TRACE_H - 6;
  const peak = Math.max(20, Math.ceil(Math.max(0, ...frames) / 10) * 10);
  const y = (ms) => Math.round(bottom - (Math.min(ms, peak) / peak) * (bottom - top)) + 0.5;
  ctx.font = `12px ${font}`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 1;
  for (const v of [0, peak / 2, peak]) {
    ctx.strokeStyle = line;
    ctx.beginPath(); ctx.moveTo(left, y(v)); ctx.lineTo(w, y(v)); ctx.stroke();
    ctx.fillStyle = muted;
    ctx.fillText(`${v} ms`, left - 8, y(v));
  }
  if (frames.length < 2) return;
  const step = (w - left) / (TRACE_FRAMES - 1);
  const x0 = w - (frames.length - 1) * step;
  const ys = (ms) => bottom - (Math.min(ms, peak) / peak) * (bottom - top);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  frames.forEach((ms, i) => {
    const x = x0 + i * step;
    if (i === 0) ctx.moveTo(x, ys(ms)); else ctx.lineTo(x, ys(ms));
  });
  ctx.stroke();
};

// Rendered synchronously (flushSync) from the button's click handler, which
// then calls requestFullscreen on it while the user gesture is still valid.
const ColourTest = ({ ref, onClose, fullscreenFailed }) => {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const el = ref.current;
    const onChange = () => { if (!document.fullscreenElement) onClose(); };
    document.addEventListener('fullscreenchange', onChange);
    return () => {
      document.removeEventListener('fullscreenchange', onChange);
      if (el && document.fullscreenElement === el) document.exitFullscreen?.().catch(() => {});
    };
  }, [ref, onClose]);
  const next = () => setIndex(i => (i + 1) % TEST_COLOURS.length);
  const onKey = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); onClose(); }
    else if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') { e.preventDefault(); next(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); setIndex(i => (i + TEST_COLOURS.length - 1) % TEST_COLOURS.length); }
  };
  const c = TEST_COLOURS[index];
  return createPortal(
    <div ref={ref} className="sys-fullcolour" style={{ background: c.value }} tabIndex={-1}
      role="dialog" aria-modal="true" aria-label={`Colour test: ${c.name}`} onClick={next} onKeyDown={onKey}>
      {index === 0 && (
        <span className="sys-fullcolour-hint">
          {fullscreenFailed ? 'Fullscreen was refused; this fills the window instead. ' : ''}
          Click or Space for the next colour. Esc to exit.
        </span>
      )}
    </div>,
    document.body,
  );
};

const DisplayTool = ({ live }) => {
  useViewportKey();
  const reduced = useMedia('(prefers-reduced-motion: reduce)');
  const gamut = useMediaPick([['(color-gamut: rec2020)', 'Rec. 2020'], ['(color-gamut: p3)', 'Display P3'], ['(color-gamut: srgb)', 'sRGB']], 'Not reported');
  const hdr = useMediaPick([['(dynamic-range: high)', 'Yes (high dynamic range)'], ['(dynamic-range: standard)', 'No (standard range)']], 'Not reported');
  const [chartRef, chartWidth] = useWidth(480);
  const canvasRef = useRef(null);
  const framesRef = useRef([]);
  const [run, setRun] = useState(0);
  const [result, setResult] = useState(null);
  const [testing, setTesting] = useState(false);
  const [fsFailed, setFsFailed] = useState(false);
  const overlayRef = useRef(null);
  const closeTest = useCallback(() => setTesting(false), []);
  const startTest = () => {
    flushSync(() => { setFsFailed(false); setTesting(true); });
    const el = overlayRef.current;
    el?.focus();
    if (el?.requestFullscreen) el.requestFullscreen().catch(() => setFsFailed(true));
    else setFsFailed(true);
  };
  const widthRef = useRef(chartWidth);
  useEffect(() => {
    widthRef.current = chartWidth;
    drawTrace(canvasRef.current, chartWidth, framesRef.current);
  }, [chartWidth]);

  useEffect(() => {
    if (!live) return undefined;
    let raf = 0;
    let last = 0;
    let started = 0;
    const intervals = [];
    let done = false;
    framesRef.current = [];
    const frame = (t) => {
      if (last) {
        const dt = t - last;
        if (!done) {
          intervals.push(dt);
          if (t - started >= MEASURE_MS) {
            done = true;
            const med = median(intervals);
            setResult({ fps: med ? 1000 / med : null, medianMs: med, frames: intervals.length });
          }
        }
        const f = framesRef.current;
        f.push(dt);
        if (f.length > TRACE_FRAMES) f.shift();
        drawTrace(canvasRef.current, widthRef.current, f);
      } else {
        started = t;
      }
      last = t;
      if (done && reduced) return;
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [live, run, reduced]);

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const dpr = window.devicePixelRatio || 1;
  const o = screen.orientation;
  const orientation = o?.type ? `${o.type.replace('-primary', '').replace('-secondary', ' (flipped)')}, ${o.angle}°` : (vw >= vh ? 'Landscape' : 'Portrait');

  return (
    <>
      <ToolHead title="Display">Your screen as this browser reports it, with the refresh rate measured by counting frames in this tab.</ToolHead>
      <Rows>
        <Row label="Refresh rate" big unit={result?.fps ? 'Hz' : null}
          note={result?.fps ? `Median of ${result.frames} frames over two seconds (${result.medianMs.toFixed(2)} ms per frame).` : 'Measuring for two seconds…'}>
          {result?.fps ? Math.round(result.fps) : 'Not yet'}
        </Row>
        <Row label="Viewport" unit="CSS px">{vw} × {vh}</Row>
        <Row label="Screen" unit="CSS px" note={`${screen.availWidth} × ${screen.availHeight} available to windows.`}>{screen.width} × {screen.height}</Row>
        <Row label="Pixel ratio" note={`About ${Math.round(screen.width * dpr)} × ${Math.round(screen.height * dpr)} device pixels.`}>{Number(dpr.toFixed(3))}</Row>
        <Row label="Colour depth" unit="bits per pixel">{screen.colorDepth}</Row>
        <Row label="Colour gamut">{gamut}</Row>
        <Row label="HDR">{hdr}</Row>
        <Row label="Orientation">{orientation}</Row>
      </Rows>

      <Section title="Frame time" aside={<button type="button" className="btn btn--quiet" onClick={() => { setResult(null); setRun(r => r + 1); }}>Measure again</button>}>
        <div className="sys-chart" ref={chartRef}>
          <canvas ref={canvasRef} height={TRACE_H} style={{ height: TRACE_H }} aria-hidden="true" />
        </div>
        <p className="sys-chart-cap">Measured in this tab with requestAnimationFrame. Spikes are frames that arrived late.</p>
        {!live && <Note>Paused while this window or tab is hidden.</Note>}
        {reduced && result && <Note>Reduced motion is on, so the trace stops after the measurement.</Note>}
      </Section>

      <Section title="Dead pixel and colour test">
        <div className="sys-actions">
          <button type="button" className="btn btn--primary" onClick={startTest}>Start colour test</button>
        </div>
        <Note>Fills the screen with black, white, red, green and blue in turn. Look for pixels that stay lit or stay dark.</Note>
      </Section>
      {testing && <ColourTest ref={overlayRef} onClose={closeTest} fullscreenFailed={fsFailed} />}
    </>
  );
};

export default DisplayTool;
