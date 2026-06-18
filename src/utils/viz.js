// Pure geometry/format helpers shared by the project visualisations.
// No components here so component files stay fast-refresh clean.

export const polar = (cx, cy, r, deg) => {
  const a = (deg - 90) * Math.PI / 180;
  return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
};

// SVG arc path from startDeg to endDeg (clockwise), radius r around (cx,cy)
export const arcPath = (cx, cy, r, startDeg, endDeg) => {
  const s = polar(cx, cy, r, endDeg);
  const e = polar(cx, cy, r, startDeg);
  const large = endDeg - startDeg <= 180 ? 0 : 1;
  return `M ${s.x} ${s.y} A ${r} ${r} 0 ${large} 0 ${e.x} ${e.y}`;
};

// Build a smooth-ish polyline points string from an array of values
export const linePoints = (values, w, h, pad = 0) => {
  const max = Math.max(...values), min = Math.min(...values);
  const span = max - min || 1;
  const step = (w - pad * 2) / (values.length - 1);
  return values.map((v, i) => {
    const x = pad + i * step;
    const y = pad + (h - pad * 2) * (1 - (v - min) / span);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
};

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
