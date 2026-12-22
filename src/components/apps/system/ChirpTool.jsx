import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Icon from '../../Icon';
import {
  CHIRP_PROFILES, MAX_PAYLOAD, airtime, bytesToText, createReceiver, encodeFrame, symbolTime, symbolTrace, textToBytes,
} from '../../../utils/tools/chirp';
import { simulateChannel, spectrogram } from '../../../utils/tools/chirpChannel';
import { micSupported, openMic } from '../../../utils/tools/chirpMic';
import { Field, Note, Row, Rows, Section, Segmented, ToolHead, Unsupported } from './common';
import { readToken, useDebounced, useMedia, useWidth } from './hooks';
import './chirp.css';

const LOOP_RATE = 48000;      // the in-page loopback needs no audio device, so the rate is fixed
const PARTS = [
  ['preamble', 'Preamble'],
  ['sync', 'Sync word'],
  ['sfd', 'Start marker'],
  ['header', 'Header'],
  ['payload', 'Payload'],
];
const BANDS = [
  ['default', '1.4 to 3.4 kHz'],
  ['fast', '1.5 to 5.5 kHz, twice as fast'],
];
const MIC_ERRORS = {
  NotAllowedError: 'Microphone access is blocked for this site. Allow it in the site settings next to the address bar, then try again.',
  SecurityError: 'Microphone access is blocked for this site. Allow it in the site settings next to the address bar, then try again.',
  NotFoundError: 'No microphone was found on this device.',
  OverconstrainedError: 'No microphone was found on this device.',
  NotReadableError: 'The microphone is in use by another app or could not be opened.',
};

const seconds = (ms) => `${(ms / 1000).toFixed(2)} s`;
const signed = (db) => `${db > 0 ? '+' : db < 0 ? '−' : ''}${Math.abs(db).toFixed(db % 1 ? 1 : 0)} dB`;
const bandOf = (p) => [p.fc - p.bw / 2, p.fc + p.bw / 2];
const kHz = (hz) => `${(hz / 1000).toFixed(1)} kHz`;

// ── Canvas painting ────────────────────────────────────────────────────
// Quiet cells are transparent so the page shows through in every scheme;
// louder cells fade up to --text and the loudest to --accent.

const parseColor = (ctx, value) => {
  ctx.fillStyle = value;
  const v = ctx.fillStyle;
  if (v.startsWith('#')) return [1, 3, 5].map(i => parseInt(v.slice(i, i + 2), 16));
  const m = v.match(/\d+(\.\d+)?/g);
  return m ? m.slice(0, 3).map(Number) : [128, 128, 128];
};

// `plain` keeps to --text (the received sound); otherwise the strongest
// cells turn to --accent (the dechirped peaks, the one accent of the region).
const buildLut = (canvas, ctx, plain) => {
  const text = parseColor(ctx, readToken(canvas, '--text'));
  const accent = parseColor(ctx, readToken(canvas, '--accent'));
  const lut = new Uint8ClampedArray(256 * 4);
  for (let i = 0; i < 256; i += 1) {
    const t = i / 255;
    const u = plain ? 0 : Math.max(0, Math.min(1, (t - 0.45) / 0.2));
    for (let k = 0; k < 3; k += 1) lut[i * 4 + k] = text[k] + (accent[k] - text[k]) * u;
    const a = t < 0.05 ? 0 : (t - 0.05) / 0.95;
    lut[i * 4 + 3] = Math.round(255 * (plain ? 0.72 * a ** 1.3 : Math.min(1, a ** 1.1 * 1.3)));
  }
  return lut;
};

