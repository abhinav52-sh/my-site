// Acoustic chirp modem: LoRa's chirp spread spectrum, played as sound.
// Pure maths, no DOM and no Web Audio, so it runs in Node, a worker or the page.
//
// Frame, as in LoRa with an explicit header and CRC on:
//   8 upchirps | 2 sync chirps | 2.25 downchirps | 8 header symbols | payload symbols
// Bit chain (transmit): bytes -> whitening -> nibbles -> Hamming 4/(4+CR)
//   -> diagonal interleaver -> Gray -> cyclic shift of an upchirp.
// The symbol count is the SX127x time-on-air formula (see lora.js) with
// CRC = 1, IH = 0, DE = 0, so airtime() here and loraAirtime() agree.
//
// Where this is not bit-compatible with a LoRa radio (stated, not hidden):
//   the header check is a CRC-8 (poly 0x07) instead of LoRa's 5-bit checksum,
//   the payload CRC is plain CRC-16/CCITT-FALSE, and the interleaver is a
//   diagonal one with our own index order. The carrier is audio, not RF.
//
// Receiver, in order: quadrature mix to baseband, low-pass and decimate to
// about four samples per chip; dechirp free-running windows until several
// agree on one bin (preamble); align, find the sync word, use the downchirps
// to separate timing from frequency offset; then one FFT per symbol with an
// early-late gate holding the timing against clock drift. Echo paths seen
// on the preamble are added into each symbol decision, and the Hamming
// decoder works on per-bit confidences rather than hard bits.
// scripts/chirp-loopback.mjs measures all of it; results are in the spec.

const TWO_PI = 2 * Math.PI;

export const MAX_PAYLOAD = 32;      // bytes per frame
export const PREAMBLE_SYMBOLS = 8;
export const SYNC_WORD = 0x2b;      // private; LoRa uses 0x12 / 0x34
const HEADER_NIBBLES = 5;           // length (8) | CR (3) | CRC on (1) | CRC-8 (8)
const HEADER_SYMBOLS = 8;           // first block is always sent at CR 4/8

// cr is 1..4 for coding rates 4/5..4/8 (the same convention as lora.js).
export const CHIRP_PROFILES = {
  default: { key: 'default', label: '1.4 to 3.4 kHz', fc: 2400, bw: 2000, sf: 7, cr: 4 },
  fast: { key: 'fast', label: '1.5 to 5.5 kHz', fc: 3500, bw: 4000, sf: 7, cr: 4 },
};

export const resolveProfile = (profile) => {
  const p = typeof profile === 'string' ? CHIRP_PROFILES[profile] : (profile || CHIRP_PROFILES.default);
  if (!p) throw new RangeError(`Unknown chirp profile "${profile}"`);
  const out = { key: 'custom', label: '', ...p };
  if (!(out.sf >= 7 && out.sf <= 9) || !Number.isInteger(out.sf)) throw new RangeError('sf must be 7, 8 or 9');
  if (!(out.cr >= 1 && out.cr <= 4) || !Number.isInteger(out.cr)) throw new RangeError('cr must be 1..4');
  if (!(out.bw > 0) || !(out.fc > out.bw / 2)) throw new RangeError('fc must be above bw / 2');
  return out;
};

// ── FFT ────────────────────────────────────────────────────────────────
// In-place radix-2 forward transform over separate real and imaginary arrays.
export const createFFT = (n) => {
  if (n < 2 || (n & (n - 1)) !== 0) throw new RangeError('FFT size must be a power of two');
  const bits = Math.log2(n);
  const rev = new Uint32Array(n);
  for (let i = 0; i < n; i += 1) {
    let r = 0;
    for (let b = 0; b < bits; b += 1) r |= ((i >>> b) & 1) << (bits - 1 - b);
    rev[i] = r;
  }
  const cos = new Float64Array(n / 2);
  const sin = new Float64Array(n / 2);
  for (let i = 0; i < n / 2; i += 1) {
    cos[i] = Math.cos((TWO_PI * i) / n);
    sin[i] = -Math.sin((TWO_PI * i) / n);
  }
  return (re, im) => {
    for (let i = 0; i < n; i += 1) {
      const j = rev[i];
      if (j > i) {
        const tr = re[i]; re[i] = re[j]; re[j] = tr;
        const ti = im[i]; im[i] = im[j]; im[j] = ti;
      }
    }
    for (let size = 2; size <= n; size <<= 1) {
      const half = size >> 1;
      const stride = n / size;
      for (let start = 0; start < n; start += size) {
        for (let k = 0, t = 0; k < half; k += 1, t += stride) {
          const a = start + k;
          const b = a + half;
          const wr = cos[t];
          const wi = sin[t];
          const xr = re[b] * wr - im[b] * wi;
          const xi = re[b] * wi + im[b] * wr;
          re[b] = re[a] - xr; im[b] = im[a] - xi;
          re[a] += xr; im[a] += xi;
        }
      }
    }
  };
};

// ── Bit-level pieces ───────────────────────────────────────────────────

// CRC-16/CCITT-FALSE: poly 0x1021, init 0xFFFF. "123456789" -> 0x29B1.
export const crc16 = (bytes) => {
  let crc = 0xffff;
  for (let i = 0; i < bytes.length; i += 1) {
    crc ^= bytes[i] << 8;
    for (let b = 0; b < 8; b += 1) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc;
};

// CRC-8 (poly 0x07, init 0) over the top `nBits` bits of `value`, MSB first.
const crc8Bits = (value, nBits) => {
  let crc = 0;
  for (let i = nBits - 1; i >= 0; i -= 1) {
    const bit = ((value >>> i) & 1) ^ (crc >>> 7);
    crc = (crc << 1) & 0xff;
    if (bit) crc ^= 0x07;
  }
  return crc;
};

// Whitening sequence: LFSR x^8 + x^6 + x^5 + x^4 + 1, seed 0xFF, one step
// per byte (FF FE FC F8 F0 E1 C2 85 ...). XOR is its own inverse.
export const whiteningSequence = (n) => {
  const out = new Uint8Array(n);
  let s = 0xff;
  for (let i = 0; i < n; i += 1) {
    out[i] = s;
    const fb = ((s >>> 7) ^ (s >>> 5) ^ (s >>> 4) ^ (s >>> 3)) & 1;
    s = ((s << 1) | fb) & 0xff;
  }
  return out;
};

export const whiten = (bytes) => {
  const seq = whiteningSequence(bytes.length);
  const out = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i += 1) out[i] = bytes[i] ^ seq[i];
  return out;
};

