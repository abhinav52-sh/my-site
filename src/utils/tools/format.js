// Small formatters shared by the System tools.

export const formatBytes = (bytes, digits = 1) => {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes)) return 'Unknown';
  const units = ['B', 'kB', 'MB', 'GB', 'TB'];
  let v = Math.abs(bytes);
  let i = 0;
  while (v >= 1000 && i < units.length - 1) { v /= 1000; i += 1; }
  return `${bytes < 0 ? '-' : ''}${i === 0 ? v : v.toFixed(digits)} ${units[i]}`;
};

export const formatMs = (ms) => {
  if (ms === null || ms === undefined || !Number.isFinite(ms)) return 'Unknown';
  if (ms >= 10000) return `${(ms / 1000).toFixed(1)} s`;
  if (ms >= 100) return `${ms.toFixed(0)} ms`;
  if (ms >= 10) return `${ms.toFixed(1)} ms`;
  return `${ms.toFixed(2)} ms`;
};

// Fixed-precision number with thin grouping, trailing zeros trimmed.
export const formatNumber = (v, max = 3) => {
  if (!Number.isFinite(v)) return 'Unknown';
  return v.toLocaleString('en', { maximumFractionDigits: max });
};

export const formatSeconds = (s) => {
  if (s === null || !Number.isFinite(s)) return null;
  const h = Math.floor(s / 3600);
  const m = Math.round((s % 3600) / 60);
  if (h) return `${h} h ${m} min`;
  return `${m} min`;
};

// localStorage entries with an approximate size (keys and values are
// stored as UTF-16, two bytes per code unit).
export const storageEntries = (store) => {
  const out = [];
  for (let i = 0; i < store.length; i += 1) {
    const key = store.key(i);
    const value = store.getItem(key) || '';
    out.push({ key, bytes: (key.length + value.length) * 2 });
  }
  return out.sort((a, b) => b.bytes - a.bytes || a.key.localeCompare(b.key));
};
