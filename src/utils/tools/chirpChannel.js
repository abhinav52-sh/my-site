import { createFFT } from './chirp.js';

// A simulated acoustic path for the chirp modem's in-page loopback, and the
// spectrogram that draws it. Pure maths; the noise is real white Gaussian
// noise at the requested level, and the page says it is simulated.

const gaussian = (random) => {
  let u = 0;
  while (u < 1e-12) u = random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * random());
};

const convolve = (x, h) => {
  const outLen = x.length + h.length - 1;
  let n = 2;
  while (n < outLen) n <<= 1;
  const fft = createFFT(n);
  const xr = new Float64Array(n); const xi = new Float64Array(n);
  const hr = new Float64Array(n); const hi = new Float64Array(n);
  xr.set(x); hr.set(h);
  fft(xr, xi); fft(hr, hi);
  for (let i = 0; i < n; i += 1) {
    const a = xr[i] * hr[i] - xi[i] * hi[i];
    const b = xr[i] * hi[i] + xi[i] * hr[i];
    xr[i] = a; xi[i] = -b;              // conjugate, forward again = inverse
  }
  fft(xr, xi);
  const out = new Float32Array(outLen);
  for (let i = 0; i < outLen; i += 1) out[i] = xr[i] / n;
  return out;
};

// A small room: the direct sound, four early reflections and a tail that
// decays 60 dB in 0.4 s and carries as much energy as the direct sound.
// The same response scripts/chirp-loopback.mjs tests against.
export const roomResponse = (sampleRate, random = Math.random, rt60 = 0.4) => {
  const L = Math.round(rt60 * sampleRate);
  const ir = new Float64Array(L);
  let e = 0;
  for (let n = 1; n < L; n += 1) {
    ir[n] = gaussian(random) * Math.exp((-6.91 * n) / (rt60 * sampleRate));
    e += ir[n] * ir[n];
  }
  const g = 1 / Math.sqrt(e);
  for (let n = 1; n < L; n += 1) ir[n] *= g;
  for (const [t, gain] of [[0.003, 0.6], [0.007, 0.45], [0.013, 0.3], [0.023, 0.2]]) {
    ir[Math.round(t * sampleRate)] += (random() < 0.5 ? -1 : 1) * gain;
  }
  ir[0] = 1;
  return ir;
};

// Frame samples -> what a receiver would get: silence before and after,
// an optional room, and white noise. `snrDb` is in-band: the direct sound's
// power over the noise power inside the chirp bandwidth `bw`.
export const simulateChannel = (frame, {
  sampleRate, bw, snrDb, echo = false, amplitude = 0.5, lead = 0.3, tail = 0.45, random = Math.random,
}) => {
  const sig = echo ? convolve(frame, roomResponse(sampleRate, random)) : frame;
  const before = Math.round(lead * sampleRate);
  const out = new Float32Array(before + frame.length + Math.round(tail * sampleRate));
  const sigma = Math.sqrt(((amplitude * amplitude) / 2) / (10 ** (snrDb / 10) * ((2 * bw) / sampleRate)));
  for (let i = 0; i < out.length; i += 1) out[i] = sigma * gaussian(random);
  const n = Math.min(sig.length, out.length - before);
  for (let i = 0; i < n; i += 1) out[before + i] += sig[i];
  return { samples: out, start: before, sigma };
};

// Short-time spectrum between fMin and fMax, `columns` wide. Returns power
// (linear) as rows × columns, row 0 the lowest frequency. The window is
// short (so a fast sweep stays inside one bin) and zero-padded to fftSize
// for smoother rows.
export const spectrogram = (samples, { sampleRate, fMin, fMax, columns, fftSize = 1024, windowSize = 256 }) => {
  const fft = createFFT(fftSize);
  const lo = Math.max(1, Math.floor((fMin * fftSize) / sampleRate));
  const hi = Math.min(fftSize / 2 - 1, Math.ceil((fMax * fftSize) / sampleRate));
  const rows = hi - lo + 1;
  const cols = Math.max(1, Math.min(columns, Math.floor(samples.length / (windowSize / 2))));
  const data = new Float32Array(rows * cols);
  const win = new Float64Array(fftSize);
  for (let i = 0; i < windowSize; i += 1) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (windowSize - 1));
  const re = new Float64Array(fftSize);
  const im = new Float64Array(fftSize);
  const span = Math.max(0, samples.length - windowSize);
  for (let c = 0; c < cols; c += 1) {
    const at = cols > 1 ? Math.round((c / (cols - 1)) * span) : 0;
    for (let i = 0; i < fftSize; i += 1) { re[i] = (samples[at + i] || 0) * win[i]; im[i] = 0; }
    fft(re, im);
    for (let r = 0; r < rows; r += 1) data[r * cols + c] = re[lo + r] * re[lo + r] + im[lo + r] * im[lo + r];
  }
  return { data, rows, cols, fLo: (lo * sampleRate) / fftSize, fHi: (hi * sampleRate) / fftSize };
};
