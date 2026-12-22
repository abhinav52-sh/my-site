import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  DOWNLOAD_BUDGET_MS, DOWNLOAD_MAX_BYTES, LATENCY_SAMPLES, SpeedTestError, pingOnce, readConnection, runDownload,
} from '../../../utils/tools/speedtest';
import { formatMbps, latencySummary, liveRates, throughput, WARMUP, WINDOW_MS } from '../../../utils/tools/netstats';
import { formatBytes, formatMs } from '../../../utils/tools/format';
import { CopyButton, Note, Row, Rows, Section, ToolHead, Unsupported } from './common';
import { LineTrace, StemPlot } from './charts';
import { useOnline } from './hooks';

const subscribeConnection = (cb) => {
  const c = navigator.connection;
  c?.addEventListener?.('change', cb);
  return () => c?.removeEventListener?.('change', cb);
};
const connectionKey = () => JSON.stringify(readConnection());

const sumBytes = (events) => events.reduce((s, e) => s + e.bytes, 0);
const msNum = (ms) => (ms >= 100 ? ms.toFixed(0) : ms >= 10 ? ms.toFixed(1) : ms.toFixed(2));

const SpeedTest = () => {
  const online = useOnline();
  const conn = JSON.parse(useSyncExternalStore(subscribeConnection, connectionKey));
  const [phase, setPhase] = useState('idle');
  const [samples, setSamples] = useState([]);
  const [progress, setProgress] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const acRef = useRef(null);
  const tickRef = useRef(0);

  useEffect(() => () => {
    acRef.current?.abort();
    clearInterval(tickRef.current);
  }, []);

  const run = async () => {
    acRef.current?.abort();
    const ac = new AbortController();
    acRef.current = ac;
    setError(null); setResult(null); setSamples([]); setProgress(null); setPhase('latency');
    const got = [];
    try {
      for (let i = 0; i < LATENCY_SAMPLES; i += 1) {
        got.push(await pingOnce({ signal: ac.signal }));
        setSamples([...got]);
      }
      if (!got.some(Number.isFinite)) throw new SpeedTestError("This site's server did not answer any of the latency requests.");
      setPhase('download');
      const events = [];
      let t0 = 0;
      const tick = () => {
        const now = performance.now() - t0;
        setProgress({ elapsed: now, bytes: sumBytes(events), rates: liveRates(events, now) });
      };
      const { end } = await runDownload({
        signal: ac.signal, events,
        onStart: (t) => { t0 = t; clearInterval(tickRef.current); tickRef.current = setInterval(tick, 200); },
      });
      clearInterval(tickRef.current);
      const tp = throughput(events, end);
      setProgress({ elapsed: end, bytes: tp.totalBytes, rates: liveRates(events, end) });
      setResult({ latency: latencySummary(got), tp, at: new Date(), host: window.location.host });
      setPhase('done');
    } catch (e) {
      clearInterval(tickRef.current);
      if (ac.signal.aborted) { if (acRef.current === ac) setPhase('stopped'); return; }
      setError(e instanceof SpeedTestError ? e.message : `Could not reach this site's server (${e?.message || 'network error'}).`);
      setPhase('failed');
    }
  };

  const stop = () => acRef.current?.abort();
  const running = phase === 'latency' || phase === 'download';
  const lat = result?.latency || (samples.length ? latencySummary(samples) : null);
  const tp = result?.tp;
  const mbpsText = tp ? formatMbps(tp.mbps) : null;
  const share = phase === 'download' && progress
    ? Math.min(1, Math.max(progress.elapsed / DOWNLOAD_BUDGET_MS, progress.bytes / DOWNLOAD_MAX_BYTES))
    : phase === 'latency' ? samples.length / LATENCY_SAMPLES * 0.08 : 0;

  const status = {
    idle: online ? 'Ready' : 'Offline',
    latency: `Measuring latency, ${samples.length}/${LATENCY_SAMPLES}`,
    download: `Downloading, ${progress ? `${(progress.elapsed / 1000).toFixed(1)} s, ${formatBytes(progress.bytes)}` : 'starting'}`,
    done: 'Done',
    failed: 'Failed',
    stopped: 'Stopped',
  }[phase];

  const summary = result && [
    `Download ${mbpsText ?? 'unresolved'} Mbit/s${tp.resolved ? '' : ' (too fast to resolve)'}`,
    `latency ${lat.median !== null ? formatMs(lat.median) : 'n/a'} median of ${lat.received}`,
    `jitter ${lat.jitter !== null ? formatMs(lat.jitter) : 'n/a'}`,
    `${formatBytes(tp.totalBytes)} in ${(tp.durationMs / 1000).toFixed(1)} s`,
    `to ${result.host}, ${result.at.toISOString()}`,
  ].join(', ');

  const liveFig = phase === 'download' && progress?.rates.length ? formatMbps(progress.rates[progress.rates.length - 1]) : null;
  const downloadFig = liveFig ?? mbpsText;
  let downloadNote = null;
  if (tp) {
    downloadNote = tp.resolved
      ? `Median of ${tp.rates.length} windows of ${WINDOW_MS} ms, after ignoring the first ${Math.round(WARMUP * 100)}% as warm-up.`
      : `Faster than this test can resolve: ${formatBytes(tp.totalBytes)} arrived in ${formatMs(tp.durationMs)}, too quickly to split into ${WINDOW_MS} ms windows. ${mbpsText ? 'The figure is total bytes over total time, so treat it as rough.' : ''}`;
  }

  return (
    <>
      <ToolHead title="Speed test">
        Downloads a file from this site's server several times and times it. It measures your link to this host, not your ISP's headline speed.
      </ToolHead>

      <div className="sys-actions">
        {running
          ? <button type="button" className="btn" onClick={stop}>Stop</button>
          : <button type="button" className="btn btn--primary" onClick={run} disabled={!online}>{phase === 'idle' ? 'Run test' : phase === 'failed' ? 'Retry' : 'Run again'}</button>}
        <span className="sys-status" role="status">
          {running && <span className="dot dot--live" aria-hidden="true" />}{status}
        </span>
        {result && <CopyButton value={summary} label="Copy result" />}
      </div>
      {running && (
        <div className="sys-bar" role="progressbar" aria-label="Test progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(share * 100)}>
          <i style={{ width: `${share * 100}%` }} />
        </div>
      )}
      {!online && <Unsupported>This browser reports no network connection, so there is nothing to measure.</Unsupported>}
      {phase === 'failed' && <p className="sys-err" role="alert">{error}</p>}
      {phase === 'stopped' && <Note>Stopped before the test finished. Nothing was recorded.</Note>}

      {(phase !== 'idle' || result) && (phase !== 'failed' || samples.length > 0) && (
      <Section title="Measured">
        <Rows>
          <Row label="Download" big unit={downloadFig ? 'Mbit/s' : null} note={downloadNote}>{downloadFig ?? 'Not yet'}</Row>
          <Row label="Latency" big unit={lat?.median !== null && lat ? 'ms' : null}
            note={lat && lat.received ? `Median of ${lat.received} round trips for a 2-byte file${lat.lost ? `; ${lat.lost} got no answer within 3 s` : ''}.` : null}>
            {lat?.median !== null && lat ? msNum(lat.median) : 'Not yet'}
          </Row>
          <Row label="Minimum">{lat?.min !== null && lat ? formatMs(lat.min) : 'Not yet'}</Row>
          <Row label="Jitter" note={lat?.jitter !== null && lat ? 'Mean change between consecutive round trips.' : null}>{lat?.jitter !== null && lat ? formatMs(lat.jitter) : 'Not yet'}</Row>
          <Row label="Transferred">{tp ? formatBytes(tp.totalBytes) : progress ? formatBytes(progress.bytes) : 'Not yet'}</Row>
          <Row label="Duration" note={tp?.resolved ? `${(tp.measuredMs / 1000).toFixed(2)} s of it counted.` : null}>{tp ? `${(tp.durationMs / 1000).toFixed(2)} s` : 'Not yet'}</Row>
        </Rows>
        {samples.length > 0 && (
          <StemPlot samples={samples} slots={LATENCY_SAMPLES} label={`Latency samples in milliseconds: ${samples.map(s => (Number.isFinite(s) ? s.toFixed(1) : 'lost')).join(', ')}`}
            caption="Round trips, in order" />
        )}
        {progress?.rates.length > 1 && (
          <LineTrace values={progress.rates} slots={DOWNLOAD_BUDGET_MS / WINDOW_MS} unit="Mb/s"
            label="Download rate per 250 millisecond window" caption={`Download rate per ${WINDOW_MS} ms window`} />
        )}
      </Section>
      )}
      <Note>Upload is not measured because this static site has no server endpoint to receive data.</Note>

      <Section title="Browser estimate">
        {conn ? (
          <>
            <Rows>
              <Row label="Effective type">{conn.effectiveType || 'Not reported'}</Row>
              <Row label="Downlink" unit={conn.downlink !== undefined ? 'Mbit/s' : null}>{conn.downlink ?? 'Not reported'}</Row>
              <Row label="Round trip" unit={conn.rtt !== undefined ? 'ms' : null}>{conn.rtt ?? 'Not reported'}</Row>
              <Row label="Data saver">{conn.saveData ? 'On' : 'Off'}</Row>
            </Rows>
            <Note>The browser's own rounded guess from recent traffic (Network Information API). It is not measured by this test.</Note>
          </>
        ) : <Unsupported>This browser does not share a connection estimate.</Unsupported>}
      </Section>
    </>
  );
};

export default SpeedTest;
