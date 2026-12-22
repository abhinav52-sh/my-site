import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';

const subscribeVisibility = (cb) => {
  document.addEventListener('visibilitychange', cb);
  return () => document.removeEventListener('visibilitychange', cb);
};
export const usePageVisible = () => useSyncExternalStore(subscribeVisibility, () => document.visibilityState !== 'hidden');

const subscribeOnline = (cb) => {
  window.addEventListener('online', cb);
  window.addEventListener('offline', cb);
  return () => { window.removeEventListener('online', cb); window.removeEventListener('offline', cb); };
};
export const useOnline = () => useSyncExternalStore(subscribeOnline, () => navigator.onLine);

const mediaCache = new Map();
const mql = (q) => {
  if (typeof window.matchMedia !== 'function') return null;
  if (!mediaCache.has(q)) mediaCache.set(q, window.matchMedia(q));
  return mediaCache.get(q);
};
export const useMedia = (query) => useSyncExternalStore(
  useCallback((cb) => {
    const m = mql(query);
    if (!m) return () => {};
    m.addEventListener('change', cb);
    return () => m.removeEventListener('change', cb);
  }, [query]),
  () => mql(query)?.matches ?? false,
);

// First matching value from a list of [query, value] pairs.
export const useMediaPick = (pairs, fallback) => {
  const key = pairs.map(p => p[0]).join('|');
  return useSyncExternalStore(
    useCallback((cb) => {
      const lists = key.split('|').map(mql).filter(Boolean);
      lists.forEach(m => m.addEventListener('change', cb));
      return () => lists.forEach(m => m.removeEventListener('change', cb));
    }, [key]),
    () => {
      const hit = pairs.find(([q]) => mql(q)?.matches);
      return hit ? hit[1] : fallback;
    },
  );
};

const subscribeResize = (cb) => {
  window.addEventListener('resize', cb);
  window.visualViewport?.addEventListener('resize', cb);
  screen.orientation?.addEventListener?.('change', cb);
  return () => {
    window.removeEventListener('resize', cb);
    window.visualViewport?.removeEventListener('resize', cb);
    screen.orientation?.removeEventListener?.('change', cb);
  };
};
const readViewport = () => `${window.innerWidth}|${window.innerHeight}|${window.devicePixelRatio}|${screen.width}|${screen.height}|${screen.availWidth}|${screen.availHeight}|${screen.colorDepth}|${screen.orientation?.type || ''}`;
export const useViewportKey = () => useSyncExternalStore(subscribeResize, readViewport);

// Wall clock that ticks while `live`; stops (and keeps its last value) otherwise.
export const useNow = (live, every = 1000) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!live) return undefined;
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, every);
    return () => { clearTimeout(first); clearInterval(id); };
  }, [live, every]);
  return now;
};

export const useDebounced = (value, delay) => {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return v;
};

// Timed "Copied" flag for copy buttons; the timer is cleared on unmount.
export const useFlag = (ms = 1500) => {
  const [on, setOn] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const flash = useCallback(() => {
    clearTimeout(timer.current);
    setOn(true);
    timer.current = setTimeout(() => setOn(false), ms);
  }, [ms]);
  return [on, flash];
};

export const readToken = (el, name) => getComputedStyle(el).getPropertyValue(name).trim();

// Content width of an element, tracked with ResizeObserver (for charts that
// draw in real pixels so 1px lines stay 1px and labels keep their size).
export const useWidth = (fallback = 480) => {
  const [width, setWidth] = useState(fallback);
  const observer = useRef(null);
  const ref = useCallback((el) => {
    observer.current?.disconnect();
    observer.current = null;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([entry]) => {
      const w = Math.round(entry.contentRect.width);
      if (w > 0) setWidth(w);
    });
    ro.observe(el);
    observer.current = ro;
  }, []);
  useEffect(() => () => observer.current?.disconnect(), []);
  return [ref, width];
};
