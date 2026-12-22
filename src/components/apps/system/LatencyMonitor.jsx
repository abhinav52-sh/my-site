import React, { useEffect, useState } from 'react';
import { PING_URL, SpeedTestError, pingOnce } from '../../../utils/tools/speedtest';
import { latencySummary } from '../../../utils/tools/netstats';
import { formatMs } from '../../../utils/tools/format';
import { CopyButton, Note, Row, Rows, Section, ToolHead, Unsupported } from './common';
import { StemPlot } from './charts';
import { useOnline } from './hooks';

const WINDOW = 60;
const PERIOD_MS = 1000;
const TIMEOUT_MS = 2000;

const LatencyMonitor = ({ live }) => {
  const online = useOnline();
  const [running, setRunning] = useState(false);
  const [samples, setSamples] = useState([]);
  const [error, setError] = useState(null);
  const active = running && live;

  useEffect(() => {
    if (!active) return undefined;
    const ac = new AbortController();
    let timer = 0;
    const loop = async () => {
      const started = performance.now();
      try {
        const ms = await pingOnce({ signal: ac.signal, timeoutMs: TIMEOUT_MS });
        if (ac.signal.aborted) return;
        setSamples(s => [...s, ms].slice(-WINDOW));
      } catch (e) {
        if (ac.signal.aborted) return;
        setError(e instanceof SpeedTestError ? e.message : 'The monitor stopped after an unexpected error.');
        setRunning(false);
        return;
      }
      timer = setTimeout(loop, Math.max(0, PERIOD_MS - (performance.now() - started)));
    };
    loop();
    return () => { ac.abort(); clearTimeout(timer); };
  }, [active]);

  const start = () => { setError(null); setRunning(true); };
  const s = latencySummary(samples);
  const text = samples.length
    ? `Latency to ${window.location.host}: min ${formatMs(s.min)}, median ${formatMs(s.median)}, max ${formatMs(s.max)}, loss ${(s.loss * 100).toFixed(1)}% over ${s.count} samples`
    : '';

  return (
    <>
      <ToolHead title="Latency">Requests a 2-byte file from this site once a second and plots each round trip, so you can watch a connection change over time.</ToolHead>
      <div className="sys-actions">
        {running
          ? <button type="button" className="btn" onClick={() => setRunning(false)}>Stop</button>
          : <button type="button" className="btn btn--primary" onClick={start} disabled={!online}>{samples.length ? 'Resume' : 'Start'}</button>}
        {!running && samples.length > 0 && <button type="button" className="btn btn--quiet" onClick={() => setSamples([])}>Clear</button>}
        <span className="sys-status" role="status">
          {active && <span className="dot dot--live" aria-hidden="true" />}
          {active ? `Pinging ${PING_URL}` : running ? 'Paused while hidden' : 'Off'}
        </span>
        {samples.length > 0 && <CopyButton value={text} label="Copy summary" />}
      </div>
      {!online && <Unsupported>This browser reports no network connection.</Unsupported>}
      {error && <p className="sys-err" role="alert">{error}</p>}

      <StemPlot samples={samples} slots={WINDOW}
        label={samples.length ? `Last ${samples.length} round trips. ${text}` : 'No samples yet'}
        caption={`Last ${WINDOW} round trips, newest on the right. Red ticks are requests with no answer within ${TIMEOUT_MS / 1000} s.`} />

      <Section title={`${s.count} sample${s.count === 1 ? '' : 's'}`}>
        <Rows>
          <Row label="Median" big unit={s.median !== null ? 'ms' : null}>{s.median !== null ? s.median.toFixed(1) : 'Not yet'}</Row>
          <Row label="Minimum">{formatMs(s.min)}</Row>
          <Row label="Maximum">{formatMs(s.max)}</Row>
          <Row label="Loss">{s.count ? `${(s.loss * 100).toFixed(1)}% (${s.lost} of ${s.count})` : 'Not yet'}</Row>
        </Rows>
        <Note>It stops pinging while this window is minimised or the tab is hidden, and when you leave this tool.</Note>
      </Section>
    </>
  );
};

export default LatencyMonitor;
