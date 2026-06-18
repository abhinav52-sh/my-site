import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { fileSystem } from '../data/filesystem';
import { systemSounds } from '../utils/sounds';
import { THEMES } from '../data/themes';
import { trackAppOpen, trackThemeChange } from '../utils/analytics';
import { maxIconRows } from '../utils/layout';

const OSContext = createContext();

// Deep-link params (?theme=, ?layout=) — read once at boot, applied as
// session-only overrides so a shared link never overwrites the visitor's
// saved preferences. App.jsx strips them from the URL after boot.
const BOOT_PARAMS = new URLSearchParams(window.location.search);
const urlTheme = (() => {
  const t = BOOT_PARAMS.get('theme');
  return t && THEMES[t] ? t : null;
})();
const urlLayout = (() => {
  const l = BOOT_PARAMS.get('layout');
  return ['default', 'win11', 'macos'].includes(l) ? l : null;
})();

const initialLayout = urlLayout || localStorage.getItem('layoutMode') || 'default';

// Default desktop icon grid, column height sized to the active layout's free space
const computeIconLayout = (layoutMode = 'default') => {
  const desktopApps = Object.keys(fileSystem).filter(key => fileSystem[key].desktop);
  const maxPerColumn = maxIconRows(layoutMode);
  return desktopApps.map((key, index) => ({
    id: key,
    col: Math.floor(index / maxPerColumn),
    row: index % maxPerColumn,
  }));
};