export const grayEncode = (v) => v ^ (v >>> 1);
export const grayDecode = (g) => {
  let v = g;
  for (let s = g >>> 1; s; s >>>= 1) v ^= s;
  return v;
};

// Hamming 4/(4+cr). Bits 0..3 are data, parity above. cr 1 is a single
// parity bit, cr 2 detects, cr 3 corrects one bit, cr 4 corrects one and
// detects two.
export const hammingEncode = (nibble, cr) => {
  const d0 = nibble & 1;
  const d1 = (nibble >> 1) & 1;
  const d2 = (nibble >> 2) & 1;
  const d3 = (nibble >> 3) & 1;
  if (cr === 1) return (nibble & 15) | ((d0 ^ d1 ^ d2 ^ d3) << 4);
  let cw = (nibble & 15) | ((d0 ^ d1 ^ d2) << 4) | ((d1 ^ d2 ^ d3) << 5);
  if (cr >= 3) cw |= (d0 ^ d1 ^ d3) << 6;
  if (cr >= 4) cw |= (d0 ^ d2 ^ d3) << 7;
  return cw;
};

const popcount = (x) => {
  let c = 0;
  for (let v = x; v; v &= v - 1) c += 1;
  return c;
};

// Nearest-codeword tables, one per coding rate, built on first use.
const hammingTables = [];
const hammingTable = (cr) => {
  if (!hammingTables[cr]) {
    const size = 1 << (4 + cr);
    const table = new Uint8Array(size);
    const words = [];
    for (let n = 0; n < 16; n += 1) words.push(hammingEncode(n, cr));
    for (let w = 0; w < size; w += 1) {
      let best = 0;
      let bestD = 99;
      for (let n = 0; n < 16; n += 1) {
        const d = popcount(w ^ words[n]);
        if (d < bestD) { bestD = d; best = n; }
      }
      table[w] = best;
    }
    hammingTables[cr] = table;
  }
  return hammingTables[cr];
};

export const hammingDecode = (codeword, cr) => hammingTable(cr)[codeword & ((1 << (4 + cr)) - 1)];

// Soft version of the nearest-codeword search: `llr[j]` is positive when
// bit j of the codeword looks like a 1. Returns the best nibble.
const hammingWords = [];
const softHamming = (llr, cr) => {
  if (!hammingWords[cr]) hammingWords[cr] = Array.from({ length: 16 }, (_, n) => hammingEncode(n, cr));
  const words = hammingWords[cr];
  let best = 0;
  let bestM = -Infinity;
  for (let n = 0; n < 16; n += 1) {
    let m = 0;
    for (let j = 0; j < 4 + cr; j += 1) m += (words[n] >> j) & 1 ? llr[j] : -llr[j];
    if (m > bestM) { bestM = m; best = n; }
  }
  return best;
};

// Diagonal interleaver. `ppm` codewords of `cwLen` bits become `cwLen`
// symbols of `ppm` bits: bit j of codeword i goes to symbol j, bit (i + j) mod ppm.
export const interleave = (codewords, ppm, cwLen) => {
  const symbols = new Array(cwLen).fill(0);
  for (let i = 0; i < ppm; i += 1) {
    for (let j = 0; j < cwLen; j += 1) {
      if ((codewords[i] >> j) & 1) symbols[j] |= 1 << ((i + j) % ppm);
    }
  }
  return symbols;
};

export const deinterleave = (symbols, ppm, cwLen) => {
  const codewords = new Array(ppm).fill(0);
  for (let i = 0; i < ppm; i += 1) {
    for (let j = 0; j < cwLen; j += 1) {
      if ((symbols[j] >> ((i + j) % ppm)) & 1) codewords[i] |= 1 << j;
    }
  }
  return codewords;
};

// ── Frame layout ───────────────────────────────────────────────────────

const payloadBlocks = (nBytes, sf) => Math.max(Math.ceil((8 * nBytes - 4 * sf + 44) / (4 * sf)), 0);

// Data symbols after the 12.25-symbol preamble: 8 header symbols plus
// (CR + 4) per payload block. Identical to payloadSymbols in lora.js.
export const dataSymbolCount = (nBytes, profile) => {
  const p = resolveProfile(profile);
  return HEADER_SYMBOLS + payloadBlocks(nBytes, p.sf) * (p.cr + 4);
};

export const symbolTime = (profile) => {
  const p = resolveProfile(profile);
  return 2 ** p.sf / p.bw;
};

// Time on air in milliseconds.
export const airtime = (nBytes, profile) => {
  const p = resolveProfile(profile);
  return (PREAMBLE_SYMBOLS + 4.25 + dataSymbolCount(nBytes, p)) * symbolTime(p) * 1000;
};

const syncSymbols = (p) => {
  const sw = p.syncWord ?? SYNC_WORD;
  return [((sw >> 4) & 15) * 8, (sw & 15) * 8];
};

const headerNibbles = (length, cr) => {
  const top = ((length & 0xff) << 4) | ((cr & 7) << 1) | 1;   // 12 bits, CRC flag set
  const check = crc8Bits(top, 12);
  return [(length >> 4) & 15, length & 15, ((cr & 7) << 1) | 1, check >> 4, check & 15];
};