// levels: Float32Array rows × cols in 0..1, row 0 at the bottom.
// The dechirp picture is kept at one CSS pixel per bin (chirp.css): browsers
// smooth a downscale even with image-rendering: pixelated, which would thin
// out a one-row peak.
const paintLevels = (canvas, levels, rows, cols, plain) => {
  const ctx = canvas?.getContext('2d');
  if (!ctx) return;
  if (canvas.width !== cols) canvas.width = cols;
  if (canvas.height !== rows) canvas.height = rows;
  const lut = buildLut(canvas, ctx, plain);
  const img = ctx.createImageData(cols, rows);
  for (let y = 0; y < rows; y += 1) {
    const src = (rows - 1 - y) * cols;
    for (let c = 0; c < cols; c += 1) {
      const li = Math.max(0, Math.min(255, Math.round(levels[src + c] * 255))) * 4;
      const o = (y * cols + c) * 4;
      img.data[o] = lut[li]; img.data[o + 1] = lut[li + 1]; img.data[o + 2] = lut[li + 2]; img.data[o + 3] = lut[li + 3];
    }
  }
  ctx.putImageData(img, 0, 0);
};

// One dechirped symbol -> 0..1 per bin: dB above that symbol's mean bin.
// Noise bins stay faint; a chirp's bin stands out by the processing gain.
const dechirpLevels = (power, out, rows, cols, col) => {
  let mean = 0;
  for (let b = 0; b < rows; b += 1) mean += power[b];
  mean = mean / rows || 1e-30;
  for (let b = 0; b < rows; b += 1) {
    const db = 10 * Math.log10(power[b] / mean + 1e-12);
    out[b * cols + col] = Math.max(0, Math.min(1, (db - 5) / 9));
  }
};

// Repaint when the colour scheme changes.
const useSchemeKey = () => {
  const [key, setKey] = useState(0);
  useEffect(() => {
    const mo = new MutationObserver(() => setKey(k => k + 1));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'data-scheme-mode'] });
    return () => mo.disconnect();
  }, []);
  return key;
};

// `levels` may be filled in place; `version` then says when to repaint.
const Grid = ({ levels, rows, cols, label, crisp, plain, version }) => {
  const ref = useRef(null);
  const scheme = useSchemeKey();
  useEffect(() => {
    paintLevels(ref.current, levels, rows, cols, plain);
  }, [levels, rows, cols, plain, scheme, version]);
  return <canvas ref={ref} className={crisp ? 'cm-canvas cm-canvas--crisp' : 'cm-canvas'} role="img" aria-label={label} />;
};

// ── The frame, drawn chirp by chirp ────────────────────────────────────

const AXIS = 52;
const FRAME_H = 132;

