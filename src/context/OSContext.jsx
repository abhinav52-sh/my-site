import React, { createContext, useContext, useState, useEffect, useLayoutEffect, useRef } from 'react';
import { APPS } from '../data/apps';
import { systemSounds } from '../utils/sounds';
import { THEMES, DEFAULT_THEME, LIGHT_THEME } from '../data/themes';
import { matchThemeKey } from '../data/themeMigration';
import { trackAppOpen, trackThemeChange } from '../utils/analytics';
import { isMobileView, readViewport } from '../utils/layout';
import { prefersReducedMotion } from '../utils/useReducedMotion';
import {
  openWindow, restoreWindow, focusWindow, minimizeWindow, toggleMaximize,
  setGeometry, centreWindow, makeMain, nextActive, enforceLimits,
} from '../utils/wm';

// Storage can be unavailable in private or embedded browsing contexts.
const readStorage = (key) => {
  try { return localStorage.getItem(key); } catch { return null; }
};
const writeStorage = (key, value) => {
  try { localStorage.setItem(key, value); } catch { /* preferences stay session-local */ }
};
const removeStorage = (key) => {
  try { localStorage.removeItem(key); } catch { /* nothing to clear */ }
};
const readJSON = (key, fallback) => {
  try {
    const raw = readStorage(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch { return fallback; }
};

// ── one-time clean-up ─────────────────────────────────────────────────
// Earlier versions wrote their default scheme for everyone, so a saved
// `carrier` was not a choice. Forget it once, with the settings that are gone;
// from here on `osTheme` is only written when a visitor picks a scheme.
if (readStorage('uiV4') === null) {
  if (readStorage('uiV3') === null || readStorage('osTheme') === 'carrier') removeStorage('osTheme');
  ['desktopBackground', 'deskV2', 'layoutMode', 'designMode', 'lastPrintTheme', 'lastClassicTheme',
    'particlesEnabled', 'taskbarConfig', 'uiV3'].forEach(removeStorage);
  writeStorage('uiV4', '1');
}

// ?theme= is for this visit only and never saved, so a shared link does not
// overwrite the visitor's choice. Otherwise the last choice counts: picking a
// scheme here also sets the main site's colours, so when the two disagree the
// main site was changed later. os/index.html does the same before first paint.
const urlTheme = matchThemeKey(new URLSearchParams(window.location.search).get('theme'));
const savedTheme = () => {
  const own = matchThemeKey(readStorage('osTheme'));
  const site = readStorage('site-theme');
  if (own && (!site || THEMES[own].mode === site)) return own;
  return site === 'light' ? LIGHT_THEME : DEFAULT_THEME;
};
const INITIAL_THEME = urlTheme || savedTheme();

const FONT_SIZES = { small: '14px', medium: '16px', large: '17px', xlarge: '18px' };
const readFontSize = () => {
  const size = readJSON('themeConfig', null)?.fontSize;
  return Object.hasOwn(FONT_SIZES, size) ? size : 'medium';
};

// Write a scheme onto <html>. Runs at module load, so the first render is
// right, and again whenever the scheme or the text size changes.
const applyScheme = (key, fontSize) => {
  const s = THEMES[key];
  const root = document.documentElement;
  const vars = {
    '--bg': s.bg, '--panel': s.panel, '--panel-2': s.panel2, '--line': s.line, '--line-strong': s.lineStrong,
    '--text': s.text, '--muted': s.muted, '--faint': s.faint, '--accent': s.accent, '--on-accent': s.onAccent,
    '--ok': s.ok, '--warn': s.warn, '--err': s.err, '--base-font-size': FONT_SIZES[fontSize],
  };
  for (const [name, value] of Object.entries(vars)) root.style.setProperty(name, value);
  root.dataset.schemeMode = s.mode;
  root.dataset.theme = s.mode; // the name the main site uses, for the recreations
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', s.bg);
};
applyScheme(INITIAL_THEME, readFontSize());

const OSContext = createContext();

export const OSProvider = ({ children }) => {
  const [windows, setWindows] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [launcherOpen, setLauncherOpen] = useState(false);

  // ── viewport ────────────────────────────────────────────────────────
  const [viewport, setViewport] = useState(readViewport);
  const isMobile = isMobileView(viewport);

  // ── window mode: 'float' (default) or 'tile' ───────────────────────
  const [windowMode, setWindowModeState] = useState(() => (readStorage('windowMode') === 'tile' ? 'tile' : 'float'));
  const wmContext = { viewport, mode: windowMode };

  // One resize listener, coalesced to a frame. A shrink can lower the tile
  // limit (or cross into mobile), so the limits are re-applied here.
  useEffect(() => {
    let frame = 0;
    const onResize = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const next = readViewport();
        setViewport(next);
        setWindows(prev => enforceLimits(prev, { viewport: next, mode: windowMode }, activeId));
      });
    };
    window.addEventListener('resize', onResize);
    return () => { window.removeEventListener('resize', onResize); cancelAnimationFrame(frame); };
  }, [windowMode, activeId]);

  // ── toasts ──────────────────────────────────────────────────────────
  const [notifications, setNotifications] = useState([]);
  const notificationId = useRef(0);
  const timers = useRef(new Set());
  const later = (fn, ms) => {
    const t = setTimeout(() => { timers.current.delete(t); fn(); }, ms);
    timers.current.add(t);
  };
  useEffect(() => {
    const pending = timers.current;
    return () => { pending.forEach(clearTimeout); pending.clear(); };
  }, []);

  const dismissNotification = (id) => setNotifications(prev => prev.filter(n => n.id !== id));
  const notify = (message) => {
    const id = ++notificationId.current;
    setNotifications(prev => [...prev.slice(-2), { id, message }]);
    later(() => dismissNotification(id), 4000);
  };

  // ── sound ───────────────────────────────────────────────────────────
  const [soundEnabled, setSoundEnabled] = useState(() => readJSON('soundEnabled', false) === true);
  useEffect(() => { systemSounds.setEnabled(soundEnabled); }, [soundEnabled]);
  const toggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    writeStorage('soundEnabled', JSON.stringify(next));
    systemSounds.setEnabled(next);
  };

  // ── windows ─────────────────────────────────────────────────────────
  const openApp = (appId, params = {}) => {
    const appData = APPS[appId];
    if (!appData) return;
    if (appData.href) {
      trackAppOpen(appId, appData.title);
      window.location.assign(appData.href);
      return;
    }
    const isNew = !windows.some(w => w.id === appId);
    setWindows(prev => openWindow(prev, appId, appData, params, wmContext));
    setActiveId(appId);
    if (isNew) {
      trackAppOpen(appId, appData.title);
      if (soundEnabled) systemSounds.windowOpen();
    }
  };

  const openSettings = (tab = 'look') => openApp('settings', { initialTab: tab, tabRequest: {} });

  // Closing marks the window first so it can fade out (and, in tile mode,
  // leave the layout at once so the others glide into place), then removes it.
  const closeApp = (appId) => {
    if (!windows.some(w => w.id === appId)) return;
    if (soundEnabled) systemSounds.windowClose();
    setWindows(prev => prev.map(w => (w.id === appId ? { ...w, closing: true } : w)));
    setActiveId(current => (current === appId ? nextActive(windows, appId) : current));
    // Keyboard focus goes to the next window, or back to the app's icon.
    const next = activeId === appId ? nextActive(windows, appId) : activeId;
    const target = document.getElementById(`window-${next}`) || document.querySelector(`[data-launch="${appId}"]`);
    later(() => {
      setWindows(prev => prev.filter(w => !(w.id === appId && w.closing)));
      if (document.activeElement === document.body) target?.focus({ preventScroll: true });
    }, prefersReducedMotion() ? 0 : 200);
  };

  const minimizeApp = (appId) => {
    setWindows(prev => minimizeWindow(prev, appId));
    setActiveId(current => (current === appId ? nextActive(windows, appId) : current));
  };

  const restoreApp = (appId, params = {}) => {
    setWindows(prev => restoreWindow(prev, appId, params, wmContext));
    setActiveId(appId);
  };

  const maximizeApp = (appId) => {
    setWindows(prev => toggleMaximize(prev, appId, wmContext));
    setActiveId(appId);
  };

  const focusApp = (appId) => {
    setWindows(prev => focusWindow(prev, appId));
    if (activeId !== appId) setActiveId(appId);
  };

  const centerApp = (appId) => {
    setWindows(prev => centreWindow(prev, appId, viewport));
    setActiveId(appId);
  };

  const setWindowGeometry = (appId, rect) => setWindows(prev => setGeometry(prev, appId, rect));

  const makeMainApp = (appId) => {
    setWindows(prev => makeMain(prev, appId));
    setActiveId(appId);
  };

  const setWindowMode = (mode) => {
    const next = mode === 'tile' ? 'tile' : 'float';
    setWindowModeState(next);
    writeStorage('windowMode', next);
    // Entering tile mode un-maximises everything, or a maximised window would sit hidden behind the tiles.
    if (next === 'tile') setWindows(prev => enforceLimits(prev.map(w => (w.maximized ? { ...w, maximized: false } : w)), { viewport, mode: 'tile' }, activeId));
  };
  const toggleWindowMode = () => setWindowMode(windowMode === 'tile' ? 'float' : 'tile');

  // ── scheme and preferences ──────────────────────────────────────────
  const [osTheme, setOSTheme] = useState(INITIAL_THEME);
  const [fontSize, setFontSizeState] = useState(readFontSize);
  const lastDark = useRef(THEMES[INITIAL_THEME].mode === 'dark' ? INITIAL_THEME : DEFAULT_THEME);

  // Layout effect, not a passive one: apps that read computed colours in
  // their own effects (Snake, Maze) must see the new scheme.
  useLayoutEffect(() => { applyScheme(osTheme, fontSize); }, [osTheme, fontSize]);

  const updateOSTheme = (key) => {
    const resolved = matchThemeKey(key);
    if (!resolved) return;
    if (THEMES[resolved].mode === 'dark') lastDark.current = resolved;
    setOSTheme(resolved);
    writeStorage('osTheme', resolved);
    writeStorage('site-theme', THEMES[resolved].mode);
    trackThemeChange(resolved);
  };
  const toggleLight = () => updateOSTheme(THEMES[osTheme].mode === 'light' ? lastDark.current : 'paper');

  const setFontSize = (size) => {
    setFontSizeState(size);
    writeStorage('themeConfig', JSON.stringify({ fontSize: size }));
  };

  // The dots behind the desktop.
  const [dotsOn, setDotsState] = useState(() => readJSON('desktopDots', true) !== false);
  const setDotsOn = (on) => {
    setDotsState(on);
    writeStorage('desktopDots', JSON.stringify(on));
  };

  // ── launcher ────────────────────────────────────────────────────────
  const toggleLauncher = () => setLauncherOpen(open => !open);

  // A link that reproduces this scheme and the active window (README: deep linking).
  const copySetupLink = async () => {
    const params = new URLSearchParams();
    if (osTheme !== DEFAULT_THEME) params.set('theme', osTheme);
    if (activeId) params.set('open', activeId);
    const url = `${window.location.origin}/os/${params.size ? `?${params}` : ''}`;
    try {
      await navigator.clipboard.writeText(url);
      notify('Link copied.');
    } catch {
      notify('This browser blocked the clipboard.');
    }
  };

  return (
    <OSContext.Provider value={{
      windows, activeId, openApp, closeApp, minimizeApp, maximizeApp, restoreApp, focusApp, centerApp,
      setWindowGeometry, makeMainApp,
      windowMode, setWindowMode, toggleWindowMode,
      viewport, isMobile,
      openSettings,
      osTheme, updateOSTheme, toggleLight, fontSize, setFontSize,
      dotsOn, setDotsOn,
      soundEnabled, toggleSound,
      notifications, notify, dismissNotification,
      launcherOpen, setLauncherOpen, toggleLauncher,
      copySetupLink,
    }}>
      {children}
    </OSContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useOS = () => useContext(OSContext);