// The data symbols (header block, then payload blocks) for a payload.
const dataSymbols = (bytes, p) => {
  if (bytes.length > MAX_PAYLOAD) throw new RangeError(`Payload is ${bytes.length} bytes; the limit is ${MAX_PAYLOAD}`);
  const { sf, cr } = p;
  const blocks = payloadBlocks(bytes.length, sf);
  const totalNibbles = (sf - 2) + blocks * sf;
  const white = whiten(bytes);
  const crc = crc16(bytes);
  const nibbles = headerNibbles(bytes.length, cr);
  for (let i = 0; i < white.length; i += 1) nibbles.push(white[i] & 15, white[i] >> 4);
  nibbles.push((crc >> 12) & 15, (crc >> 8) & 15, (crc >> 4) & 15, crc & 15);
  // Padding continues the whitening sequence, so a short tail never
  // becomes a run of identical symbols.
  const padSeq = whiteningSequence(bytes.length + totalNibbles);
  for (let i = bytes.length; nibbles.length < totalNibbles; i += 1) nibbles.push(padSeq[i] & 15);

  const out = [];
  // Header block: sf - 2 codewords at CR 4/8, symbol values are multiples of 4.
  const first = nibbles.slice(0, sf - 2).map(n => hammingEncode(n, 4));
  for (const v of interleave(first, sf - 2, 8)) out.push(grayDecode(v) * 4);
  for (let b = 0; b < blocks; b += 1) {
    const start = (sf - 2) + b * sf;
    const cws = nibbles.slice(start, start + sf).map(n => hammingEncode(n, cr));
    for (const v of interleave(cws, sf, 4 + cr)) out.push(grayDecode(v));
  }
  return out;
};

// Every chirp of a frame in order, for drawing. `value` is the cyclic shift
// (0 .. 2^sf - 1), `length` is in symbols (the last downchirp is 0.25).
export const symbolTrace = (bytes, profile) => {
  const p = resolveProfile(profile);
  const trace = [];
  for (let i = 0; i < PREAMBLE_SYMBOLS; i += 1) trace.push({ part: 'preamble', value: 0, down: false, length: 1 });
  for (const s of syncSymbols(p)) trace.push({ part: 'sync', value: s, down: false, length: 1 });
  trace.push({ part: 'sfd', value: 0, down: true, length: 1 });
  trace.push({ part: 'sfd', value: 0, down: true, length: 1 });
  trace.push({ part: 'sfd', value: 0, down: true, length: 0.25 });
  dataSymbols(bytes, p).forEach((s, i) => {
    trace.push({ part: i < HEADER_SYMBOLS ? 'header' : 'payload', value: s, down: false, length: 1 });
  });
  return trace;
};

// ── Text ───────────────────────────────────────────────────────────────

// UTF-8, cut at a character boundary so the result is at most `max` bytes.
export const textToBytes = (text, max = MAX_PAYLOAD) => {
  const enc = new TextEncoder();
  const out = [];
  for (const ch of String(text)) {
    const b = enc.encode(ch);
    if (out.length + b.length > max) break;
    for (let i = 0; i < b.length; i += 1) out.push(b[i]);
  }
  return Uint8Array.from(out);
};

export const bytesToText = (bytes) => new TextDecoder('utf-8').decode(Uint8Array.from(bytes));

// ── Transmit ───────────────────────────────────────────────────────────

// Samples of one frame. The chirp phase is integrated in continuous time,
// so any sample rate works and there are no clicks at symbol boundaries.
// A raised-cosine ramp shapes only the start and the end of the frame.
export const encodeFrame = (bytes, { profile, sampleRate = 48000, amplitude = 0.5, rampMs = 10 } = {}) => {
  const p = resolveProfile(profile);
  if (!(sampleRate >= 2 * (p.fc + p.bw / 2))) throw new RangeError('Sample rate is too low for this band');
  const N = 2 ** p.sf;
  const Ts = N / p.bw;
  const ups = new Array(PREAMBLE_SYMBOLS).fill(0).concat(syncSymbols(p));
  const data = dataSymbols(bytes, p);
  const tDown = ups.length * Ts;
  const tData = tDown + 2.25 * Ts;
  const total = tData + data.length * Ts;
  const n = Math.ceil(total * sampleRate);
  const out = new Float32Array(n);
  const ramp = Math.max(1, Math.min(Math.round((rampMs / 1000) * sampleRate), n >> 1));
  const half = 0.5 / sampleRate;
  let phase = 0;
  for (let i = 0; i < n; i += 1) {
    let w = 1;
    if (i < ramp) w = 0.5 - 0.5 * Math.cos((Math.PI * i) / ramp);
    else if (i >= n - ramp) w = 0.5 - 0.5 * Math.cos((Math.PI * (n - 1 - i)) / ramp);
    out[i] = amplitude * w * Math.cos(phase);
    // Frequency at the middle of the step: exact for a linear sweep.
    const t = i / sampleRate + half;
    let f;
    if (t < tDown) {
      const x = t / Ts;
      const k = Math.floor(x);
      const u = ups[k] / N + (x - k);
      f = (u - Math.floor(u)) - 0.5;
    } else if (t < tData) {
      const x = (t - tDown) / Ts;
      f = 0.5 - (x - Math.floor(x));
    } else {
      const x = (t - tData) / Ts;
      const k = Math.min(Math.floor(x), data.length - 1);
      const u = data[k] / N + (x - k);
      f = (u - Math.floor(u)) - 0.5;
    }
    phase += (TWO_PI * (p.fc + f * p.bw)) / sampleRate;
    if (phase > TWO_PI) phase -= TWO_PI;
  }
  return out;
};

// ── Receive ────────────────────────────────────────────────────────────