const FrameFigure = ({ trace, profile, total, playing, still }) => {
  const [ref, width] = useWidth(600);
  const headRef = useRef(null);
  const plotW = Math.max(40, width - AXIS);
  const N = 2 ** profile.sf;
  const units = trace.reduce((a, s) => a + s.length, 0);
  const [lo, hi] = bandOf(profile);
  const top = 6;
  const bottom = FRAME_H - 20;
  const y = (f) => bottom - f * (bottom - top);

  const paths = useMemo(() => {
    const d = Object.fromEntries(PARTS.map(([k]) => [k, '']));
    const px = plotW / units;
    let at = 0;
    for (const s of trace) {
      const x0 = AXIS + at * px;
      const w = s.length * px;
      const yy = (f) => (bottom - f * (bottom - top)).toFixed(1);
      if (s.down) {
        d[s.part] += `M${x0.toFixed(1)} ${yy(1)}L${(x0 + w).toFixed(1)} ${yy(1 - s.length)}`;
      } else {
        const f0 = s.value / N;
        const xw = x0 + (1 - f0) * w;
        d[s.part] += `M${x0.toFixed(1)} ${yy(f0)}L${xw.toFixed(1)} ${yy(1)}`;
        if (f0 > 0) d[s.part] += `M${xw.toFixed(1)} ${yy(0)}L${(x0 + w).toFixed(1)} ${yy(f0)}`;
      }
      at += s.length;
    }
    return d;
  }, [trace, plotW, units, N, bottom]);

  // The play-head follows the audio clock; no animation under reduced motion.
  useEffect(() => {
    const head = headRef.current;
    if (!head) return undefined;
    if (!playing || still) { head.style.opacity = '0'; return undefined; }
    let frame = 0;
    const tick = () => {
      const frac = (playing.ctx.currentTime - playing.t0) / playing.duration;
      head.style.opacity = frac >= 0 && frac <= 1 ? '1' : '0';
      head.style.transform = `translateX(${(AXIS + Math.max(0, Math.min(1, frac)) * plotW).toFixed(1)}px)`;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); head.style.opacity = '0'; };
  }, [playing, still, plotW]);

  return (
    <figure className="sys-chart cm-frame" ref={ref}>
      <svg width={width} height={FRAME_H} role="img"
        aria-label={`The frame as ${trace.length} chirps over ${seconds(total)}: frequency against time`}>
        <line className="sys-grid" x1={AXIS} x2={width} y1={y(0) + 0.5} y2={y(0) + 0.5} />
        <line className="sys-grid" x1={AXIS} x2={width} y1={y(1) - 0.5} y2={y(1) - 0.5} />
        <text className="sys-axis" x={AXIS - 8} y={y(1) + 4} textAnchor="end">{(hi / 1000).toFixed(1)}</text>
        <text className="sys-axis" x={AXIS - 8} y={y(0)} textAnchor="end">{(lo / 1000).toFixed(1)}</text>
        <text className="sys-axis" x={AXIS - 8} y={(y(0) + y(1)) / 2 + 3} textAnchor="end">kHz</text>
        {PARTS.map(([k]) => <path key={k} className={`cm-chirp cm-chirp--${k}`} d={paths[k]} />)}
        <text className="sys-axis" x={AXIS} y={FRAME_H - 2}>0</text>
        <text className="sys-axis" x={width} y={FRAME_H - 2} textAnchor="end">{seconds(total)}</text>
        <line ref={headRef} className="cm-head" x1="0" x2="0" y1={top - 4} y2={bottom + 2} />
      </svg>
      <ul className="cm-legend">
        {PARTS.map(([k, name]) => <li key={k}><i className={`cm-key cm-key--${k}`} aria-hidden="true" />{name}</li>)}
      </ul>
    </figure>
  );
};

// ── In-page loopback ───────────────────────────────────────────────────

const runLoopback = (bytes, profile, snrDb, echo) => {
  const frame = encodeFrame(bytes, { profile, sampleRate: LOOP_RATE });
  const { samples } = simulateChannel(frame, { sampleRate: LOOP_RATE, bw: profile.bw, snrDb, echo });
  const truth = symbolTrace(bytes, profile).filter(s => s.part === 'header' || s.part === 'payload').map(s => s.value);
  const rows = 2 ** profile.sf;
  const cols = truth.length;
  const dechirp = new Float32Array(rows * cols);
  let decoded = null;
  const rx = createReceiver({
    profile,
    sampleRate: LOOP_RATE,
    onFrame: (f) => { if (!decoded || f.crcOk) decoded = f; },
    onSymbol: (s) => { if (!decoded && s.index < cols) dechirpLevels(s.power, dechirp, rows, cols, s.index); },
  });
  rx.push(samples);

  // The received sound, on a fixed scale set by the clean frame so noise shows as noise.
  const [lo, hi] = bandOf(profile);
  const opts = { sampleRate: LOOP_RATE, fMin: lo - profile.bw * 0.2, fMax: hi + profile.bw * 0.2, columns: 420 };
  const heard = spectrogram(samples, opts);
  const clean = spectrogram(frame, opts);
  let ref = 0;
  for (let i = 0; i < clean.data.length; i += 1) if (clean.data[i] > ref) ref = clean.data[i];
  const levels = new Float32Array(heard.data.length);
  for (let i = 0; i < levels.length; i += 1) {
    levels[i] = Math.max(0, Math.min(1, (10 * Math.log10(heard.data[i] / ref + 1e-12) + 20) / 28));
  }
  let wrong = null;
  if (decoded) wrong = decoded.symbols.reduce((a, s, i) => a + (s !== truth[i] ? 1 : 0), 0);
  return {
    heard: { levels, rows: heard.rows, cols: heard.cols },
    dechirp: { levels: dechirp, rows, cols },
    frame: decoded,
    sent: bytesToText(bytes),
    wrong,
    total: cols,
    snrDb,
    echo,
    seconds: samples.length / LOOP_RATE,
  };
};

