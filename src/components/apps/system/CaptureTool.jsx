import React, { useEffect, useState } from 'react';
import { buildRows, milestones, SOURCE_LABEL, totals } from '../../../utils/tools/capture';
import { formatBytes, formatMs } from '../../../utils/tools/format';
import { Note, Segmented, Section, ToolHead, Unsupported } from './common';
import { useWidth } from './hooks';
import './capture.css';

const FLUSH_MS = 250;
const PAGE = 80;

const supported = typeof performance !== 'undefined' && typeof performance.getEntriesByType === 'function';

const readAll = () => {
  const nav = performance.getEntriesByType('navigation')[0] || null;
  const res = performance.getEntriesByType('resource');
  return { nav, rows: buildRows(nav, res, window.location.origin) };
};

const timeLabel = (ms) => (ms >= 1000 ? `${(ms / 1000).toFixed(ms >= 10000 ? 0 : 1)} s` : `${Math.round(ms)} ms`);

// Every request as one thin line, from its start to its last byte, with the
// page's DOM-ready and load moments as vertical marks. Requests that start
// after `end` are left out (the caller says how many).
const Overview = ({ rows, marks, end }) => {
  const [ref, width] = useWidth();
  const right = width - 1;
  const inRange = rows.filter(r => r.start <= end);
  const lane = Math.max(0.35, Math.min(3, 120 / Math.max(1, inRange.length)));
  const x = (ms) => right * Math.min(1, end > 0 ? ms / end : 0);
  // Mark labels sit on one line unless two would collide.
  const placed = marks.filter(m => m.at <= end).map((m, i, all) => ({
    ...m, row: i > 0 && x(m.at) - x(all[i - 1].at) < 84 ? 1 : 0,
  }));
  const top = placed.some(m => m.row) ? 32 : 18;
  const height = Math.round(top + inRange.length * lane + 22);
  return (
    <figure className="sys-chart cp-ov" ref={ref}>
      <svg width={width} height={height} role="img"
        aria-label={`${inRange.length} requests over ${timeLabel(end)}`}>
        {placed.map(m => (
          <g key={m.key}>
            <line className="cp-mark" x1={Math.round(x(m.at)) + 0.5} x2={Math.round(x(m.at)) + 0.5} y1={m.row ? 24 : 14} y2={height - 18} />
            <text className="sys-axis" x={x(m.at) + (x(m.at) > width - 70 ? -4 : 4)} y={m.row ? 22 : 8}
              textAnchor={x(m.at) > width - 70 ? 'end' : 'start'}>{m.label}</text>
          </g>
        ))}
        {inRange.map((r, i) => (
          <line key={r.id} className={`cp-ov-bar cp-ov-bar--${r.source}`}
            x1={x(r.start)} x2={Math.max(x(r.start) + 1.5, x(r.end))}
            y1={top + i * lane + lane / 2} y2={top + i * lane + lane / 2}
            strokeWidth={Math.max(1, lane - (lane > 1.5 ? 0.5 : 0))} />
        ))}
        <line className="sys-grid" x1={0} x2={width} y1={height - 16.5} y2={height - 16.5} />
        <text className="sys-axis" x={0} y={height - 2}>0</text>
        <text className="sys-axis" x={width / 2} y={height - 2} textAnchor="middle">{timeLabel(end / 2)}</text>
        <text className="sys-axis" x={width} y={height - 2} textAnchor="end">{timeLabel(end)}</text>
      </svg>
    </figure>
  );
};

const transferText = (r) => {
  if (r.source === 'hidden') return 'hidden';
  if (r.source === 'cache') return 'cache';
  if (r.source === 'worker') return r.transfer > 0 ? formatBytes(r.transfer) : 'worker';
  return formatBytes(r.transfer);
};

const Entry = ({ r, end }) => {
  const [open, setOpen] = useState(false);
  const left = end > 0 ? Math.min(99, (r.start / end) * 100) : 0;
  const w = end > 0 ? Math.min(100 - left, (r.duration / end) * 100) : 0;
  return (
    <li className="cp-entry" data-source={r.source}>
      <button type="button" className="cp-row" aria-expanded={open} onClick={() => setOpen(o => !o)}>
        <span className="cp-path" title={r.url}>{r.path}</span>
        <span className="cp-kind">{r.kind}</span>
        <span className="cp-num cp-xfer">{transferText(r)}</span>
        <span className="cp-num cp-size">{r.source === 'hidden' ? 'hidden' : r.source === 'revalidated' && !r.decoded ? 'no body' : formatBytes(r.decoded)}</span>
        <span className="cp-num cp-time">{formatMs(r.duration)}</span>
        <span className="cp-bar" aria-hidden="true"><i style={{ left: `${left}%`, width: `max(2px, ${w}%)` }} /></span>
      </button>
      {open && (
        <dl className="cp-detail">
          <div><dt className="label">Address</dt><dd>{r.url}</dd></div>
          <div><dt className="label">Answered by</dt><dd>{SOURCE_LABEL[r.source]}</dd></div>
          <div><dt className="label">Started</dt><dd>{formatMs(r.start)}</dd></div>
          <div><dt className="label">Finished</dt><dd>{formatMs(r.end)}</dd></div>
          {r.protocol && <div><dt className="label">Protocol</dt><dd>{r.protocol}</dd></div>}
          {r.status && <div><dt className="label">Status</dt><dd>{r.status}</dd></div>}
        </dl>
      )}
    </li>
  );
};

