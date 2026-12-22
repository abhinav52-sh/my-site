// Pure maths for the Listen tool: a log-frequency axis over FFT bins, the
// peak of a spectrum with parabolic refinement, and note names.

export const F_MIN = 40;          // Hz, bottom of the log axis
export const F_MAX = 16000;       // Hz, top of the axis (capped at Nyquist)

export const axisTop = (sampleRate) => Math.min(F_MAX, sampleRate / 2);

// Frequency at a fraction of the axis (0 = bottom, 1 = top).
export const freqAt = (frac, fMin, fMax) => fMin * (fMax / fMin) ** frac;

// Fraction of the axis (0 = bottom) where a frequency sits.
export const fracOf = (f, fMin, fMax) => Math.log(f / fMin) / Math.log(fMax / fMin);

// For each of `rows` pixel rows (row 0 at the top), the FFT bin range
// [lo, hi] it covers. Low rows span less than one bin, so they share a bin;
// high rows span many, and the strip takes their maximum.
export const rowBins = (rows, sampleRate, fftSize, fMin = F_MIN, fMax = axisTop(sampleRate)) => {
  const binHz = sampleRate / fftSize;
  const last = fftSize / 2 - 1;
  const lo = new Uint16Array(rows);
  const hi = new Uint16Array(rows);
  for (let r = 0; r < rows; r++) {
    const top = freqAt(1 - r / rows, fMin, fMax);
    const bottom = freqAt(1 - (r + 1) / rows, fMin, fMax);
    const a = Math.min(last, Math.max(1, Math.round(bottom / binHz)));
    const b = Math.min(last, Math.max(a, Math.round(top / binHz)));
    lo[r] = a;
    hi[r] = b;
  }
  return { lo, hi };
};

// Strongest bin between fMin and fMax in a dB spectrum, refined by fitting a
// parabola through it and its neighbours. Returns { hz, db } or null.
export const findPeak = (db, sampleRate, fftSize, fMin = F_MIN, fMax = axisTop(sampleRate)) => {
  const binHz = sampleRate / fftSize;
  const a = Math.max(1, Math.ceil(fMin / binHz));
  const b = Math.min(db.length - 2, Math.floor(fMax / binHz));
  let k = -1;
  let best = -Infinity;
  for (let i = a; i <= b; i++) {
    if (db[i] > best) { best = db[i]; k = i; }
  }
  if (k < 0 || !Number.isFinite(best)) return null;
  const l = db[k - 1], c = db[k], r = db[k + 1];
  const denom = l - 2 * c + r;
  const shift = Number.isFinite(denom) && denom !== 0 ? Math.max(-0.5, Math.min(0.5, 0.5 * (l - r) / denom)) : 0;
  return { hz: (k + shift) * binHz, db: c - 0.25 * (l - r) * shift };
};

// RMS level of a time-domain block in dB relative to full scale.
export const rmsDb = (samples) => {
  let sum = 0;
  for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
  const rms = Math.sqrt(sum / Math.max(1, samples.length));
  return rms > 0 ? 20 * Math.log10(rms) : -Infinity;
};

const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
// Nearest equal-tempered note (A4 = 440 Hz) and the offset in cents.
export const noteOf = (hz) => {
  if (!(hz > 0)) return null;
  const n = 12 * Math.log2(hz / 440) + 69;
  const m = Math.round(n);
  return { name: `${NOTES[((m % 12) + 12) % 12]}${Math.floor(m / 12) - 1}`, cents: Math.round((n - m) * 100) };
};

export const formatHz = (hz) => {
  if (!Number.isFinite(hz)) return 'Unknown';
  if (hz >= 999.5) return `${(hz / 1000).toFixed(hz >= 10000 ? 1 : 2)} kHz`;
  return `${Math.round(hz)} Hz`;
};

// Axis ticks between fMin and fMax: 1, 2 and 5 per decade, labels on the
// decades only when space is short.
export const axisTicks = (fMin, fMax) => {
  const out = [];
  for (let d = 10; d <= 100000; d *= 10) {
    for (const m of [1, 2, 5]) {
      const f = d * m;
      if (f >= fMin && f <= fMax) out.push({ f, major: m === 1 });
    }
  }
  return out;
};

export const tickLabel = (f) => (f >= 1000 ? `${f / 1000}k` : `${f}`);
