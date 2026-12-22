import React, { useEffect, useRef, useState } from 'react';
import Icon from '../../Icon';
import { useOS } from '../../../context/OSContext';
import { FFT_SIZE, getAnalyser, micSupported, start, stop } from '../../../utils/tools/listen';
import { setWallpaperListen, useListen } from '../../../utils/tools/listenStore';
import { axisTicks, axisTop, F_MIN, findPeak, formatHz, fracOf, noteOf, rmsDb, tickLabel } from '../../../utils/tools/spectrum';
import { Note, Row, Rows, Section, ToolHead, Unsupported } from './common';
import { useMedia, useWidth } from './hooks';
import { createWaterfall } from './waterfall';
import './listen.css';

const SPEED = 60;          // px/s
const SPEED_SLOW = 8;      // px/s under reduced motion
const NOISE_FLOOR = -78;   // dB; a peak below this is not reported
const READ_MS = 125;

const AXIS_W = 44;

const STATUS = {
  off: 'Off',
  starting: 'Waiting for the microphone',
  on: 'Listening',
  denied: 'Blocked',
  error: 'Stopped',
  unsupported: 'Not available',
};
const REASON = {
  hidden: 'Stopped when the tab was hidden',
  ended: 'The microphone was disconnected',
};

const Waterfall = ({ running, slow, sampleRate, idle }) => {
  const canvasRef = useRef(null);
  const fall = useRef(null);
  const [boxRef, width] = useWidth(600);
  const top = axisTop(sampleRate || 48000);
  const ticks = axisTicks(F_MIN, top);
  const speed = slow ? SPEED_SLOW : SPEED;
  const span = Math.max(1, Math.round((width - AXIS_W) / speed));

  useEffect(() => {
    fall.current = createWaterfall(canvasRef.current, { pxPerSec: SPEED, scale: Math.min(1.5, window.devicePixelRatio || 1), gain: 1 });
    return () => { fall.current?.dispose(); fall.current = null; };
  }, []);
  useEffect(() => { fall.current?.setSpeed(speed); }, [speed]);
  useEffect(() => { fall.current?.setRunning(running); }, [running]);

  return (
    <figure className="sys-chart ls-fig" ref={boxRef}>
      <div className="ls-plot">
        <svg className="ls-axis" aria-hidden="true">
          {ticks.map(({ f, major }) => {
            const y = `${(1 - fracOf(f, F_MIN, top)) * 100}%`;
            return (
              <g key={f}>
                <line className={major ? 'sys-grid ls-tick-major' : 'sys-grid'} x1={AXIS_W - (major ? 8 : 4)} x2={AXIS_W} y1={y} y2={y} />
                {(major || width >= 480) && (
                  <text className="sys-axis" x={AXIS_W - 12} y={y} textAnchor="end" dominantBaseline="middle">{tickLabel(f)}</text>
                )}
              </g>
            );
          })}
        </svg>
        <div className="ls-field">
          <svg className="ls-grid" aria-hidden="true">
            {ticks.filter(t => t.major).map(({ f }) => {
              const y = `${(1 - fracOf(f, F_MIN, top)) * 100}%`;
              return <line key={f} className="sys-grid" x1="0" x2="100%" y1={y} y2={y} />;
            })}
          </svg>
          <canvas ref={canvasRef} className="ls-canvas" role="img"
            aria-label="Live waterfall of the microphone: time left to right, frequency bottom to top" />
          {idle && <p className="ls-idle">{idle}</p>}
        </div>
      </div>
      <figcaption className="sys-chart-cap">Hz on a log scale, the last {span} s with the newest on the right</figcaption>
    </figure>
  );
};

