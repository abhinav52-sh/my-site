// Loopback test for the acoustic chirp modem (src/utils/tools/chirp.js).
// No audio APIs: frames are synthesised, pushed through a simulated channel
// (room reverb, clock offset, cross-rate resampling, random start, white
// noise) and decoded by the same receiver the page uses, fed in chunks.
//
//   node scripts/chirp-loopback.mjs [--trials 20] [--jobs 8] [--noise-min 10] [--seed 1]
//
// Everything is seeded (mulberry32), so a failing cell reproduces.
// SNR is in-band: direct-path signal power over the noise power inside the
// chirp bandwidth B. Full-band SNR at 48 kHz is 10.8 dB lower for B = 2 kHz.

import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import os from 'node:os';
import { pathToFileURL } from 'node:url';
import {
  CHIRP_PROFILES, MAX_PAYLOAD, airtime, bytesToText, crc16, createFFT, createReceiver,
  dataSymbolCount, deinterleave, encodeFrame, grayDecode, grayEncode, hammingDecode,
  hammingEncode, interleave, symbolTrace, textToBytes, whiten, whiteningSequence,
} from '../src/utils/tools/chirp.js';
import { loraAirtime } from '../src/utils/tools/lora.js';

// ── Seeded randomness ──────────────────────────────────────────────────

const mulberry32 = (seed) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const gaussianSource = (rand) => {
  let spare = null;
  return () => {
    if (spare !== null) { const v = spare; spare = null; return v; }
    let u = 0;
    while (u < 1e-12) u = rand();
    const r = Math.sqrt(-2 * Math.log(u));
    const th = 2 * Math.PI * rand();
    spare = r * Math.sin(th);
    return r * Math.cos(th);
  };
};

// ── Channel pieces ─────────────────────────────────────────────────────

// Windowed-sinc resampler (Blackman, 32 taps, 512 phases with linear
// interpolation between phases). Deliberately not the receiver's cubic.
const RS_HALF = 16;
const RS_PHASES = 512;
const rsTable = (() => {
  const t = new Float64Array((RS_PHASES + 1) * 2 * RS_HALF);
  for (let ph = 0; ph <= RS_PHASES; ph += 1) {
    const frac = ph / RS_PHASES;
    for (let k = 0; k < 2 * RS_HALF; k += 1) {
      const x = k - RS_HALF + 1 - frac;     // distance from the output instant, in input samples
      const sinc = x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x);
      const u = (x + RS_HALF) / (2 * RS_HALF);
      const win = u <= 0 || u >= 1 ? 0 : 0.42 - 0.5 * Math.cos(2 * Math.PI * u) + 0.08 * Math.cos(4 * Math.PI * u);
      t[ph * 2 * RS_HALF + k] = sinc * win;
    }
  }
  return t;
})();

// Output sample m sits at input position (m − phase) · ratio.
const resample = (x, ratio, phase) => {
  const outLen = Math.floor((x.length - 1) / ratio + phase);
  const out = new Float64Array(outLen);
  const W = 2 * RS_HALF;
  for (let m = 0; m < outLen; m += 1) {
    const pos = (m - phase) * ratio;
    const i0 = Math.floor(pos);
    const f = (pos - i0) * RS_PHASES;
    const p0 = Math.floor(f);
    const a = f - p0;
    const r0 = p0 * W;
    const r1 = r0 + W;
    let acc = 0;
    for (let k = 0; k < W; k += 1) {
      const idx = i0 + k - RS_HALF + 1;
      if (idx < 0 || idx >= x.length) continue;
      acc += x[idx] * (rsTable[r0 + k] * (1 - a) + rsTable[r1 + k] * a);
    }
    out[m] = acc;
  }
  return out;
};

// Room impulse response: direct path 1.0, four early reflections, and a
// Gaussian tail decaying 60 dB in rt60. `drr` is direct-to-tail energy in dB;
// the early taps (0.69 of the direct energy) come on top of that.
const makeIR = (fs, drrDb, rand, gauss, rt60 = 0.4) => {
  const L = Math.round(rt60 * fs);
  const ir = new Float64Array(L);
  let e = 0;
  for (let n = 1; n < L; n += 1) {
    ir[n] = gauss() * Math.exp((-6.91 * n) / (rt60 * fs));
    e += ir[n] * ir[n];
  }
  const g = Math.sqrt(10 ** (-drrDb / 10) / e);
  for (let n = 1; n < L; n += 1) ir[n] *= g;
  const early = [[0.003, 0.6], [0.007, 0.45], [0.013, 0.3], [0.023, 0.2]];
  for (const [t, gain] of early) ir[Math.round(t * fs)] += (rand() < 0.5 ? -1 : 1) * gain;
  ir[0] = 1;
  return ir;
};