export const OSProvider = ({ children }) => {
  const [windows, setWindows] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [zCounter, setZCounter] = useState(100);
  const [isShuttingDown, setIsShuttingDown] = useState(false);
  const [propTargetId, setPropTargetId] = useState(null);
  const [hiddenApps, setHiddenApps] = useState([]);

  // NEW: Mobile Detection
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 768);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // NEW: Desktop Icon Positions State (re-flowed on resize & layout change)
  const layoutRef = useRef(initialLayout);
  const [desktopIcons, setDesktopIcons] = useState(() => computeIconLayout(initialLayout));

  useEffect(() => {
    let timer;
    const handleResize = () => {
      clearTimeout(timer);
      timer = setTimeout(() => setDesktopIcons(computeIconLayout(layoutRef.current)), 250);
    };

    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      clearTimeout(timer);
    };
  }, []);

  // NEW: Move Icon Function
  const moveIcon = (id, col, row) => {
    setDesktopIcons(prev => prev.map(icon =>
      icon.id === id ? { ...icon, col, row } : icon
    ));
  };

  // NEW: Auto Arrange (Reset) Function
  const resetIcons = () => setDesktopIcons(computeIconLayout(layoutRef.current));

  // Toast Notifications
  const [notifications, setNotifications] = useState([]);
  const notificationId = useRef(0);

  const dismissNotification = (id) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
  };

  const notify = (message, icon = 'ℹ️') => {
    const id = ++notificationId.current;
    setNotifications(prev => [...prev.slice(-2), { id, message, icon }]);
    setTimeout(() => dismissNotification(id), 4000);
  };

  const toggleHideApp = (id) => {
    setHiddenApps(prev => prev.includes(id) ? prev.filter(appId => appId !== id) : [...prev, id]);
  };

  const openApp = (appId, params = {}) => {
    if (windows.find(w => w.id === appId)) {
      restoreApp(appId);
      return;
    }

    const appData = fileSystem[appId];
    if (!appData) return;

    const viewportW = window.innerWidth;
    const viewportH = window.innerHeight;
    // Clamp size to viewport and keep windows below the macOS menu bar
    const topMin = layoutMode === 'macos' ? 34 : 6;
    const width = Math.min(appData.width, viewportW - 20);
    const height = Math.min(appData.height, viewportH - topMin - 70);
    const offset = (windows.length * 30) % 150;
    const startX = (viewportW / 2) - (width / 2) + offset;
    const startY = (viewportH / 2) - (height / 2) + offset;

    const newWindow = {
      id: appId,
      ...appData,
      ...params, // Merge additional params
      width,
      height,
      zIndex: zCounter + 1,
      minimized: false,
      maximized: isMobile ? true : false, // Auto-maximize on mobile
      x: Math.max(0, startX),
      y: Math.max(topMin, startY)
    };

    setWindows([...windows, newWindow]);
    setZCounter(zCounter + 1);
    setActiveId(appId);

    // Track app open
    trackAppOpen(appId, appData.title);

    // Play open sound
    if (soundEnabled) {
      systemSounds.windowOpen();
    }
  };

  const openSettings = (tab = 'personalization') => {
    openApp('settings', { initialTab: tab });
  };

  const openProperties = (id) => {
    setPropTargetId(id);
    openApp('properties');
  };

  const closeApp = (appId) => {
    setWindows(prev => prev.filter(w => w.id !== appId));
    setActiveId(prev => prev === appId ? null : prev);
  };

  const minimizeApp = (appId) => {
    setWindows(prev => prev.map(w => w.id === appId ? { ...w, minimized: true } : w));
    setActiveId(prev => prev === appId ? null : prev);
  };

  const restoreApp = (appId) => {
    setWindows(prev => prev.map(w => w.id === appId ? { ...w, minimized: false, zIndex: zCounter + 1 } : w));
    setZCounter(prev => prev + 1);
    setActiveId(appId);
  };

  const maximizeApp = (appId) => {
    setWindows(prev => prev.map(w =>
      w.id === appId ? { ...w, maximized: !w.maximized, zIndex: zCounter + 1 } : w
    ));
    setZCounter(prev => prev + 1);
    setActiveId(appId);
  };

  const focusApp = (appId) => {
    setWindows(prev => prev.map(w =>
      w.id === appId ? { ...w, zIndex: zCounter + 1 } : w
    ));
    setZCounter(prev => prev + 1);
    setActiveId(appId);
  };

  const centerApp = (appId) => {
    setWindows(prev => prev.map(w => {
      if (w.id === appId) {
        const topMin = layoutMode === 'macos' ? 34 : 6;
        const width = Math.min(800, window.innerWidth - 20);
        const height = Math.min(600, window.innerHeight - topMin - 70);
        const x = (window.innerWidth - width) / 2;
        const y = Math.max(topMin, (window.innerHeight - height) / 2);
        return {
          ...w,
          maximized: false,
          x,
          y,
          width,
          height,
          zIndex: zCounter + 1
        };
      }
      return w;
    }));
    setZCounter(prev => prev + 1);
    setActiveId(appId);
  };

  const shutdown = () => {
    setIsShuttingDown(true);
    try { window.close(); } catch { /* browsers block closing tabs not opened by script */ }
  };

  // NEW: Background State
  const [background, setBackground] = useState('url(/wallpaper.png)');

  // NEW: Taskbar Configuration State
  const [taskbarConfig, setTaskbarConfig] = useState({
    showAppNames: true,
    showClock: true,
    enableCalendar: true
  });

  const updateTaskbarConfig = (key, value) => {
    setTaskbarConfig(prev => ({ ...prev, [key]: value }));
  };

  // NEW: Snap State for Global Preview
  const [snapState, setSnapState] = useState(null);

  // Sound Effects
  const [soundEnabled, setSoundEnabled] = useState(() => {
    try {
      const saved = localStorage.getItem('soundEnabled');
      return saved !== null ? JSON.parse(saved) : false;
    } catch { return false; }
  });

  const toggleSound = () => {
    const newValue = !soundEnabled;
    setSoundEnabled(newValue);
    localStorage.setItem('soundEnabled', JSON.stringify(newValue));
    systemSounds.setEnabled(newValue);
  };

  // Initialize sound system
  useEffect(() => {
    systemSounds.setEnabled(soundEnabled);
  }, [soundEnabled]);

  // NEW: Theme Configuration State
  const [themeConfig, setThemeConfig] = useState(() => {
    try {
      const saved = localStorage.getItem('themeConfig');
      return saved ? JSON.parse(saved) : {
        accentColor: '#3daee9',
        iconTheme: 'default',
        windowOpacity: 0.95,
        fontSize: 'medium',
        retroMode: false
      };
    } catch {
      return { accentColor: '#3daee9', iconTheme: 'default', windowOpacity: 0.95, fontSize: 'medium', retroMode: false };
    }
  });

  // NEW: Global OS Theme State (for User Profile themes)
  const [osTheme, setOSTheme] = useState(() => {
    return urlTheme || localStorage.getItem('osTheme') || 'default';
  });

  const updateOSTheme = (themeName) => {
    setOSTheme(themeName);
    localStorage.setItem('osTheme', themeName);

    // Track theme change
    trackThemeChange(themeName);

    const themeData = THEMES[themeName];
    if (themeData) notify(`Theme changed to ${themeData.name}`, '🎨');
  };

  // Layout Mode (default / win11 / macos)
  const [layoutMode, setLayoutMode] = useState(() => urlLayout || localStorage.getItem('layoutMode') || 'default');
  const updateLayoutMode = (mode) => {
    setLayoutMode(mode);
    localStorage.setItem('layoutMode', mode);
  };

  // Re-flow desktop icons to fit when the layout's free height changes.
  // Icons are draggable state, so a fresh grid must be pushed, not derived.
  useEffect(() => {
    layoutRef.current = layoutMode;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reflow grid to the new layout's available height
    setDesktopIcons(computeIconLayout(layoutMode));
  }, [layoutMode]);

  // Command Palette
  const [cmdPaletteOpen, setCmdPaletteOpen] = useState(false);
  const toggleCmdPalette = () => setCmdPaletteOpen(o => !o);

  // PWA install prompt — Chrome/Edge fire beforeinstallprompt when the app
  // is installable; we stash the event so the palette can offer "Install"
  const [installPrompt, setInstallPrompt] = useState(null);
  useEffect(() => {
    const onPrompt = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  const promptInstall = async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') notify('AbhinavOS installed — find it in your app launcher!', '📦');
    setInstallPrompt(null);
  };

  // NEW: Particle Effects Toggle
  const [particlesEnabled, setParticlesEnabled] = useState(() => {
    try {
      const saved = localStorage.getItem('particlesEnabled');
      return saved !== null ? JSON.parse(saved) : true;
    } catch { return true; }
  });

  const toggleParticles = () => {
    const newValue = !particlesEnabled;
    setParticlesEnabled(newValue);
    localStorage.setItem('particlesEnabled', JSON.stringify(newValue));
  };

  const updateThemeConfig = (key, value) => {
    setThemeConfig(prev => {
      const updated = { ...prev, [key]: value };
      localStorage.setItem('themeConfig', JSON.stringify(updated));
      return updated;
    });
  };

  const resetThemeConfig = () => {
    const defaultTheme = {
      accentColor: '#3daee9',
      iconTheme: 'default',
      windowOpacity: 0.95,
      fontSize: 'medium',
      retroMode: false
    };
    setThemeConfig(defaultTheme);
    localStorage.setItem('themeConfig', JSON.stringify(defaultTheme));
  };

  // Apply OS theme colors as CSS variables
  useEffect(() => {
    const t = THEMES[osTheme] || THEMES.default;
    const root = document.documentElement;

    root.style.setProperty('--os-theme-bg', t.bg);
    root.style.setProperty('--os-theme-bg-gradient', t.bgGradient || t.bg);
    root.style.setProperty('--os-theme-card-bg', t.cardBg);
    root.style.setProperty('--os-theme-card-border', t.cardBorder || 'rgba(255,255,255,0.08)');
    root.style.setProperty('--os-theme-accent', t.accent);
    root.style.setProperty('--os-theme-accent-soft', t.accentSoft || 'rgba(255,255,255,0.1)');
    root.style.setProperty('--os-theme-text', t.text);
    root.style.setProperty('--os-theme-text-secondary', t.textSecondary || '#888');
    root.style.setProperty('--os-theme-particle', t.particleColor);
    root.style.setProperty('--os-theme-glow', t.glow || 'rgba(255,255,255,0.2)');
    root.style.setProperty('--os-theme-success', t.success || '#2ecc71');
    root.style.setProperty('--os-theme-warning', t.warning || '#f1c40f');
    root.style.setProperty('--os-theme-error', t.error || '#e74c3c');
  }, [osTheme]);

  // Apply accent color to CSS variables. '#3daee9' is the untouched default:
  // unless the user picked a custom accent, the OS theme's accent wins
  // (otherwise every non-default theme would lose its accent on reload).
  useEffect(() => {
    const themeAccent = (THEMES[osTheme] || THEMES.default).accent;
    const accent = themeConfig.accentColor !== '#3daee9' ? themeConfig.accentColor : themeAccent;
    document.documentElement.style.setProperty('--accent', accent);
    document.documentElement.style.setProperty('--os-theme-accent', accent);

    document.documentElement.style.setProperty('--window-opacity', themeConfig.windowOpacity);
    document.documentElement.classList.toggle('retro-mode', themeConfig.retroMode);

    // Font size
    const fontSizeMap = { small: '12px', medium: '14px', large: '16px', xlarge: '18px' };
    document.documentElement.style.setProperty('--base-font-size', fontSizeMap[themeConfig.fontSize] || '14px');
  }, [themeConfig, osTheme]);

  return (
    <OSContext.Provider value={{
      windows, activeId, openApp, closeApp, minimizeApp, maximizeApp, restoreApp, focusApp, centerApp,
      shutdown, isShuttingDown,
      openProperties, propTargetId, openSettings,
      hiddenApps, toggleHideApp,
      desktopIcons, moveIcon, resetIcons,
      background, setBackground, // Exported Background Logic
      taskbarConfig, updateTaskbarConfig, // Exported Taskbar Configuration
      themeConfig, updateThemeConfig, resetThemeConfig, // Exported Theme Configuration
      osTheme, updateOSTheme, // Global OS Theme
      particlesEnabled, toggleParticles, // Particle Effects Toggle
      soundEnabled, toggleSound, // Sound Effects
      snapState, setSnapState, // Global Snap Preview State
      notifications, notify, dismissNotification, // Toast Notifications
      isMobile, // Export isMobile for other components
      layoutMode, updateLayoutMode, // Layout Mode
      cmdPaletteOpen, setCmdPaletteOpen, toggleCmdPalette, // Command Palette
      canInstall: !!installPrompt, promptInstall // PWA install
    }}>
      {children}
    </OSContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useOS = () => useContext(OSContext);