const Loopback = ({ bytes, profile }) => {
  const [snr, setSnr] = useState(-6);
  const [echo, setEcho] = useState(false);
  const [armed, setArmed] = useState(false);
  const [result, setResult] = useState(null);
  const input = useDebounced(`${snr}|${echo ? 1 : 0}|${profile.key}|${Array.from(bytes).join(',')}`, 140);

  // After the first press, changing the noise, the echo or the message decodes again.
  useEffect(() => {
    if (!armed) return undefined;
    const id = setTimeout(() => setResult(runLoopback(bytes, profile, snr, echo)), 0);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `input` is the debounced digest of bytes, profile, snr and echo
  }, [armed, input]);

  const f = result?.frame;
  const [lo, hi] = bandOf(profile);
  return (
    <Section title="Decode in the page">
      <Note>No speaker or microphone: the same samples go straight to the receiver, with simulated white noise added.</Note>
      <div className="cm-controls">
        <label className="cm-slider">
          <span className="label">Signal to noise</span>
          <input type="range" min={-14} max={12} step={1} value={snr} onChange={e => setSnr(Number(e.target.value))}
            aria-valuetext={signed(snr)} />
          <output>{signed(snr)}</output>
        </label>
        <label className="sys-check">
          <input type="checkbox" checked={echo} onChange={e => setEcho(e.target.checked)} />
          Add a room echo
        </label>
        <button type="button" className="btn" onClick={() => { setArmed(true); setResult(runLoopback(bytes, profile, snr, echo)); }}>
          Decode
        </button>
      </div>

      {result && (
        <>
          <figure className="sys-chart cm-fig">
            <div className="cm-plot cm-plot--heard">
              <Grid levels={result.heard.levels} rows={result.heard.rows} cols={result.heard.cols} plain
                label={`Spectrogram of the received sound at ${signed(result.snrDb)}`} />
            </div>
            <figcaption className="sys-chart-cap">The sound as received, {kHz(lo)} to {kHz(hi)} over {result.seconds.toFixed(1)} s</figcaption>
          </figure>
          <figure className="sys-chart cm-fig">
            <div className="cm-plot cm-plot--dechirp">
              <Grid levels={result.dechirp.levels} rows={result.dechirp.rows} cols={result.dechirp.cols} crisp
                label="The same sound after dechirping, one column per symbol" />
            </div>
            <figcaption className="sys-chart-cap">After dechirping: one column per symbol, each chirp gathered into one of {result.dechirp.rows} bins</figcaption>
          </figure>
          <Rows className="cm-result">
            <Row label="Decoded" note={f && !f.crcOk ? 'The checksum did not match, so the bytes are not shown.' : !f ? 'The receiver did not find the frame in the noise.' : null}>
              <span className={f?.crcOk ? 'cm-text' : 'cm-text sys-bad'} data-testid="cm-loop-text">
                {f?.crcOk ? f.text : f ? 'Failed frame' : 'Nothing'}
              </span>
            </Row>
            <Row label="Checksum">{f ? (f.crcOk ? 'CRC-16 matches' : 'CRC-16 does not match') : 'Not yet'}</Row>
            <Row label="Measured by the receiver">{f ? `${signed(Number(f.snrEstimate.toFixed(1)))} signal to noise` : 'Not yet'}</Row>
            <Row label="Symbols read wrong">{f ? `${result.wrong} of ${result.total}, before error correction` : 'Not yet'}</Row>
          </Rows>
        </>
      )}
    </Section>
  );
};