const fftCache = new Map();
const fftFor = (n) => {
  if (!fftCache.has(n)) fftCache.set(n, createFFT(n));
  return fftCache.get(n);
};

const convolve = (x, h) => {
  const outLen = x.length + h.length - 1;
  let n = 1;
  while (n < outLen) n <<= 1;
  const fft = fftFor(n);
  const xr = new Float64Array(n); const xi = new Float64Array(n);
  const hr = new Float64Array(n); const hi = new Float64Array(n);
  xr.set(x); hr.set(h);
  fft(xr, xi); fft(hr, hi);
  for (let i = 0; i < n; i += 1) {
    const a = xr[i] * hr[i] - xi[i] * hi[i];
    const b = xr[i] * hi[i] + xi[i] * hr[i];
    xr[i] = a; xi[i] = -b;                 // conjugate, forward again = inverse
  }
  fft(xr, xi);
  const out = new Float64Array(outLen);
  for (let i = 0; i < outLen; i += 1) out[i] = xr[i] / n;
  return out;
};

const AMP = 0.5;

// One simulated transmission. Returns the receive buffer and where the frame really starts.
const channel = (bytes, cell, rand, gauss) => {
  const profile = { ...CHIRP_PROFILES[cell.profile], cr: cell.cr, ...(cell.syncWord ? { syncWord: cell.syncWord } : {}) };
  let sig = encodeFrame(bytes, { profile, sampleRate: cell.fsTx, amplitude: AMP });
  if (cell.drr !== null) sig = convolve(sig, makeIR(cell.fsTx, cell.drr, rand, gauss));
  const ppm = cell.ppm === 'rand' ? (rand() * 200 - 100) : cell.ppm;
  const ratio = cell.fsTx / (cell.fsRx * (1 + ppm * 1e-6));
  const phase = rand();
  const rx = resample(sig, ratio, phase);
  const lead = Math.floor(rand() * 1.5 * cell.fsRx);
  const tail = Math.floor(0.4 * cell.fsRx);
  const buf = new Float32Array(lead + rx.length + tail);
  const sigma = Math.sqrt((AMP * AMP / 2) / (10 ** (cell.snr / 10) * 2 * profile.bw / cell.fsRx));
  for (let i = 0; i < buf.length; i += 1) buf[i] = sigma * gauss();
  for (let i = 0; i < rx.length; i += 1) buf[lead + i] += rx[i];
  return { buf, start: lead + phase };
};

const feed = (rx, buf, chunk, rand) => {
  let i = 0;
  while (i < buf.length) {
    const n = chunk === 'random' ? 1 + Math.floor(rand() * 4096) : chunk;
    rx.push(buf.subarray(i, Math.min(buf.length, i + n)));
    i += n;
  }
};

const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

// ── One table cell (runs in a worker) ──────────────────────────────────

const runCell = (cell) => {
  const res = { ok: 0, synced: 0, header: 0, crcBad: 0, wrong: 0, timing: 0, snr: 0, n: cell.trials };
  for (let trial = 0; trial < cell.trials; trial += 1) {
    const rand = mulberry32((cell.seed * 7919 + trial * 104729 + 13) >>> 0);
    const gauss = gaussianSource(rand);
    const length = cell.length === 'rand' ? Math.floor(rand() * (MAX_PAYLOAD + 1)) : cell.length;
    const bytes = new Uint8Array(length);
    for (let i = 0; i < length; i += 1) bytes[i] = Math.floor(rand() * 256);
    const { buf, start } = channel(bytes, cell, rand, gauss);
    let synced = false;
    let header = false;
    let good = null;
    const rx = createReceiver({
      profile: cell.profile,
      sampleRate: cell.fsRx,
      debug: cell.debug,
      onState: (s) => { if (s === 'header') synced = true; if (s === 'payload') header = true; },
      onFrame: (f) => {
        if (!f.crcOk) { res.crcBad += 1; return; }
        if (same(f.bytes, bytes)) good = f; else res.wrong += 1;
      },
    });
    feed(rx, buf, cell.chunk, rand);
    if (synced) res.synced += 1;
    if (header) res.header += 1;
    if (good) {
      res.ok += 1;
      res.timing += Math.abs(good.startSample - start) / cell.fsRx * 1000;
      res.snr += good.snrEstimate;
    }
  }
  return res;
};

