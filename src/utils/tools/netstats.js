// Statistics for the speed test and latency monitor. Pure functions over
// timestamps in milliseconds (performance.now() values) and byte counts.

export const median = (values) => {
  const v = values.filter(Number.isFinite).slice().sort((a, b) => a - b);
  if (!v.length) return null;
  const mid = v.length >> 1;
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
};

// Mean absolute difference between consecutive samples (RFC 3550 style,
// without the smoothing filter).
export const jitter = (samples) => {
  const v = samples.filter(Number.isFinite);
  if (v.length < 2) return null;
  let sum = 0;
  for (let i = 1; i < v.length; i += 1) sum += Math.abs(v[i] - v[i - 1]);
  return sum / (v.length - 1);
};

export const latencySummary = (samples) => {
  const ok = samples.filter(Number.isFinite);
  return {
    count: samples.length,
    received: ok.length,
    lost: samples.length - ok.length,
    loss: samples.length ? (samples.length - ok.length) / samples.length : 0,
    min: ok.length ? Math.min(...ok) : null,
    max: ok.length ? Math.max(...ok) : null,
    median: median(ok),
    jitter: jitter(ok),
  };
};

export const WINDOW_MS = 250;
export const WARMUP = 0.15;
export const MIN_WINDOWS = 2;

// events: [{ t, bytes }] chunk arrivals across all streams; t is ms since
// the test started (t = 0 is the first request). end is when it stopped.
// Returns per-window rates and the median, or flags the run as too fast
// to resolve and falls back to whole-run bytes over whole-run time.
export const throughput = (events, end, { windowMs = WINDOW_MS, warmup = WARMUP, minWindows = MIN_WINDOWS } = {}) => {
  const total = events.reduce((s, e) => s + e.bytes, 0);
  const duration = Math.max(0, end);
  const from = duration * warmup;
  const windowsCount = Math.floor((duration - from) / windowMs);
  const rates = [];
  if (windowsCount >= minWindows) {
    const bins = new Array(windowsCount).fill(0);
    for (const e of events) {
      const i = Math.floor((e.t - from) / windowMs);
      if (i >= 0 && i < windowsCount) bins[i] += e.bytes;
    }
    for (const b of bins) rates.push((b * 8) / (windowMs / 1000) / 1e6);
  }
  const resolved = rates.length >= minWindows;
  const measuredMs = resolved ? windowsCount * windowMs : duration;
  const fallback = duration >= 1 ? (total * 8) / (duration / 1000) / 1e6 : null;
  return {
    totalBytes: total,
    durationMs: duration,
    measuredMs,
    rates,
    mbps: resolved ? median(rates) : fallback,
    resolved,
  };
};

// Rolling rates for the live trace: one value per completed window.
export const liveRates = (events, now, windowMs = WINDOW_MS) => {
  const n = Math.floor(now / windowMs);
  const bins = new Array(Math.max(0, n)).fill(0);
  for (const e of events) {
    const i = Math.floor(e.t / windowMs);
    if (i < n) bins[i] += e.bytes;
  }
  return bins.map(b => (b * 8) / (windowMs / 1000) / 1e6);
};

export const MAX_DISPLAY_MBPS = 10000;

export const formatMbps = (mbps) => {
  if (mbps === null || !Number.isFinite(mbps)) return null;
  if (mbps > MAX_DISPLAY_MBPS) return `> ${MAX_DISPLAY_MBPS.toLocaleString('en')}`;
  if (mbps >= 100) return mbps.toFixed(0);
  if (mbps >= 10) return mbps.toFixed(1);
  return mbps.toFixed(2);
};