const DETECT_RATIO = 6;     // dechirp peak over mean noise bin, per search window
const DETECT_VOTES = 4;     // windows that must agree on the bin ...
const DETECT_WINDOW = 6;    // ... out of this many consecutive ones
const SEARCH_PHASES = 2;    // sub-chip window phases tried while searching
const SYNC_SHARE = 0.4;      // sync bin power as a share of that symbol's strongest bin
const SYNC_SCAN_MAX = 11;
const PATH_SPAN = 32;       // chips either side searched for echo paths
const PATH_SHARE = 0.2;     // an echo counts from this share of the main path's power
const PATH_MAX = 4;
const REALIGN_SPAN = 3;     // bins; small, so a real echo (or the sync word at 16) is never chased   // symbols to wait for the sync word after a trigger
const TRACK_GAIN = 0.25;    // first-order timing loop
const TRACK_RATE_GAIN = 0.003;
const PAD = 4;              // zero-padding factor for fractional peaks

const S_SEARCH = 0;
const S_SYNC = 1;
const S_SFD = 2;
const S_HEADER = 3;
const S_PAYLOAD = 4;

// Streaming receiver. push() takes mono Float32Array chunks of any size.
//   onFrame({ bytes, text, crcOk, snrEstimate, startSample, length, cr, symbols })
//   onState(state, info): 'searching' | 'preamble' | 'header' | 'payload' | 'done'
//   onSymbol({ part, index, value, power }): optional, one call per data symbol;
//     `power` is the dechirped spectrum (2^sf bins), reused between calls.
export const createReceiver = ({ profile, sampleRate, onFrame, onState, onSymbol, debug } = {}) => {
  const p = resolveProfile(profile);
  if (!(sampleRate >= 2 * (p.fc + p.bw / 2))) throw new RangeError('Sample rate is too low for this band');
  const N = 2 ** p.sf;
  const NP = N * PAD;
  const [SYNC1, SYNC2] = syncSymbols(p);
  // Test hooks: flip a sign or switch tracking off to prove the loopback sees it.
  const coarseSign = debug?.coarseSign ?? 1;
  const fineSign = debug?.fineSign ?? 1;
  const trackSign = debug?.trackSign ?? 1;
  const trackOn = debug?.track ?? true;
  const scanOffset = debug?.scanOffset ?? 0;   // chips of error injected before the SFD

  // Front end: mix to baseband, low-pass, decimate to about four samples per chip.
  const D = Math.max(1, Math.floor(sampleRate / (4 * p.bw)));
  const fs1 = sampleRate / D;
  const step = fs1 / p.bw;           // baseband samples per chip
  const symLen = N * step;           // baseband samples per symbol
  const ntaps = (2 * Math.round((4 * sampleRate) / p.bw)) | 1;
  const taps = new Float64Array(ntaps);
  {
    const fcut = (0.6 * p.bw) / sampleRate;   // cycles per sample, -6 dB point
    const mid = (ntaps - 1) / 2;
    let sum = 0;
    for (let i = 0; i < ntaps; i += 1) {
      const x = i - mid;
      const sinc = x === 0 ? 2 * fcut : Math.sin(TWO_PI * fcut * x) / (Math.PI * x);
      taps[i] = sinc * (0.54 - 0.46 * Math.cos((TWO_PI * i) / (ntaps - 1)));
      sum += taps[i];
    }
    for (let i = 0; i < ntaps; i += 1) taps[i] /= sum;
  }
  const groupDelay = (ntaps - 1) / 2;
  const histI = new Float64Array(2 * ntaps);
  const histQ = new Float64Array(2 * ntaps);
  let histPos = 0;
  let decim = 0;
  const mixCos = Math.cos((TWO_PI * p.fc) / sampleRate);
  const mixSin = Math.sin((TWO_PI * p.fc) / sampleRate);
  let oscC = 1;
  let oscS = 0;
  let oscCount = 0;

  // Baseband buffer: zr[0] is absolute baseband sample `base`.
  const KEEP = Math.ceil(32 * symLen);
  const CAP = Math.ceil(64 * symLen);
  const zr = new Float32Array(CAP);
  const zi = new Float32Array(CAP);
  let base = 0;
  let len = 0;
  let inputCount = 0;

  // Dechirp references at chip rate: base upchirp phase 2π(n²/2N − n/2).
  const upC = new Float64Array(N);
  const upS = new Float64Array(N);
  for (let n = 0; n < N; n += 1) {
    const ph = TWO_PI * ((n * n) / (2 * N) - n / 2);
    upC[n] = Math.cos(ph);
    upS[n] = Math.sin(ph);
  }
  const rotC = new Float64Array(N);
  const rotS = new Float64Array(N);
  for (let n = 0; n < N; n += 1) {
    rotC[n] = Math.cos((TWO_PI * n) / N);
    rotS[n] = Math.sin((TWO_PI * n) / N);
  }
  const dataC = new Float64Array(N);   // conj(upchirp) with the frame's frequency offset removed
  const dataS = new Float64Array(N);
  const fftN = createFFT(N);
  const fftP = createFFT(NP);
  const re = new Float64Array(NP);
  const im = new Float64Array(NP);
  const pw = new Float64Array(NP);     // padded power spectrum of the last dechirp
  const acc = new Float64Array(NP);
  const binPower = new Float32Array(N);

  let state = S_SEARCH;
  let w = 1;                 // next search window start
  const recent = new Float64Array(DETECT_WINDOW - 1).fill(NaN);
  const recent2 = new Float64Array(DETECT_WINDOW - 1).fill(NaN);
  let recentAt = 0;
  let triggerW = 0;
  let ts = 0;                // next symbol start while scanning for sync
  let scanIdx = 0;
  let scan = [];             // { bin, res, pk } of scanned upchirps
  let tSfd = 0;
  let td = 0;                // next data symbol start
  let rate = 0;              // tracked chips of drift per symbol
  let cfo = 0;
  let symbols = [];
  // Per-bit confidence of every data symbol, sf slots per symbol.
  const maxSymbols = HEADER_SYMBOLS + payloadBlocks(MAX_PAYLOAD, p.sf) * 8;
  const soft = new Float32Array(maxSymbols * p.sf);
  const amp = new Float64Array(N);
  const cwLlr = new Float64Array(8);
  const grayOf = new Uint16Array(N);
  for (let b = 0; b < N; b += 1) grayOf[b] = grayEncode(b);
  // Echo paths measured on the preamble: bin offsets and weights (see stepSfd).
  const scanSpec = new Float32Array((SYNC_SCAN_MAX + 2) * N);
  const delayProfile = new Float64Array(N);
  const preSpec = new Float64Array(N);
  let preCount = 0;
  const comb = new Float64Array(N);
  let paths = [];
  let nPayloadSymbols = 0;
  let header = null;
  let frameStart = 0;
  let pkSum = 0;
  let noiseSum = 0;
  let symCount = 0;

  const emitState = (name, info) => { if (onState) onState(name, info || {}); };

  const canRead = (t) => Math.floor(t) - 1 >= base && Math.floor(t + (N - 1) * step) + 2 < base + len;
  // Data symbols also read half a chip either side for the timing gate.
  const canReadData = (t) => Math.floor(t - step) - 1 >= base && Math.floor(t + N * step) + 2 < base + len;

  // Sample N chips from position t (cubic interpolation), multiply by the
  // reference (refS sign picks conj or not) and leave the result in re/im.
  const dechirp = (t, refC, refS, sign) => {
    for (let n = 0; n < N; n += 1) {
      const pos = t + n * step;
      const i0 = Math.floor(pos);
      const f = pos - i0;
      const k = i0 - base;
      const f2 = f * f;
      const f3 = f2 * f;
      const c0 = -0.5 * f3 + f2 - 0.5 * f;
      const c1 = 1.5 * f3 - 2.5 * f2 + 1;
      const c2 = -1.5 * f3 + 2 * f2 + 0.5 * f;
      const c3 = 0.5 * f3 - 0.5 * f2;
      const xr = c0 * zr[k - 1] + c1 * zr[k] + c2 * zr[k + 1] + c3 * zr[k + 2];
      const xi = c0 * zi[k - 1] + c1 * zi[k] + c2 * zi[k + 1] + c3 * zi[k + 2];
      const rc = refC[n];
      const rs = sign * refS[n];
      re[n] = xr * rc - xi * rs;
      im[n] = xr * rs + xi * rc;
    }
  };

  // Padded power spectrum into pw. kind: 0 conj(up), 1 up (for downchirps), 2 data reference.
  const spectrum = (t, kind) => {
    if (kind === 2) dechirp(t, dataC, dataS, 1);
    else dechirp(t, upC, upS, kind === 0 ? -1 : 1);
    for (let n = N; n < NP; n += 1) { re[n] = 0; im[n] = 0; }
    fftP(re, im);
    for (let n = 0; n < NP; n += 1) pw[n] = re[n] * re[n] + im[n] * im[n];
  };

  // Fractional peak (in bins, relative to `centre` in padded bins) inside ±range padded bins.
  const localPeak = (arr, centre, range) => {
    let best = -1;
    let bi = 0;
    for (let d = -range; d <= range; d += 1) {
      const v = arr[(centre + d + NP) % NP];
      if (v > best) { best = v; bi = d; }
    }
    const a = arr[(centre + bi - 1 + NP) % NP];
    const c = arr[(centre + bi + 1 + NP) % NP];
    const den = a - 2 * best + c;
    const frac = den < 0 ? (0.5 * (a - c)) / den : 0;
    return (bi + Math.max(-0.5, Math.min(0.5, frac))) / PAD;
  };

  // Early-late gate: correlate half a chip early and half a chip late at one
  // bin. Returns the timing error in chips, positive when the window is late.
  // (The fractional FFT peak cannot be used on data symbols: where the chirp
  // wraps inside the symbol the peak moves the other way.)
  const binPowerAt = (t, bin) => {
    dechirp(t, dataC, dataS, 1);
    let sr = 0;
    let si = 0;
    for (let n = 0; n < N; n += 1) {
      const k = (bin * n) & (N - 1);
      sr += re[n] * rotC[k] + im[n] * rotS[k];
      si += im[n] * rotC[k] - re[n] * rotS[k];
    }
    return sr * sr + si * si;
  };
  const earlyLate = (t, bin) => {
    const early = binPowerAt(t - 0.5 * step, bin);
    const late = binPowerAt(t + 0.5 * step, bin);
    const d = (late - early) / (late + early + 1e-30);
    return Math.max(-0.5, Math.min(0.5, -d / 4));
  };

  // The preamble chirps are also a channel sounding: an echo d chips late
  // shows up d bins below the main peak. Keep the few strongest paths and
  // add their bins to each symbol's decision (non-coherent combining), so
  // a reflection that rivals the direct sound helps instead of competing.
  const buildPaths = (nPre) => {
    paths = [];
    if (nPre < 2) return;
    let floor = 0;
    for (let b = PATH_SPAN + 1; b < N - PATH_SPAN; b += 1) floor += delayProfile[b];
    floor /= N - 2 * PATH_SPAN - 1;
    const main = Math.max(delayProfile[0], delayProfile[1], delayProfile[N - 1]) - floor;
    if (main < 5 * floor) return;
    for (let d = 2; d <= PATH_SPAN; d += 1) {
      for (const off of [N - d, d]) {
        const share = (delayProfile[off] - floor) / main;
        if (share > PATH_SHARE && delayProfile[off] > 4 * floor) paths.push({ off, weight: Math.min(2, share) });
      }
    }
    paths.sort((a, b) => b.weight - a.weight);
    paths.length = Math.min(paths.length, PATH_MAX);
  };

  // comb = integer bins of pw with the echo paths added in. Returns the plain total.
  const combine = () => {
    let total = 0;
    for (let b = 0; b < N; b += 1) { comb[b] = pw[b * PAD]; total += comb[b]; }
    for (const tap of paths) {
      for (let b = 0; b < N; b += 1) comb[b] += tap.weight * pw[((b + tap.off) & (N - 1)) * PAD];
    }
    return total;
  };

  const near = (a, b, tol) => {
    const d = ((a - b) % N + N) % N;
    return d <= tol || d >= N - tol;
  };

  const backToSearch = (reason, resumeAt) => {
    state = S_SEARCH;
    recent.fill(NaN); recent2.fill(NaN);
    w = Math.max(resumeAt, base + 1);
    emitState('searching', reason ? { reason } : {});
  };

  const stepSearch = () => {
    if (w < base + 1) { w = base + 1; recent.fill(NaN); recent2.fill(NaN); }
    if (!canRead(w + step)) return false;
    let bestRatio = 0;
    let bestOff = 0;
    let secondOff = NaN;
    for (let ph = 0; ph < SEARCH_PHASES; ph += 1) {
      const off = ph / SEARCH_PHASES;
      dechirp(w + off * step, upC, upS, -1);
      fftN(re, im);
      let total = 0;
      let pk = -1;
      let bin = 0;
      for (let b = 0; b < N; b += 1) {
        const v = re[b] * re[b] + im[b] * im[b];
        acc[b] = v;
        total += v;
        if (v > pk) { pk = v; bin = b; }
      }
      const ratio = pk / ((total - pk) / (N - 1) + 1e-30);
      if (ratio > bestRatio) {
        bestRatio = ratio;
        bestOff = bin - off;
        // Runner-up bin, kept when it is a real second path.
        let pk2 = -1;
        let bin2 = 0;
        for (let b = 0; b < N; b += 1) {
          const d = (b - bin + N) % N;
          if (d > 1 && d < N - 1 && acc[b] > pk2) { pk2 = acc[b]; bin2 = b; }
        }
        secondOff = pk2 >= SYNC_SHARE * pk ? bin2 - off : NaN;
      }
    }
    // Vote: this window and enough of the last few must agree on the bin.
    // Not a strict run, and each window also offers its runner-up: with an
    // echo as loud as the direct sound, windows alternate between the two.
    const hit = bestRatio > DETECT_RATIO;
    let votes = hit ? 1 : 0;
    if (hit) {
      for (let i = 0; i < recent.length; i += 1) {
        const d = ((bestOff - recent[i]) % N + N) % N;
        const d2 = ((bestOff - recent2[i]) % N + N) % N;
        if (d <= 1.01 || d >= N - 1.01 || d2 <= 1.01 || d2 >= N - 1.01) votes += 1;
      }
    }
    recent[recentAt] = hit ? bestOff : NaN;
    recent2[recentAt] = hit ? secondOff : NaN;
    recentAt = (recentAt + 1) % recent.length;
    const here = w;
    w += symLen;
    if (votes >= DETECT_VOTES) {
      // A window that starts `off` chips late sees the preamble tone in bin
      // +off, so the chirp boundary is at window − off·step.
      let off = bestOff;
      if (off > N / 2) off -= N;
      recent.fill(NaN); recent2.fill(NaN);
      let tA = here - coarseSign * off * step;
      // Refine on two aligned preamble symbols already in the buffer.
      acc.fill(0);
      let used = 0;
      for (let j = 1; j <= 2; j += 1) {
        const t = tA - j * symLen;
        if (canRead(t)) {
          spectrum(t, 0);
          for (let n = 0; n < NP; n += 1) acc[n] += pw[n];
          used += 1;
        }
      }
      // Only trust them if they hold a clear peak: right at the start of a
      // frame they can still be noise.
      let mean = 0;
      let top = 0;
      for (let n = 0; n < NP; n += 1) mean += acc[n];
      mean /= NP;
      for (let d = -PATH_SPAN * PAD; d <= PATH_SPAN * PAD; d += 1) top = Math.max(top, acc[(d + NP) % NP]);
      if (top < 8 * mean) used = 0;
      preCount = used;
      if (used) {
        // Strongest path within the echo span, so the lock is on the loudest arrival.
        const shift = localPeak(acc, 0, PATH_SPAN * PAD);
        tA -= coarseSign * shift * step;
        // Keep these spectra for the echo profile, re-centred on the new alignment.
        const whole = Math.round(shift);
        for (let b = 0; b < N; b += 1) preSpec[b] = acc[((b + whole + N) % N) * PAD];
        delayProfile.set(preSpec);
      }
      buildPaths(used);
      triggerW = here;
      ts = tA + scanOffset * step;
      scanIdx = 0;
      scan = [];
      state = S_SYNC;
      emitState('preamble', {});
    }
    return true;
  };

  const signedBins = (x) => (x > N / 2 ? x - N : x);

  const stepSync = () => {
    if (!canRead(ts)) return false;
    spectrum(ts, 0);
    const total = combine();
    let bin = 0;
    for (let b = 1; b < N; b += 1) if (comb[b] > comb[bin]) bin = b;
    const top = comb[bin];
    const pk = pw[bin * PAD];
    const res = localPeak(pw, bin * PAD, 2);
    // A clear preamble peak a few bins off zero means the first alignment
    // was made on too little signal: move onto it and start the scan again.
    const sb = signedBins(bin);
    if (Math.abs(sb) >= 2 && Math.abs(sb) <= REALIGN_SPAN && pk > 8 * (total - pk) / (N - 1) && scanIdx < SYNC_SCAN_MAX) {
      ts -= coarseSign * (sb + res) * step;
      scan = [];
      preCount = 0;
      paths = [];
      scanIdx += 1;
      return true;
    }
    // A sync chirp counts when its bin holds a fair share of the strongest
    // one, so a loud echo in another bin does not hide it.
    const around = (b) => Math.max(comb[(b - 1 + N) % N], comb[b], comb[(b + 1) % N]);
    for (let b = 0; b < N; b += 1) scanSpec[scan.length * N + b] = pw[b * PAD];
    scan.push({ bin, res, pk, is1: around(SYNC1) >= SYNC_SHARE * top, is2: around(SYNC2) >= SYNC_SHARE * top });
    const n = scan.length;
    if (n >= 2 && scan[n - 2].is1 && scan[n - 1].is2) {
      tSfd = ts + symLen;
      state = S_SFD;
      return true;
    }
    ts += symLen;
    scanIdx += 1;
    if (scanIdx > SYNC_SCAN_MAX) backToSearch('sync', triggerW + symLen);
    return true;
  };


  const stepSfd = () => {
    if (!canRead(tSfd + symLen)) return false;
    acc.fill(0);
    for (let j = 0; j < 2; j += 1) {
      spectrum(tSfd + j * symLen, 1);
      for (let n = 0; n < NP; n += 1) acc[n] += pw[n];
    }
    // The downchirp peak must sit within 2 bins of where the preamble put
    // it and hold a fair share of the strongest bin (an echo may be louder).
    // On a downchirp the echo paths fall on the other side of the peak.
    for (let n = 0; n < NP; n += 1) {
      let v = acc[n];
      for (const tap of paths) v += tap.weight * acc[(n - tap.off * PAD + NP) % NP];
      pw[n] = v;
    }
    let pk = -1;
    for (let n = 0; n < NP; n += 1) if (pw[n] > pk) pk = pw[n];
    let nearPk = -1;
    for (let d = -2 * PAD; d <= 2 * PAD; d += 1) nearPk = Math.max(nearPk, pw[(d + NP) % NP]);
    if (nearPk < SYNC_SHARE * pk) { backToSearch('sfd', triggerW + symLen); return true; }
    const kDown = localPeak(acc, 0, 2 * PAD);
    // Mean upchirp offset over the preamble symbols before the sync word.
    const n = scan.length;
    let sw = 0;
    let sx = 0;
    for (let j = Math.max(0, n - 6); j < n; j += 1) {
      // Only the unshifted preamble chirps: their fractional peak is the
      // timing offset. The sync chirps wrap, which biases it.
      if (j >= n - 2 || !near(scan[j].bin, 0, 1)) continue;
      sx += scan[j].pk * (signedBins(scan[j].bin) + scan[j].res);
      sw += scan[j].pk;
    }
    const kUp = sw > 0 ? sx / sw : 0;
    // Late window: upchirp peak at cfo + τ, downchirp peak at cfo − τ.
    const tau = fineSign * (kUp - kDown) / 2;
    cfo = (kUp + kDown) / 2;
    for (let i = 0; i < N; i += 1) {
      const ph = (TWO_PI * cfo * i) / N;
      const c = Math.cos(ph);
      const s = Math.sin(ph);
      // conj(up) · e^{−j·ph}
      dataC[i] = upC[i] * c - upS[i] * s;
      dataS[i] = -(upS[i] * c + upC[i] * s);
    }
    // Re-measure the echo paths with every preamble symbol seen.
    delayProfile.fill(0);
    let nPre = preCount;
    if (preCount) delayProfile.set(preSpec);
    for (let j = 0; j < n - 2; j += 1) {
      if (!near(scan[j].bin, 0, 1)) continue;
      for (let b = 0; b < N; b += 1) delayProfile[b] += scanSpec[j * N + b];
      nPre += 1;
    }
    buildPaths(nPre);
    td = tSfd + 2.25 * symLen - tau * step;
    frameStart = td - (PREAMBLE_SYMBOLS + 4.25) * symLen;
    rate = 0;
    symbols = [];
    pkSum = 0;
    noiseSum = 0;
    symCount = 0;
    header = null;
    state = S_HEADER;
    emitState('header', {});
    return true;
  };

  // Max-log bit confidences for one symbol: best candidate with the bit set
  // minus best with it clear, in units of the noise amplitude.
  const storeSoft = (index, count, nBits, noise) => {
    const scale = 1 / Math.sqrt(noise + 1e-30);
    for (let k = 0; k < nBits; k += 1) {
      let one = 0;
      let zero = 0;
      for (let c = 0; c < count; c += 1) {
        const a = amp[c];
        if ((grayOf[c] >> k) & 1) { if (a > one) one = a; } else if (a > zero) zero = a;
      }
      soft[index * p.sf + k] = (one - zero) * scale;
    }
  };

  // De-interleave the confidences of one block and decode its codewords.
  const decodeBlock = (firstSymbol, ppm, cwLen, cr) => {
    const out = [];
    for (let i = 0; i < ppm; i += 1) {
      for (let j = 0; j < cwLen; j += 1) cwLlr[j] = soft[(firstSymbol + j) * p.sf + ((i + j) % ppm)];
      out.push(softHamming(cwLlr, cr));
    }
    return out;
  };

  const decodeHeader = () => {
    const nibs = decodeBlock(0, p.sf - 2, 8, 4);
    const length = (nibs[0] << 4) | nibs[1];
    const cr = nibs[2] >> 1;
    const hasCrc = nibs[2] & 1;
    const check = (nibs[3] << 4) | nibs[4];
    const top = (length << 4) | (nibs[2] & 15);
    if (crc8Bits(top, 12) !== check || !hasCrc || cr < 1 || cr > 4 || length > MAX_PAYLOAD) return null;
    return { length, cr, extra: nibs.slice(HEADER_NIBBLES) };
  };

  const finishFrame = () => {
    const { length, cr, extra } = header;
    const nibs = extra.slice();
    const cwLen = 4 + cr;
    for (let s0 = HEADER_SYMBOLS; s0 < symbols.length; s0 += cwLen) {
      for (const n of decodeBlock(s0, p.sf, cwLen, cr)) nibs.push(n);
    }
    const white = new Uint8Array(length);
    for (let i = 0; i < length; i += 1) white[i] = nibs[2 * i] | (nibs[2 * i + 1] << 4);
    const bytes = whiten(white);
    const c = 2 * length;
    const crc = (nibs[c] << 12) | (nibs[c + 1] << 8) | (nibs[c + 2] << 4) | nibs[c + 3];
    const crcOk = crc === crc16(bytes);
    const noise = noiseSum / symCount;
    const sig = Math.max(pkSum / symCount - noise, 1e-30);
    const snrEstimate = 10 * Math.log10(sig / (N * noise + 1e-30));
    const frame = {
      bytes,
      text: crcOk ? bytesToText(bytes) : null,
      crcOk,
      snrEstimate,
      startSample: Math.round(frameStart * D + D - 1 - groupDelay),
      length,
      cr,
      symbols: symbols.slice(),
      clockOffsetPpm: (rate / N) * 1e6,
    };
    emitState('done', { crcOk });
    state = S_SEARCH;
    recent.fill(NaN); recent2.fill(NaN);
    w = Math.max(td, base + 1);
    if (onFrame) onFrame(frame);
    emitState('searching', {});
  };

  const stepData = () => {
    if (!canReadData(td)) return false;
    spectrum(td, 2);
    const total = combine();
    let value;
    let res;
    let pk;
    let noise;
    if (state === S_HEADER) {
      // Reduced rate: only multiples of 4 are sent, so ±1 bin is harmless.
      let best = -1;
      let m = 0;
      for (let q = 0; q < N / 4; q += 1) {
        const c = q * 4;
        const v = Math.max(comb[(c - 1 + N) % N], comb[c], comb[c + 1]);
        amp[q] = Math.sqrt(v);
        if (v > best) { best = v; m = q; }
      }
      value = m * 4;
      // A peak one bin off its multiple of 4 is a whole chip of timing error.
      let shift = 0;
      if (comb[value] !== best) shift = comb[value + 1] === best ? 1 : -1;
      const at = (value + shift + N) % N;
      pk = pw[at * PAD];
      noise = (total - pk) / (N - 1);
      storeSoft(symbols.length, N / 4, p.sf - 2, noise);
      res = shift + earlyLate(td, at);
    } else {
      let best = -1;
      value = 0;
      for (let b = 0; b < N; b += 1) {
        amp[b] = Math.sqrt(comb[b]);
        if (comb[b] > best) { best = comb[b]; value = b; }
      }
      pk = pw[value * PAD];
      noise = (total - pk) / (N - 1);
      storeSoft(symbols.length, N, p.sf, noise);
      res = earlyLate(td, value);
    }
    pkSum += pk;
    noiseSum += noise;
    symCount += 1;
    if (onSymbol) {
      for (let b = 0; b < N; b += 1) binPower[b] = pw[b * PAD];
      onSymbol({ part: state === S_HEADER ? 'header' : 'payload', index: symbols.length, value, power: binPower });
    }
    symbols.push(value);
    // Timing loop. A late window puts the peak above its bin, so step back.
    let adjust = 0;
    if (trackOn && pk > 6 * noise) {
      adjust = trackSign * TRACK_GAIN * res;
      rate += trackSign * TRACK_RATE_GAIN * res;
    }
    td += symLen - (adjust + rate) * step;

    if (state === S_HEADER && symbols.length === HEADER_SYMBOLS) {
      header = decodeHeader();
      if (!header) { backToSearch('header', triggerW + symLen); return true; }
      nPayloadSymbols = payloadBlocks(header.length, p.sf) * (4 + header.cr);
      state = S_PAYLOAD;
      emitState('payload', { length: header.length, cr: header.cr, symbols: nPayloadSymbols });
      if (nPayloadSymbols === 0) finishFrame();
    } else if (state === S_PAYLOAD && symbols.length === HEADER_SYMBOLS + nPayloadSymbols) {
      finishFrame();
    }
    return true;
  };

  const run = () => {
    for (;;) {
      let more;
      if (state === S_SEARCH) more = stepSearch();
      else if (state === S_SYNC) more = stepSync();
      else if (state === S_SFD) more = stepSfd();
      else more = stepData();
      if (!more) return;
    }
  };

  const pushSlice = (x, from, to) => {
    for (let i = from; i < to; i += 1) {
      const v = x[i];
      histI[histPos] = histI[histPos + ntaps] = v * oscC;
      histQ[histPos] = histQ[histPos + ntaps] = -v * oscS;
      const c = oscC * mixCos - oscS * mixSin;
      oscS = oscS * mixCos + oscC * mixSin;
      oscC = c;
      histPos += 1;
      if (histPos === ntaps) histPos = 0;
      decim += 1;
      if (decim === D) {
        decim = 0;
        let ar = 0;
        let ai = 0;
        for (let k = 0, h = histPos; k < ntaps; k += 1, h += 1) {
          ar += taps[k] * histI[h];
          ai += taps[k] * histQ[h];
        }
        if (len === CAP) {
          const drop = len - KEEP;
          zr.copyWithin(0, drop, len);
          zi.copyWithin(0, drop, len);
          base += drop;
          len = KEEP;
        }
        zr[len] = ar;
        zi[len] = ai;
        len += 1;
      }
    }
    oscCount += to - from;
    if (oscCount >= 4096) {
      // Keep the mixing oscillator on the unit circle.
      const g = 1 / Math.hypot(oscC, oscS);
      oscC *= g;
      oscS *= g;
      oscCount = 0;
    }
    inputCount += to - from;
  };

  const push = (samples) => {
    for (let from = 0; from < samples.length; from += 1024) {
      pushSlice(samples, from, Math.min(samples.length, from + 1024));
      run();
    }
  };

  const reset = () => {
    histI.fill(0); histQ.fill(0); histPos = 0; decim = 0;
    oscC = 1; oscS = 0; oscCount = 0;
    base = 0; len = 0; inputCount = 0;
    state = S_SEARCH; w = 1; recent.fill(NaN); recent2.fill(NaN);
    emitState('searching', {});
  };

  return {
    push,
    reset,
    get state() { return ['searching', 'preamble', 'preamble', 'header', 'payload'][state]; },
    get samplesIn() { return inputCount; },
    info: {
      profile: p,
      sampleRate,
      decimation: D,
      basebandRate: fs1,
      symbolSamples: (N / p.bw) * sampleRate,
      // Audio between a sample arriving and its symbol being decodable.
      latencySamples: groupDelay + 3 * D,
    },
  };
};