// Pure noise: count preamble triggers and frames.
const runNoise = ({ profile, fsRx, minutes, seed }) => {
  const rand = mulberry32(seed);
  const gauss = gaussianSource(rand);
  let triggers = 0; let frames = 0; let valid = 0;
  const rx = createReceiver({
    profile,
    sampleRate: fsRx,
    onState: (s) => { if (s === 'preamble') triggers += 1; },
    onFrame: (f) => { frames += 1; if (f.crcOk) valid += 1; },
  });
  const total = Math.round(minutes * 60 * fsRx);
  const block = new Float32Array(4096);
  for (let done = 0; done < total; done += block.length) {
    for (let i = 0; i < block.length; i += 1) block[i] = 0.1 * gauss();
    rx.push(block);
  }
  return { triggers, frames, valid, minutes };
};

if (!isMainThread) {
  parentPort.on('message', (job) => {
    const result = job.kind === 'noise' ? runNoise(job) : runCell(job);
    parentPort.postMessage({ id: job.id, result });
  });
}

// ── Main thread ────────────────────────────────────────────────────────

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? Number(process.argv[i + 1]) : fallback;
};

const unitChecks = () => {
  const out = [];
  const check = (name, pass, detail = '') => out.push({ name, pass: !!pass, detail });

  const crc = crc16(textToBytes('123456789'));
  check('CRC-16 of "123456789" is 0x29B1', crc === 0x29b1, `got 0x${crc.toString(16).toUpperCase()}`);

  const rand = mulberry32(42);
  const data = Uint8Array.from({ length: 32 }, () => Math.floor(rand() * 256));
  check('whitening round trip', same(whiten(whiten(data)), data));
  const seq = Array.from(whiteningSequence(8), v => v.toString(16).toUpperCase().padStart(2, '0')).join(' ');
  check('whitening sequence starts FF FE FC F8 F0 E1 C2 85', seq === 'FF FE FC F8 F0 E1 C2 85', seq);

  let grayOk = true;
  for (let v = 0; v < 512; v += 1) {
    if (grayDecode(grayEncode(v)) !== v) grayOk = false;
    if (v && ((grayEncode(v) ^ grayEncode(v - 1)).toString(2).replace(/0/g, '').length !== 1)) grayOk = false;
  }
  check('Gray round trip, neighbours differ by one bit', grayOk);

  for (const cr of [1, 2, 3, 4]) {
    let clean = true; let fixes = true; let dmin = 99;
    for (let n = 0; n < 16; n += 1) {
      const cw = hammingEncode(n, cr);
      if (hammingDecode(cw, cr) !== n) clean = false;
      for (let b = 0; b < 4 + cr; b += 1) if (hammingDecode(cw ^ (1 << b), cr) !== n) fixes = false;
      for (let m = 0; m < n; m += 1) {
        const d = (cw ^ hammingEncode(m, cr)).toString(2).replace(/0/g, '').length;
        dmin = Math.min(dmin, d);
      }
    }
    if (cr >= 3) check(`Hamming 4/${4 + cr} corrects every single-bit error`, clean && fixes, `min distance ${dmin}`);
    else check(`Hamming 4/${4 + cr} round trip (detects only)`, clean && !fixes, `min distance ${dmin}`);
  }

  let ilOk = true;
  for (const [ppm, cwLen] of [[5, 8], [7, 5], [7, 6], [7, 7], [7, 8], [8, 8]]) {
    const cws = Array.from({ length: ppm }, () => Math.floor(rand() * (1 << cwLen)));
    const syms = interleave(cws, ppm, cwLen);
    if (!same(deinterleave(syms, ppm, cwLen), cws)) ilOk = false;
    if (syms.some(s => s >= (1 << ppm))) ilOk = false;
  }
  check('interleaver round trip', ilOk);

  // An all-zero payload must not look like a preamble (run of equal symbols).
  let worst = 0;
  for (const cr of [1, 4]) {
    for (let len = 0; len <= MAX_PAYLOAD; len += 1) {
      const tr = symbolTrace(new Uint8Array(len), { ...CHIRP_PROFILES.default, cr }).filter(s => s.part === 'header' || s.part === 'payload');
      let run = 1;
      for (let i = 1; i < tr.length; i += 1) {
        run = tr[i].value === tr[i - 1].value ? run + 1 : 1;
        worst = Math.max(worst, run);
      }
    }
  }
  check('all-zero payloads: longest run of equal symbols under 4 (detector needs 4)', worst < 4, `longest run ${worst}`);

  let airOk = true;
  for (const key of Object.keys(CHIRP_PROFILES)) {
    for (const cr of [1, 2, 3, 4]) {
      for (let len = 0; len <= MAX_PAYLOAD; len += 1) {
        const pr = { ...CHIRP_PROFILES[key], cr };
        const ref = loraAirtime({ sf: pr.sf, bwHz: pr.bw, cr, payload: len, preamble: 8, crc: true, ldro: 'off' });
        if (Math.abs(ref.toa * 1000 - airtime(len, pr)) > 1e-6 || ref.payloadSymbols !== dataSymbolCount(len, pr)) airOk = false;
        if (symbolTrace(new Uint8Array(len), pr).length !== 13 + ref.payloadSymbols) airOk = false;
      }
    }
  }
  check('airtime and symbol count equal lora.js (SX127x formula) for 0..32 bytes, all CR', airOk,
    `32 B default ${airtime(32, 'default').toFixed(0)} ms`);

  const t = textToBytes('héllo wörld ✓ and a tail that is far too long for one frame');
  check('textToBytes caps at 32 bytes on a character boundary', t.length <= 32 && !bytesToText(t).includes('�'), `${t.length} bytes`);

  // Noise-free identity for every length and coding rate, 128-sample chunks.
  let idOk = true;
  for (const cr of [1, 2, 3, 4]) {
    for (let len = 0; len <= MAX_PAYLOAD; len += 1) {
      const bytes = Uint8Array.from({ length: len }, () => Math.floor(rand() * 256));
      const x = encodeFrame(bytes, { profile: { ...CHIRP_PROFILES.default, cr }, sampleRate: 48000 });
      const buf = new Float32Array(x.length + 9600);
      buf.set(x, 2000 + len * 37);
      let got = null;
      const rx = createReceiver({ profile: 'default', sampleRate: 48000, onFrame: (f) => { got = f; } });
      feed(rx, buf, 128, rand);
      if (!got || !got.crcOk || !same(got.bytes, bytes) || got.cr !== cr || Math.abs(got.startSample - (2000 + len * 37)) > 12) idOk = false;
    }
  }
  check('noise-free frames decode for every length 0..32 and CR 4/5..4/8, start found within 0.25 ms', idOk);
  return out;
};

