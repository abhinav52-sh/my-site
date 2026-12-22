import { getAnalyser } from '../../../utils/tools/listen';
import { rowBins } from '../../../utils/tools/spectrum';

// A scrolling waterfall on a 2D canvas: time runs left to right (newest at
// the right edge), frequency bottom to top on a log axis. Each step shifts
// the canvas left by a few pixels and paints one new strip from the shared
// AnalyserNode. Quiet bins are transparent, so the page shows through and
// every colour scheme works; louder bins fade up to --text, the loudest
// to --accent.

const FPS = 30;

const parseColor = (ctx, value, fallback) => {
  ctx.fillStyle = fallback;
  ctx.fillStyle = value || fallback;
  const v = ctx.fillStyle;
  if (v.startsWith('#')) return [1, 3, 5].map(i => parseInt(v.slice(i, i + 2), 16));
  const m = v.match(/\d+(\.\d+)?/g);
  return m ? m.slice(0, 3).map(Number) : [128, 128, 128];
};

// 256 RGBA entries, one per byte level from getByteFrequencyData.
const buildLut = (ctx, gain) => {
  const css = getComputedStyle(ctx.canvas);
  const text = parseColor(ctx, css.getPropertyValue('--text').trim(), '#eaf2ef');
  const accent = parseColor(ctx, css.getPropertyValue('--accent').trim(), '#ffcd42');
  const lut = new Uint8ClampedArray(256 * 4);
  for (let i = 0; i < 256; i++) {
    const t = i / 255;
    let rgb = text;
    let a = 0;
    if (t >= 0.7) {
      const u = (t - 0.7) / 0.3;
      rgb = text.map((c, k) => c + (accent[k] - c) * u);
      a = 0.8 + 0.2 * u;
    } else if (t > 0.16) {
      a = ((t - 0.16) / 0.54) ** 1.5 * 0.8;
    }
    lut[i * 4] = rgb[0];
    lut[i * 4 + 1] = rgb[1];
    lut[i * 4 + 2] = rgb[2];
    lut[i * 4 + 3] = Math.round(a * gain * 255);
  }
  return lut;
};

// options: pxPerSec (CSS px of scroll per second), scale (canvas pixels per
// CSS px; the wallpaper uses less than 1 to stay cheap), gain (alpha 0..1),
// onStep(analyser) called after each painted strip.
export const createWaterfall = (canvas, { pxPerSec = 40, scale = 1, gain = 1 } = {}) => {
  const ctx = canvas.getContext('2d');
  if (!ctx) return { dispose() {}, setSpeed() {}, setRunning() {} };
  let W = 0, H = 0;
  let bins = null;
  let binKey = '';
  let bytes = null;
  let lut = buildLut(ctx, gain);
  let frame = 0, last = 0, acc = 0;
  let speed = pxPerSec;
  let running = true;

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width * scale));
    const h = Math.max(1, Math.round(rect.height * scale));
    if (w === W && h === H) return;
    W = w; H = h;
    canvas.width = W;
    canvas.height = H;
    binKey = '';
  };

  const paint = (n, analyser) => {
    const key = `${H}|${analyser.context.sampleRate}|${analyser.fftSize}`;
    if (key !== binKey) {
      bins = rowBins(H, analyser.context.sampleRate, analyser.fftSize);
      bytes = new Uint8Array(analyser.frequencyBinCount);
      binKey = key;
    }
    analyser.getByteFrequencyData(bytes);
    ctx.globalCompositeOperation = 'copy';
    ctx.drawImage(canvas, -n, 0);
    ctx.globalCompositeOperation = 'source-over';
    const strip = ctx.createImageData(n, H);
    const d = strip.data;
    const { lo, hi } = bins;
    for (let r = 0; r < H; r++) {
      let v = 0;
      for (let b = lo[r]; b <= hi[r]; b++) if (bytes[b] > v) v = bytes[b];
      const li = v * 4;
      for (let x = 0; x < n; x++) {
        const o = (r * n + x) * 4;
        d[o] = lut[li]; d[o + 1] = lut[li + 1]; d[o + 2] = lut[li + 2]; d[o + 3] = lut[li + 3];
      }
    }
    ctx.putImageData(strip, W - n, 0);
  };

  const loop = (now) => {
    frame = requestAnimationFrame(loop);
    if (document.hidden) { last = now; return; }
    if (now - last < 1000 / FPS - 2) return;
    const dt = last ? Math.min(0.25, (now - last) / 1000) : 1 / FPS;
    last = now;
    const analyser = getAnalyser();
    if (!analyser) return;
    acc += speed * scale * dt;
    const n = Math.floor(acc);
    if (n < 1) return;
    acc -= n;
    paint(Math.min(n, W), analyser);
  };

  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  const mo = new MutationObserver(() => { lut = buildLut(ctx, gain); });
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'data-scheme-mode'] });
  frame = requestAnimationFrame(loop);

  return {
    setSpeed(v) { speed = v; },
    setRunning(on) {
      if (on === running) return;
      running = on;
      cancelAnimationFrame(frame);
      last = 0;
      if (on) frame = requestAnimationFrame(loop);
    },
    dispose() {
      cancelAnimationFrame(frame);
      ro.disconnect();
      mo.disconnect();
    },
  };
};