// ── Microphone ─────────────────────────────────────────────────────────

const MAX_MESSAGES = 12;
const HEADER_COLS = 8;
const QUIET_MS = 500;         // a state must hold this long before it is shown

const Listener = ({ profile, live }) => {
  const [status, setStatus] = useState('off');      // off | starting | on | error
  const [error, setError] = useState(null);
  const [note, setNote] = useState(null);
  const [info, setInfo] = useState(null);
  const [receiving, setReceiving] = useState(false);
  const [messages, setMessages] = useState([]);
  const [live_, setLive] = useState(null);          // { levels, rows, cols } of the frame being drawn
  const [version, setVersion] = useState(0);
  const mic = useRef(null);
  const token = useRef(0);
  const quiet = useRef(0);
  const grid = useRef(null);
  const supported = micSupported();

  const stop = useCallback((why) => {
    token.current += 1;
    clearTimeout(quiet.current);
    mic.current?.stop();
    mic.current = null;
    setReceiving(false);
    setStatus(s => (s === 'error' ? s : 'off'));
    if (why) setNote(why);
  }, []);

  const start = async () => {
    const mine = ++token.current;
    setStatus('starting');
    setError(null);
    setNote(null);
    let rx = null;
    let handle = null;
    try {
      handle = await openMic({
        onSamples: (chunk) => rx?.push(chunk),
        onEnded: () => { if (mine === token.current) stop('The microphone was disconnected.'); },
      });
    } catch (e) {
      if (mine !== token.current) return;
      setStatus('error');
      setError(MIC_ERRORS[e?.name] || 'The microphone could not be opened.');
      return;
    }
    if (!handle) return;
    if (mine !== token.current) { handle.stop(); return; }
    let id = 0;
    const rows0 = 2 ** profile.sf;
    const s0 = { rows: rows0, head: new Float32Array(rows0 * HEADER_COLS) };
    try {
      rx = createReceiver({
        profile,
        sampleRate: handle.sampleRate,
        onState: (state, info2) => {
          // 'preamble' alone can be a false trigger on room noise, so only a
          // found header counts, and only once it has held for a moment.
          clearTimeout(quiet.current);
          if (state === 'header') {
            grid.current = null;
            quiet.current = setTimeout(() => setReceiving(true), QUIET_MS);
          } else if (state === 'payload') {
            // The header says how long the frame is: size the picture to it.
            const rows = s0.rows;
            const cols = HEADER_COLS + info2.symbols;
            const levels = new Float32Array(rows * cols);
            for (let c = 0; c < HEADER_COLS; c += 1) {
              for (let r = 0; r < rows; r += 1) levels[r * cols + c] = s0.head[r * HEADER_COLS + c];
            }
            grid.current = { levels, rows, cols };
            setLive(grid.current);
            setVersion(v => v + 1);
          } else if (state === 'searching') {
            quiet.current = setTimeout(() => setReceiving(false), QUIET_MS);
          }
        },
        onSymbol: (s) => {
          if (s.part === 'header') {
            if (s.index < HEADER_COLS) dechirpLevels(s.power, s0.head, s0.rows, HEADER_COLS, s.index);
            return;
          }
          const g = grid.current;
          if (!g || s.index >= g.cols) return;
          dechirpLevels(s.power, g.levels, g.rows, g.cols, s.index);
          if (s.index % 4 === 3) setVersion(v => v + 1);
        },
        onFrame: (f) => {
          id += 1;
          setVersion(v => v + 1);
          setMessages(list => [{ id, at: new Date(), ok: f.crcOk, text: f.text, snr: f.snrEstimate }, ...list].slice(0, MAX_MESSAGES));
        },
      });
    } catch {
      handle.stop();
      setStatus('error');
      setError(`This band needs a higher sample rate than the microphone gives (${(handle.sampleRate / 1000).toFixed(1)} kHz).`);
      return;
    }
    mic.current = handle;
    setInfo(handle);
    setStatus('on');
    if (handle.tookOverListen) setNote('Listen was switched off: one tool uses the microphone at a time.');
  };

  // Full stop when the tab or the window is hidden, and when the tool closes.
  useEffect(() => {
    if (live || !(mic.current || status === 'starting')) return undefined;
    const id = setTimeout(() => stop('Stopped when the tab was hidden.'), 0);
    return () => clearTimeout(id);
  }, [live, status, stop]);
  useEffect(() => {
    // Not left to a re-render: timers are throttled in a hidden tab.
    const onHidden = () => { if (document.visibilityState === 'hidden' && mic.current) stop('Stopped when the tab was hidden.'); };
    document.addEventListener('visibilitychange', onHidden);
    return () => document.removeEventListener('visibilitychange', onHidden);
  }, [stop]);
  useEffect(() => () => { token.current += 1; clearTimeout(quiet.current); mic.current?.stop(); mic.current = null; }, []);

  const on = status === 'on';
  const busy = on || status === 'starting';
  return (
    <Section title="Listen with the microphone">
      <Note>Open this tool on a second device, a phone works, and press Send there. The audio stays in this browser; nothing is recorded or sent.</Note>
      <div className="sys-actions cm-actions">
        {busy
          ? <button type="button" className="btn" onClick={() => stop(null)}>Stop</button>
          : (
            <button type="button" className="btn" onClick={start} disabled={!supported}>
              <Icon name="mic" size={15} />Listen
            </button>
          )}
        <span className="sys-status" role="status" data-testid="cm-mic-status" data-capture={on ? (info.worklet ? 'worklet' : 'script') : undefined}>
          {on && <span className="dot dot--live" aria-hidden="true" />}
          {status === 'starting' ? 'Waiting for the microphone' : on ? (receiving ? 'Receiving a frame' : `Listening at ${(info.sampleRate / 1000).toFixed(1)} kHz`) : 'Off'}
        </span>
      </div>
      {!supported && <Unsupported>This browser cannot open a microphone here. It needs a secure (https) page and Web Audio.</Unsupported>}
      {error && <p className="sys-err" role="alert">{error}</p>}
      {note && <p className="sys-hint">{note}</p>}
      {on && info?.processing && <Note tone="warn">This browser kept its voice processing on, which can remove the chirps. Decoding may struggle.</Note>}

      {(on || messages.length > 0) && (
        <>
          {live_ && (
            <figure className="sys-chart cm-fig">
              <div className="cm-plot cm-plot--dechirp">
                <Grid levels={live_.levels} rows={live_.rows} cols={live_.cols} crisp version={version}
                  label="Dechirped symbols of the last frame received" />
              </div>
              <figcaption className="sys-chart-cap">The last frame after dechirping, one column per symbol</figcaption>
            </figure>
          )}
          <ol className="cm-log" aria-label="Received messages" data-testid="cm-log">
            {messages.length === 0 && <li className="cm-log-empty">Nothing received yet.</li>}
            {messages.map(m => (
              <li key={m.id}>
                <time dateTime={m.at.toISOString()}>{m.at.toLocaleTimeString([], { hour12: false })}</time>
                <span className={m.ok ? 'cm-text' : 'cm-text sys-bad'}>{m.ok ? m.text : 'Failed frame, the checksum did not match'}</span>
                <span className="cm-log-snr">{signed(Number(m.snr.toFixed(0)))}</span>
              </li>
            ))}
          </ol>
        </>
      )}
    </Section>
  );
};