const ListenTool = ({ live }) => {
  const listen = useListen();
  const { isMobile } = useOS();
  const slow = useMedia('(prefers-reduced-motion: reduce)');
  const [reading, setReading] = useState(null);
  const on = listen.status === 'on';
  const supported = micSupported();

  useEffect(() => {
    if (!on || !live) return undefined;
    const analyser = getAnalyser();
    if (!analyser) return undefined;
    const db = new Float32Array(analyser.frequencyBinCount);
    const wave = new Float32Array(analyser.fftSize);
    const id = setInterval(() => {
      analyser.getFloatFrequencyData(db);
      analyser.getFloatTimeDomainData(wave);
      const sr = analyser.context.sampleRate;
      setReading({ peak: findPeak(db, sr, analyser.fftSize), rms: rmsDb(wave) });
    }, READ_MS);
    return () => clearInterval(id);
  }, [on, live]);

  const sampleRate = listen.sampleRate;
  const peak = on && reading?.peak && reading.peak.db > NOISE_FLOOR ? reading.peak : null;
  const note = peak ? noteOf(peak.hz) : null;
  const rms = on && reading && Number.isFinite(reading.rms) ? reading.rms : null;

  const statusText = listen.status === 'off' && REASON[listen.reason] ? REASON[listen.reason] : STATUS[listen.status];
  const idle = on ? null : 'Whistle and a line climbs as the pitch rises. A clap draws a stripe across every frequency.';

  return (
    <>
      <ToolHead title="See sound">Draws the sound around you as moving colour here, and with the dots behind the desktop. The audio stays in this browser; nothing is recorded or sent.</ToolHead>
      <div className="sys-actions">
        {on || listen.status === 'starting'
          ? <button type="button" className="btn" onClick={() => stop('stopped')}>Stop</button>
          : (
            <button type="button" className="btn btn--primary" onClick={() => { start(); }} disabled={!supported}>
              <Icon name="mic" size={15} />Start listening
            </button>
          )}
        <span className="sys-status" role="status">
          {on && <span className="dot dot--live" aria-hidden="true" />}
          {statusText}
        </span>
      </div>

      {!supported && <Unsupported>This browser cannot open a microphone here. It needs a secure (https) page and Web Audio.</Unsupported>}
      {listen.status === 'denied' && <Unsupported>Microphone access is blocked for this site. Allow it in the site settings next to the address bar, then press Start again.</Unsupported>}
      {listen.status === 'error' && listen.reason && <p className="sys-err" role="alert">{listen.reason}</p>}

      <Waterfall running={on && live} slow={slow} sampleRate={sampleRate} idle={idle} />

      {!isMobile && (
        <label className="sys-check ls-wall">
          <input type="checkbox" checked={listen.wallpaper} onChange={e => setWallpaperListen(e.target.checked)} />
          Also draw it behind the desktop
        </label>
      )}

      <Section title="Right now">
        <Rows>
          <Row label="Loudest frequency" big unit={peak ? formatHz(peak.hz).split(' ')[1] : null}
            note={on && !peak ? 'Nothing stands above the noise floor' : null}>
            {peak ? formatHz(peak.hz).split(' ')[0] : 'Not yet'}
          </Row>
          <Row label="Its level">{peak ? `${peak.db.toFixed(0)} dB` : 'Not yet'}</Row>
          <Row label="Nearest note">{note ? `${note.name} ${note.cents >= 0 ? '+' : ''}${note.cents} cents` : 'Not yet'}</Row>
          <Row label="Input level">{rms !== null ? `${rms.toFixed(1)} dBFS` : 'Not yet'}</Row>
          <Row label="Resolution">{sampleRate ? `${(sampleRate / FFT_SIZE).toFixed(1)} Hz per bin, ${FFT_SIZE}-point FFT at ${(sampleRate / 1000).toFixed(1)} kHz` : 'Not yet'}</Row>
        </Rows>
        <Note>Echo cancellation, noise suppression and automatic gain are off, so you see what the microphone hears. It switches off when you press Stop or hide this tab.</Note>
      </Section>
    </>
  );
};

export default ListenTool;