const throughput = () => {
  const rows = [];
  for (const [profile, fs] of [['default', 48000], ['default', 44100], ['fast', 48000]]) {
    const rand = mulberry32(99);
    const gauss = gaussianSource(rand);
    const bytes = Uint8Array.from({ length: 32 }, () => Math.floor(rand() * 256));
    const frame = encodeFrame(bytes, { profile, sampleRate: fs });
    const total = 60 * fs;
    const buf = new Float32Array(total);
    for (let i = 0; i < total; i += 1) buf[i] = 0.05 * gauss();
    let frames = 0;
    for (let at = fs; at + frame.length < total; at += frame.length + fs) {
      for (let i = 0; i < frame.length; i += 1) buf[at + i] += frame[i];
      frames += 1;
    }
    let ok = 0;
    const rx = createReceiver({ profile, sampleRate: fs, onFrame: (f) => { if (f.crcOk) ok += 1; } });
    const t0 = performance.now();
    for (let i = 0; i < total; i += 128) rx.push(buf.subarray(i, i + 128));
    const ms = performance.now() - t0;
    rows.push({ profile, fs, frames, ok, ms, speed: 60000 / ms });
  }
  return rows;
};

const main = async () => {
  const trials = arg('trials', 20);
  const jobsN = arg('jobs', Math.max(1, Math.min(8, os.cpus().length - 2)));
  const noiseMin = arg('noise-min', 10);
  const seed = arg('seed', 1);
  console.log(`chirp modem loopback: ${trials} trials per cell, ${jobsN} workers, seed ${seed}, node ${process.version}`);

  console.log('\nUnit checks');
  const units = unitChecks();
  for (const u of units) console.log(`  ${u.pass ? 'pass' : 'FAIL'}  ${u.name}${u.detail ? ` (${u.detail})` : ''}`);

  console.log('\nDecode throughput (single thread, 60 s of audio, 128-sample chunks)');
  for (const r of throughput()) {
    console.log(`  ${r.profile.padEnd(8)} ${r.fs} Hz: ${r.ms.toFixed(0)} ms, ${r.speed.toFixed(0)}x real time, ${r.ok}/${r.frames} frames decoded`);
  }

  // Build the cells.
  const cells = [];
  const base = { profile: 'default', length: 32, cr: 4, fsTx: 44100, fsRx: 48000, chunk: 'random', drr: null, ppm: 0, debug: undefined, trials };
  const add = (table, row, col, over) => cells.push({ ...base, ...over, table, row, col, id: cells.length, seed: seed * 1000 + cells.length, kind: 'cell' });

  const SNRS = [10, 0, -4, -6, -8, -10, -12];
  for (const snr of SNRS) {
    for (const drr of [null, 0]) {
      for (const ppm of [-100, 0, 100]) {
        add('main', `${snr}`, `${drr === null ? 'dry' : 'reverb'} ${ppm > 0 ? '+' : ''}${ppm}`, { snr, drr, ppm });
      }
    }
  }
  const others = [
    ['48k to 48k, 128-sample chunks, reverb', { fsTx: 48000, chunk: 128, drr: 0, ppm: 'rand' }],
    ['48k to 44.1k, reverb', { fsTx: 48000, fsRx: 44100, drr: 0, ppm: 'rand' }],
    ['random length 0..32, reverb', { length: 'rand', drr: 0, ppm: 'rand' }],
    ['reverb DRR +6 dB', { drr: 6, ppm: 'rand' }],
    ['reverb DRR -3 dB', { drr: -3, ppm: 'rand' }],
    ['CR 4/5, 16 B, dry', { cr: 1, length: 16, ppm: 'rand' }],
    ['CR 4/5, 16 B, reverb', { cr: 1, length: 16, drr: 0, ppm: 'rand' }],
    ['fast profile, dry', { profile: 'fast', ppm: 'rand' }],
    ['fast profile, reverb', { profile: 'fast', drr: 0, ppm: 'rand' }],
  ];
  const OTHER_SNRS = [10, 0, -4, -8];
  for (const [name, over] of others) for (const snr of OTHER_SNRS) add('other', name, `${snr}`, { ...over, snr });

  const signs = [
    ['as shipped', undefined, 100],
    ['coarse alignment sign flipped', { coarseSign: -1 }, 100],
    ['0.4 chip error injected before SFD', { scanOffset: 0.4, track: false }, 0],
    ['same, SFD timing sign flipped', { scanOffset: 0.4, track: false, fineSign: -1 }, 0],
    ['tracking sign flipped', { trackSign: -1 }, 100],
    ['tracking off, +100 ppm', { track: false }, 100],
    ['tracking off, 0 ppm', { track: false }, 0],
    ['as shipped, +500 ppm', undefined, 500],
    ['as shipped, -500 ppm', undefined, -500],
  ];
  // CR 4/5 here: it cannot repair a symbol, so a timing fault cannot hide behind the error correction.
  for (const [name, debug, ppm] of signs) add('sign', name, 'ok', { snr: 10, ppm, debug, cr: 1 });
  add('sync', 'frames sent with LoRa sync word 0x12', 'ok', { snr: 10, syncWord: 0x12 });

  const noiseJobs = [
    { kind: 'noise', id: cells.length, profile: 'default', fsRx: 48000, minutes: noiseMin, seed: seed + 501 },
    { kind: 'noise', id: cells.length + 1, profile: 'fast', fsRx: 44100, minutes: noiseMin, seed: seed + 502 },
  ];
  const queue = [...noiseJobs, ...cells];
  const results = new Map();

  const t0 = performance.now();
  await new Promise((resolve, reject) => {
    let active = 0;
    const next = (worker) => {
      const job = queue.shift();
      if (!job) {
        worker.terminate();
        active -= 1;
        if (active === 0) resolve();
        return;
      }
      worker.postMessage(job);
    };
    for (let i = 0; i < jobsN; i += 1) {
      const worker = new Worker(new URL(import.meta.url));
      active += 1;
      worker.on('message', ({ id, result }) => { results.set(id, result); next(worker); });
      worker.on('error', reject);
      next(worker);
    }
  });
  const pct = (r) => `${((100 * r.ok) / r.n).toFixed(r.n > 100 ? 1 : 0)}%`;
  const cellsOf = (table) => cells.filter(c => c.table === table);

  console.log(`\nFrame success, default profile (1.4 to 3.4 kHz, SF7, CR 4/8, 32 random bytes, ${airtime(32, 'default').toFixed(0)} ms frames)`);
  console.log('44.1 kHz encode, 48 kHz decode, random start, random chunk sizes 1..4096.');
  console.log('Reverb: RT60 0.4 s, early taps 0.6/0.45/0.3/0.2, tail at direct-to-tail 0 dB. Columns are clock offset in ppm.');
  const cols = [...new Set(cellsOf('main').map(c => c.col))];
  console.log(`  ${'SNR dB'.padEnd(8)}${cols.map(c => c.padStart(13)).join('')}`);
  for (const snr of SNRS) {
    const row = cellsOf('main').filter(c => c.row === `${snr}`);
    console.log(`  ${`${snr}`.padEnd(8)}${row.map(c => pct(results.get(c.id)).padStart(13)).join('')}`);
  }

  console.log('\nWhere frames are lost (main table, all clock offsets pooled): sync found / header valid / frame ok, and for good frames mean start error and mean SNR estimate');
  for (const drrName of ['dry', 'reverb']) {
    for (const snr of SNRS) {
      const row = cellsOf('main').filter(c => c.row === `${snr}` && c.col.startsWith(drrName)).map(c => results.get(c.id));
      const sum = (k) => row.reduce((a, r) => a + r[k], 0);
      const n = sum('n');
      const ok = sum('ok');
      console.log(`  ${drrName.padEnd(7)} ${`${snr}`.padStart(4)} dB: ${((100 * sum('synced')) / n).toFixed(0).padStart(4)}% /${((100 * sum('header')) / n).toFixed(0).padStart(4)}% /${((100 * ok) / n).toFixed(0).padStart(4)}%   start error ${ok ? (sum('timing') / ok).toFixed(2) : '-'} ms, SNR estimate ${ok ? (sum('snr') / ok).toFixed(1) : '-'} dB, CRC-failed frames ${sum('crcBad')}, wrong-but-valid ${sum('wrong')}`);
    }
  }

  console.log('\nOther conditions (clock offset random within ±100 ppm unless noted). Columns are SNR in dB.');
  console.log(`  ${''.padEnd(40)}${OTHER_SNRS.map(s => `${s}`.padStart(8)).join('')}`);
  for (const [name] of others) {
    const row = cellsOf('other').filter(c => c.row === name);
    console.log(`  ${name.padEnd(40)}${row.map(c => pct(results.get(c.id)).padStart(8)).join('')}`);
  }

  console.log('\nSign and tracking checks (+10 dB, dry, 32 bytes at CR 4/5, +100 ppm unless noted; one chip is 0.5 ms)');
  for (const c of cellsOf('sign')) {
    const r = results.get(c.id);
    console.log(`  ${c.row.padEnd(36)} ${pct(r).padStart(5)}   start error ${r.ok ? `${(r.timing / r.ok).toFixed(3)} ms` : '-'}`);
  }
  for (const c of cellsOf('sync')) {
    const r = results.get(c.id);
    console.log(`  ${c.row.padEnd(36)} ${r.ok + r.wrong + r.crcBad} frames reported out of ${r.n} (want 0)`);
  }

  console.log('\nFalse frames on pure white noise');
  let falseValid = 0;
  let wrongValid = 0;
  for (const j of noiseJobs) {
    const r = results.get(j.id);
    falseValid += r.valid;
    console.log(`  ${j.profile.padEnd(8)} ${j.fsRx} Hz, ${r.minutes} min: ${r.triggers} preamble triggers, ${r.frames} frames reported, ${r.valid} CRC-valid`);
  }
  for (const c of cells) wrongValid += results.get(c.id).wrong;
  console.log(`  CRC-valid frames with wrong bytes across every trial above: ${wrongValid}`);

  console.log(`\n${cells.reduce((a, c) => a + c.trials, 0)} trials in ${((performance.now() - t0) / 1000).toFixed(0)} s`);
  const unitFail = units.some(u => !u.pass);
  if (unitFail || falseValid || wrongValid) {
    console.log('RESULT: FAIL');
    process.exitCode = 1;
  } else {
    console.log('RESULT: unit checks pass, no false or wrong frames (read the tables for decode rates)');
  }
};

// Exported so a one-off script can replay a single failing trial.
export { channel, feed, gaussianSource, mulberry32 };

if (isMainThread && process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