// ── The tool ───────────────────────────────────────────────────────────

const ChirpTool = ({ live, initialText }) => {
  const [text, setText] = useState(() => initialText || 'Hello over the air');
  const [band, setBand] = useState('default');
  const [playing, setPlaying] = useState(null);
  const [playError, setPlayError] = useState(null);
  const still = useMedia('(prefers-reduced-motion: reduce)');
  const audio = useRef(null);
  const source = useRef(null);

  const profile = CHIRP_PROFILES[band];
  const bytes = useMemo(() => textToBytes(text), [text]);
  const trace = useMemo(() => symbolTrace(bytes, profile), [bytes, profile]);
  const total = airtime(bytes.length, profile);

  const stopPlaying = useCallback(() => {
    const src = source.current;
    source.current = null;
    if (src) { src.onended = null; try { src.stop(); } catch { /* not started */ } }
    setPlaying(null);
  }, []);

  // Created on the click, so browsers that need a gesture let it play.
  const send = () => {
    stopPlaying();
    setPlayError(null);
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!audio.current || audio.current.state === 'closed') audio.current = new Ctx();
      const ctx = audio.current;
      ctx.resume().catch(() => {});
      const samples = encodeFrame(bytes, { profile, sampleRate: ctx.sampleRate });
      const buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate);
      buffer.getChannelData(0).set(samples);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.connect(ctx.destination);
      const t0 = ctx.currentTime + 0.08;
      src.onended = () => { if (source.current === src) { source.current = null; setPlaying(null); } };
      src.start(t0);
      source.current = src;
      setPlaying({ ctx, t0, duration: samples.length / ctx.sampleRate, sampleRate: ctx.sampleRate });
    } catch {
      setPlayError('This browser would not start audio playback.');
    }
  };

  // Hidden tab or minimised window: stop the sound; its ended event clears the state.
  useEffect(() => {
    if (live) return;
    try { source.current?.stop(); } catch { /* not started */ }
  }, [live]);
  useEffect(() => () => {
    const src = source.current;
    if (src) { src.onended = null; try { src.stop(); } catch { /* not started */ } }
    audio.current?.close().catch(() => {});
    audio.current = null;
  }, []);

  const onText = (e) => setText(bytesToText(textToBytes(e.target.value)));
  const chirpMs = symbolTime(profile) * 1000;

  return (
    <>
      <ToolHead title="Text to sound">Sends text through the speaker as LoRa-style chirps, the modulation idea behind the SX1278 radio in my mining helmet, played as sound. It is not a LoRa radio.</ToolHead>

      <div className="sys-form sys-form--wide cm-form">
        <Field id="cm-text" label="Message"
          hint={<span data-testid="cm-bytes">{bytes.length} of {MAX_PAYLOAD} bytes</span>}>
          <input id="cm-text" className="input" type="text" value={text} onChange={onText}
            autoComplete="off" spellCheck="false" placeholder="Up to 32 bytes of text" />
        </Field>
        <Field id="cm-band" label="Band">
          <Segmented id="cm-band" label="Band" value={band} options={BANDS} onChange={(k) => { stopPlaying(); setBand(k); }} />
        </Field>
      </div>

      <div className="sys-actions cm-actions">
        {playing
          ? <button type="button" className="btn" onClick={stopPlaying}>Stop</button>
          : <button type="button" className="btn btn--primary" onClick={send}><Icon name="play" size={15} />Send</button>}
        <span className="sys-status" role="status" data-testid="cm-play-status">
          {playing
            ? `Playing at ${(playing.sampleRate / 1000).toFixed(1)} kHz`
            : `${seconds(total)} on air, ${trace.length} chirps of ${chirpMs.toFixed(0)} ms`}
        </span>
      </div>
      {playError && <p className="sys-err" role="alert">{playError}</p>}

      <FrameFigure trace={trace} profile={profile} total={total} playing={playing} still={still} />

      <Loopback bytes={bytes} profile={profile} />
      <Listener key={band} profile={profile} live={live} />
    </>
  );
};

export default ChirpTool;
