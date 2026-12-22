import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useOS } from '../../context/OSContext';

// Hooks and helpers shared by the five mini games. Components live in
// GameParts.jsx; colours come from the scheme tokens in system.css.

// An element inside a minimised or hidden window has no layout boxes.
export const isVisible = (el) => !!el && el.getClientRects().length > 0;

export const safeGet = (key, fallback) => {
  try {
    const v = localStorage.getItem(key);
    return v === null ? fallback : v;
  } catch { return fallback; }
};
export const safeSet = (key, value) => {
  try { localStorage.setItem(key, value); } catch { /* storage blocked */ }
};

/* ── colour ──────────────────────────────────────────────────────────── */

const parseRgb = (str) => {
  const m = /rgba?\(([^)]+)\)/.exec(str) || /color\(srgb ([^)]+)\)/.exec(str);
  if (!m) return [0, 0, 0];
  const parts = m[1].split(/[\s,/]+/).filter(Boolean).slice(0, 3).map(Number);
  return str.startsWith('color(') ? parts.map(v => Math.round(v * 255)) : parts;
};

// Resolve token expressions (var(), color-mix()) to [r, g, b] triples a
// canvas or a contrast check can use. `host` is any element in the document.
export function resolveRgb(host, map) {
  const probe = document.createElement('span');
  probe.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none';
  host.appendChild(probe);
  const out = {};
  for (const [key, expr] of Object.entries(map)) {
    probe.style.color = '';
    probe.style.color = expr;
    out[key] = parseRgb(getComputedStyle(probe).color);
  }
  probe.remove();
  return out;
}

export const rgb = ([r, g, b]) => `rgb(${r}, ${g}, ${b})`;

// Bumps whenever the scheme is written onto <html>
// (OSContext sets the tokens as inline styles there), so canvas games can
// re-read their colours.
export function useSchemeVersion() {
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const mo = new MutationObserver(() => setVersion(v => v + 1));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'data-scheme-mode'] });
    return () => mo.disconnect();
  }, []);
  return version;
}

// Resolved colours for `map`, refreshed on scheme changes.
export function usePalette(hostRef, map) {
  const version = useSchemeVersion();
  const [palette, setPalette] = useState(null);
  const mapRef = useRef(map);
  useLayoutEffect(() => {
    if (hostRef.current) setPalette(resolveRgb(hostRef.current, mapRef.current));
  }, [hostRef, version]);
  return palette;
}

/* ── layout ──────────────────────────────────────────────────────────── */

// Largest whole-pixel cell size so a cols x rows board (plus `extra` px of
// lines/border) fits the element this ref is attached to.
export function useFitCells(cols, rows, { max = 64, min = 8, extra = 0 } = {}) {
  const ref = useRef(null);
  const [cell, setCell] = useState(min);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const fit = () => {
      const w = el.clientWidth - extra;
      const h = el.clientHeight - extra;
      if (w <= 0 || h <= 0) return;
      setCell(Math.max(min, Math.min(max, Math.floor(w / cols), Math.floor(h / rows))));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [cols, rows, max, min, extra]);
  return [ref, cell];
}

/* ── input and focus ─────────────────────────────────────────────────── */

const typingInto = (t) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

// True while this game's window is the active, visible one.
export function useIsActive(appId) {
  const { activeId, windows } = useOS();
  const win = windows.find(w => w.id === appId);
  return activeId === appId && !!win && !win.minimized && !win.closing;
}

// window keydown, but only for the active game window and never while the
// visitor is typing into a field (the terminal or notepad next door).
export function useGameKeys(appId, rootRef, onKey) {
  const { activeId } = useOS();
  const handler = useRef(onKey);
  useEffect(() => { handler.current = onKey; });
  useEffect(() => {
    const listener = (e) => {
      if (activeId !== appId || !isVisible(rootRef.current) || typingInto(e.target)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      handler.current(e);
    };
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, [activeId, appId, rootRef]);
}

export const ARROWS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