const CaptureTool = ({ live }) => {
  const [data, setData] = useState(() => (supported ? readAll() : { nav: null, rows: [] }));
  const [filter, setFilter] = useState('all');
  const [limit, setLimit] = useState(PAGE);
  const [full, setFull] = useState(false);
  const [range, setRange] = useState('load');

  useEffect(() => {
    if (!supported || !live) return undefined;
    let timer = 0;
    const flush = () => { timer = 0; setData(readAll()); };
    const schedule = () => { if (!timer) timer = setTimeout(flush, FLUSH_MS); };
    schedule();
    const onFull = () => { setFull(true); schedule(); };
    performance.addEventListener?.('resourcetimingbufferfull', onFull);
    let po = null;
    if (typeof PerformanceObserver !== 'undefined') {
      po = new PerformanceObserver(schedule);
      try { po.observe({ type: 'resource', buffered: false }); } catch { po = null; }
      try { po?.observe({ type: 'navigation', buffered: false }); } catch { /* resource is enough */ }
    }
    return () => {
      clearTimeout(timer);
      po?.disconnect();
      performance.removeEventListener?.('resourcetimingbufferfull', onFull);
    };
  }, [live]);

  if (!supported) {
    return (
      <>
        <ToolHead title="Capture">Lists every file your browser fetched to show this site.</ToolHead>
        <Unsupported>This browser does not expose Resource Timing, so there is nothing to list.</Unsupported>
      </>
    );
  }

  const { nav, rows } = data;
  const t = totals(rows);
  const marks = milestones(nav);
  const visitEnd = Math.max(t.end, ...marks.map(m => m.at), 1);
  const loadEnd = nav?.loadEventEnd > 0 ? nav.loadEventEnd * 1.08 : visitEnd;
  const later = rows.filter(r => r.start > loadEnd).length;
  const end = range === 'load' && later ? loadEnd : visitEnd;
  const shown = filter === 'all' ? rows : rows.filter(r => r.source === filter);
  const FILTER_NAME = { network: 'Network', cache: 'Cache', revalidated: 'Headers only', worker: 'Service worker', hidden: 'Hidden' };
  const options = [['all', 'All'], ...Object.keys(FILTER_NAME).filter(k => t[k] > 0).map(k => [k, FILTER_NAME[k]])];
  const controlled = typeof navigator !== 'undefined' && !!navigator.serviceWorker?.controller;
  const ledger = [
    [String(t.count), t.count === 1 ? 'request since this page opened' : 'requests since this page opened'],
    [formatBytes(t.transfer), 'came over the network, headers included'],
    [formatBytes(t.decoded), 'after decompression'],
    [String(t.cache), 'answered from the browser cache'],
    ...(t.revalidated ? [[String(t.revalidated), 'returned headers only, with no body']] : []),
    ...(t.worker ? [[String(t.worker), 'answered by the service worker']] : []),
    ...(t.hidden ? [[String(t.hidden), 'from other sites, sizes hidden by the browser']] : []),
    ...(nav?.loadEventEnd > 0 ? [[formatMs(nav.loadEventEnd), 'until the load event']] : []),
  ];

  return (
    <>
      <ToolHead title="Capture">Every file your browser fetched to show this site, read from its own Resource Timing records. The list grows as more loads.</ToolHead>

      <dl className="cp-ledger">
        {ledger.map(([fig, what]) => (
          <div key={what} className="cp-ledger-row">
            <dt className="cp-fig">{fig}</dt>
            <dd>{what}</dd>
          </div>
        ))}
      </dl>

      <Section title="Timeline" aside={later > 0 ? (
        <Segmented label="Timeline range" value={range} options={[['load', 'Until load'], ['all', 'Whole visit']]} onChange={setRange} />
      ) : null}>
        <Overview rows={rows} marks={marks} end={end} />
        <p className="sys-chart-cap">
          {range === 'load' && later
            ? `Each line is one request, from its start to its last byte. ${later} later ${later === 1 ? 'request is' : 'requests are'} past the right edge.`
            : 'Each line is one request, from its start to its last byte, since the page began loading.'}
        </p>
      </Section>

      <div className="cp-reqs">
        <Section title="Requests" aside={options.length > 2 ? <Segmented label="Show" value={filter} options={options} onChange={k => { setFilter(k); setLimit(PAGE); }} /> : null}>
          <div className="cp-table">
            <div className="cp-head" aria-hidden="true">
              <span className="label">Path</span>
              <span className="label">Type</span>
              <span className="label cp-num">Transferred</span>
              <span className="label cp-num">Size</span>
              <span className="label cp-num">Time</span>
              <span className="label cp-bar-head">When</span>
            </div>
            <ul className="cp-list">
              {shown.slice(0, limit).map(r => <Entry key={r.id} r={r} end={end} />)}
            </ul>
          </div>
          {shown.length > limit && (
            <button type="button" className="btn btn--quiet cp-more" onClick={() => setLimit(shown.length)}>Show all {shown.length}</button>
          )}
          {t.hidden > 0 && <Note>Files from other sites report every size as zero unless they send a Timing-Allow-Origin header, so they are marked hidden rather than counted.</Note>}
          {!controlled && <Note>No service worker controls this page right now, so none of these came from one.</Note>}
          {t.revalidated > 0 && <Note>Headers with no body is usually a server confirming that a cached copy is still current.</Note>}
          {full && <Note>The browser stopped recording here because its timing buffer is full.</Note>}
        </Section>
      </div>
    </>
  );
};

export default CaptureTool;
