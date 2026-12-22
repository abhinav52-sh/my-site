import React from 'react';
import { useWidth } from './hooks';

const niceMax = (v, floor) => {
  const m = Math.max(floor, v);
  const mag = 10 ** Math.floor(Math.log10(m));
  const n = m / mag;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
  return step * mag;
};

const fmtAxis = (v) => (v === 0 ? '0' : v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(0) : v >= 1 ? v.toFixed(1) : v.toFixed(2));

// Samples as stems with a dot on top; NaN samples are drawn as short
// red ticks on the baseline (lost). Fixed slots so the plot does not jump.
export const StemPlot = ({ samples, slots, height = 92, unit = 'ms', label, caption }) => {
  const [ref, width] = useWidth();
  const left = 50; const top = 8; const bottom = height - 8;
  const ok = samples.filter(Number.isFinite);
  const peak = niceMax(ok.length ? Math.max(...ok) : 0, 1);
  const y = (v) => Math.round(bottom - (v / peak) * (bottom - top)) + 0.5;
  const n = Math.max(slots, samples.length);
  const step = (width - left - 6) / Math.max(1, n);
  const x = (i) => Math.round(left + step * (i + 0.5)) + 0.5;
  return (
    <figure className="sys-chart" ref={ref}>
      <svg width={width} height={height} role="img" aria-label={label}>
        {[0, peak / 2, peak].map(v => (
          <g key={v}>
            <line className="sys-grid" x1={left} x2={width} y1={y(v)} y2={y(v)} />
            <text className="sys-axis" x={left - 8} y={y(v)} textAnchor="end" dominantBaseline="middle">{fmtAxis(v)} {unit}</text>
          </g>
        ))}
        {samples.map((v, i) => (Number.isFinite(v) ? (
          <g key={i}>
            {step >= 6 && <line className="sys-stem" x1={x(i)} x2={x(i)} y1={y(0)} y2={y(v)} />}
            <circle className="sys-dot" cx={x(i)} cy={y(v)} r={step >= 6 ? 2.5 : 1.5} />
          </g>
        ) : <line key={i} className="sys-lost" x1={x(i)} x2={x(i)} y1={y(0) - 6} y2={y(0)} />))}
      </svg>
      {caption && <figcaption className="sys-chart-cap">{caption}</figcaption>}
    </figure>
  );
};

// A single line series over evenly spaced windows.
export const LineTrace = ({ values, slots, height = 110, unit, label, caption }) => {
  const [ref, width] = useWidth();
  const left = 64; const top = 8; const bottom = height - 8;
  const peak = niceMax(values.length ? Math.max(...values) : 0, 1);
  const y = (v) => bottom - (Math.min(v, peak) / peak) * (bottom - top);
  const n = Math.max(2, slots, values.length);
  const x = (i) => left + ((width - left - 4) * i) / (n - 1);
  const points = values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  return (
    <figure className="sys-chart" ref={ref}>
      <svg width={width} height={height} role="img" aria-label={label}>
        {[0, peak / 2, peak].map(v => (
          <g key={v}>
            <line className="sys-grid" x1={left} x2={width} y1={Math.round(y(v)) + 0.5} y2={Math.round(y(v)) + 0.5} />
            <text className="sys-axis" x={left - 8} y={y(v)} textAnchor="end" dominantBaseline="middle">{fmtAxis(v)} {unit}</text>
          </g>
        ))}
        {values.length > 1 && <polyline className="sys-trace" points={points} />}
      </svg>
      {caption && <figcaption className="sys-chart-cap">{caption}</figcaption>}
    </figure>
  );
};
