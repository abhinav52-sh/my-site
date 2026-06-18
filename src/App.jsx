import React, { useState, useEffect, useRef } from 'react';
import { OSProvider, useOS } from './context/OSContext';
import Desktop from './components/Desktop';
import Taskbar from './components/Taskbar';
import Window from './components/Window';
import ContextMenu from './components/ContextMenu';
import ParticleEffect from './components/ParticleEffect';
import SnapPreview from './components/SnapPreview';
import ParticleBackground from './components/ParticleBackground';
import CommandPalette from './components/CommandPalette';
import Notifications from './components/Notifications';

import { OS_CONFIG } from './data/config';

import { USER_PROFILE } from './data/userProfile';
import { fileSystem } from './data/filesystem';

const OSInterface = () => {
  const {
    windows,
    minimizeApp,
    maximizeApp,
    centerApp,
    openApp,
    closeApp,
    shutdown,
    isShuttingDown,
    openProperties,
    openSettings,
    resetIcons,
    cmdPaletteOpen,
    setCmdPaletteOpen,
    notify,
  } = useOS();

  const [booting, setBooting] = useState(true);
  const [contextMenu, setContextMenu] = useState({ show: false, x: 0, y: 0, options: [] });
  const [confettiTrigger, setConfettiTrigger] = useState(0);
  const viewedProjects = useRef(new Set());

  // Confetti on all-projects viewed
  useEffect(() => {
    const projectIds = ['proj_helmet', 'proj_capstone', 'proj_robot', 'proj_dev'];
    windows.forEach(w => {
      if (projectIds.includes(w.id)) viewedProjects.current.add(w.id);
    });

    if (viewedProjects.current.size === projectIds.length && !sessionStorage.getItem('confetti_shown')) {
      sessionStorage.setItem('confetti_shown', 'true');
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-shot achievement, gated by sessionStorage
      setConfettiTrigger(prev => prev + 1);
      notify('Achievement unlocked: Explored every project!', '🏆');
    }
  }, [windows, notify]);

  // Konami code easter egg: ↑↑↓↓←→←→BA
  const konamiProgress = useRef(0);
  useEffect(() => {
    const SEQUENCE = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
    const onKeyDown = (e) => {
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      const p = konamiProgress.current;
      konamiProgress.current = key === SEQUENCE[p] ? p + 1 : (key === SEQUENCE[0] ? 1 : 0);
      if (konamiProgress.current === SEQUENCE.length) {
        konamiProgress.current = 0;
        setConfettiTrigger(prev => prev + 1);
        notify('Achievement unlocked: Konami Code! 🎮', '🏆');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [notify]);

  // Ctrl+K — Command Palette
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setCmdPaletteOpen(o => !o);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setCmdPaletteOpen]);

  // Boot Sequence with Image Preloading
  useEffect(() => {
    const preloadImages = async () => {
      const imageUrls = [
        '/wallpaper.png',
        USER_PROFILE.avatar
      ];

      const promises = imageUrls.map(src => {
        return new Promise((resolve) => {
          const img = new Image();
          img.src = src;
          // Resolve on both load and error to prevent hanging
          img.onload = () => resolve();
          img.onerror = () => resolve();
        });
      });

      await Promise.all(promises);
    };

    const runBootSequence = async () => {
      // Run preloading and minimum timer in parallel
      await Promise.all([
        preloadImages(),
        new Promise(resolve => setTimeout(resolve, OS_CONFIG.boot.loadingScreenDuration))
      ]);

      setBooting(false);
    };

    runBootSequence();
  }, []);

  // Track openApp/maximizeApp reference to avoid stale closures in timeout
  const openAppRef = useRef(openApp);
  const maximizeAppRef = useRef(maximizeApp);

  useEffect(() => {
    openAppRef.current = openApp;
    maximizeAppRef.current = maximizeApp;
  }, [openApp, maximizeApp]);

  const hasScheduledLaunch = useRef(false);

  const searchLaunchApp = useRef(null);

  // Parse URL for deep links (?open=) and Search/Bangs (?term=) on mount.
  // ?theme= and ?layout= are consumed by OSContext state initializers.
  useEffect(() => {
    const path = window.location.pathname;
    const params = new URLSearchParams(window.location.search);
    const term = params.get('term');
    const openParam = params.get('open');

    if (openParam && fileSystem[openParam]) {
      // Explicit app deep link wins over keyword search
      searchLaunchApp.current = { id: openParam };
    }
    else if ((path.includes('/search') || path.includes('/q')) && term) {
      const lowerTerm = term.toLowerCase();
      // Strip control characters and limit length before passing to terminal input
      // eslint-disable-next-line no-control-regex -- matching control chars is the point of this sanitizer
      const safeTerm = term.replace(/[\x00-\x1f\x7f]/g, '').slice(0, 200);
      // Map terms to App IDs
      if (['terminal', 'term', 'cmd', 'command', 'console', 'cli', 'code'].some(k => lowerTerm.includes(k))) {
        searchLaunchApp.current = { id: 'terminal', params: { initialInput: safeTerm } };
      } else if (['contact', 'mail', 'email', 'message', 'msg'].some(k => lowerTerm.includes(k))) {
        searchLaunchApp.current = { id: 'contact' };
      } else if (['profile', 'about', 'me', 'home', 'bio', 'intro'].some(k => lowerTerm.includes(k))) {
        searchLaunchApp.current = { id: 'about' };
      } else {
        // Fallback for unknown terms -> User Profile
        searchLaunchApp.current = { id: 'about' };
      }
    }

    // Clean handled params from the address bar so a later refresh reflects
    // the visitor's own choices, not the shared link's overrides
    if (['open', 'term', 'theme', 'layout'].some(k => params.has(k))) {
      window.history.replaceState(null, '', '/');
    }
  }, []);

  // Auto-open User Profile (or deep link / search target) after boot
  useEffect(() => {
    if (!booting && !hasScheduledLaunch.current) {
      hasScheduledLaunch.current = true;
      const launchData = searchLaunchApp.current || { id: 'about' };

      const timer = setTimeout(() => {
        openAppRef.current(launchData.id, launchData.params);

        // Maximize after delay
        setTimeout(() => {
          maximizeAppRef.current(launchData.id);
        }, OS_CONFIG.boot.autoMaximizeDelay);
      }, OS_CONFIG.boot.autoLaunchDelay);
      return () => clearTimeout(timer);
    }
  }, [booting]);

  const handleContextMenu = (e) => {
    e.preventDefault();

    const target = e.target;
    let options = [];

    // 1. CLICKED ON A WINDOW
    const windowEl = target.closest('[data-context="window"]');
    if (windowEl) {
      const appId = windowEl.dataset.id;
      const win = windows.find(w => w.id === appId);

      if (win) {
        options = [
          { label: win.title, icon: '🪟', action: () => { } },
          { separator: true },
          { label: 'Minimize', icon: '─', action: () => minimizeApp(appId) },
          { label: win.maximized ? 'Restore' : 'Maximize', icon: '□', action: () => maximizeApp(appId) },
          { label: 'Center Window', icon: '⊡', action: () => centerApp(appId) },
          { separator: true },
          { label: 'Close', icon: '✕', danger: true, action: () => closeApp(appId) }
        ];
      }
    }
    // 2. CLICKED ON TASKBAR
    else if (target.closest('[data-context="taskbar"]')) {
      options = [
        { label: 'Taskbar Settings', icon: '⚙️', action: () => openSettings('taskbar') },
        { label: 'Show Desktop', icon: '🖥️', action: () => windows.forEach(w => minimizeApp(w.id)) }
      ];
    }
    // 3. CLICKED ON AN ICON
    else if (target.closest('[data-context="icon"]')) {
      const element = target.closest('[data-context="icon"]');
      const appId = element.dataset.id;
      if (appId) {
        options = [
          { label: 'Open', icon: '🚀', action: () => openApp(appId) },
          { separator: true },
          { label: 'Properties', icon: 'ℹ️', action: () => openProperties(appId) }
        ];
      }
    }
    // 4. DESKTOP BACKGROUND
    else {
      options = [
        { label: 'Refresh', icon: '🔄', action: () => window.location.reload() },
        { label: 'Auto Arrange Icons', icon: '🔲', action: () => resetIcons() }, // NEW OPTION
        { separator: true },
        { label: 'Change Wallpaper', icon: '🖼️', action: () => openApp('settings') },
        { label: 'Display Settings', icon: '⚙️', action: () => openApp('settings') },
        { separator: true },
        { label: 'Shut Down...', icon: '🛑', danger: true, action: () => shutdown() }
      ];
    }

    if (options.length > 0) {
      setContextMenu({
        show: true,
        x: e.clientX,
        y: e.clientY,
        options
      });
    }
  };

  // --- MAIN ---
  const { background, snapState } = useOS(); // Get background and snapState from context

  return (
    <>
      {/* Boot Screen Overlay */}
      <div style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        background: '#000',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        color: 'white',
        zIndex: 9999,
        opacity: booting ? 1 : 0,
        pointerEvents: booting ? 'all' : 'none',
        transition: 'opacity 0.5s ease-out'
      }}>
        {/* Aurora boot: logo stroke-draw + progress sweep */}
        <svg width="88" height="88" viewBox="0 0 24 24" fill="none" style={{ marginBottom: '22px' }}>
          <path d="M12,2 L2,22 H22 Z" stroke="#4cc9f0" strokeWidth="1.1" strokeLinejoin="round"
            style={{ strokeDasharray: 66, strokeDashoffset: 66, animation: 'logoDraw 1s cubic-bezier(0.4,0,0.2,1) forwards' }} />
          <path d="M12,6.5 L17.5,17.5 H6.5 Z" stroke="#a78bfa" strokeWidth="1.1" strokeLinejoin="round"
            style={{ strokeDasharray: 38, strokeDashoffset: 38, animation: 'logoDraw 0.9s cubic-bezier(0.4,0,0.2,1) 0.35s forwards' }} />
        </svg>
        <div style={{ fontFamily: 'Inter, sans-serif', letterSpacing: '6px', fontSize: '15px', fontWeight: 700 }}>ABHINAV OS</div>
        <div style={{ fontFamily: 'Inter, sans-serif', letterSpacing: '2px', fontSize: '11px', color: '#5a6b8c', marginTop: '7px' }}>v6.0 · AURORA</div>
        <div style={{ width: '180px', height: '2px', background: 'rgba(255,255,255,0.08)', borderRadius: '1px', marginTop: '26px', overflow: 'hidden' }}>
          <div style={{ height: '100%', borderRadius: '1px', background: 'linear-gradient(90deg, #4cc9f0, #a78bfa)', animation: 'bootFill 1.3s ease-in-out forwards' }} />
        </div>
        <style>{`
          @keyframes logoDraw { to { stroke-dashoffset: 0; } }
          @keyframes bootFill { from { width: 0%; } to { width: 100%; } }
        `}</style>
      </div>

      {/* Shutdown Screen Overlay */}
      {isShuttingDown && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          background: '#000',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#fff',
          zIndex: 10000 // Above boot screen
        }}>
          <h2 style={{ fontWeight: 400, margin: 0 }}>System Halted</h2>
          <p style={{ color: '#666', fontSize: '14px', marginTop: '10px' }}>It is now safe to close this tab.</p>
        </div>
      )}

      {/* Main Desktop Interface */}
      <div
        style={{
          height: '100vh',
          overflow: 'hidden',
          userSelect: 'none',
          backgroundImage: background,
          backgroundRepeat: 'no-repeat',
          backgroundPosition: 'center center',
          backgroundSize: background.includes('url') ? 'cover' : '400% 400%',
          animation: background.includes('linear-gradient') && background.includes('#667eea') ||
            background.includes('#ee7752') ||
            background.includes('#0f2027') ? 'gradientShift 15s ease infinite' : 'none'
        }}
        onContextMenu={handleContextMenu}
        onClick={() => contextMenu.show && setContextMenu({ ...contextMenu, show: false })}
        data-context="desktop"
      >
        <ParticleBackground />
        <Desktop />
        {windows.map(win => <Window key={win.id} win={win} />)}
        <SnapPreview snapState={snapState} />
        <ParticleEffect type="confetti" trigger={confettiTrigger} />
        <Taskbar />
        {contextMenu.show && <ContextMenu x={contextMenu.x} y={contextMenu.y} options={contextMenu.options} onClose={() => setContextMenu({ ...contextMenu, show: false })} />}
        {cmdPaletteOpen && <CommandPalette onClose={() => setCmdPaletteOpen(false)} />}
        <Notifications />
      </div>
    </>
  );
};

function App() {
  return (
    <OSProvider>
      <OSInterface />
    </OSProvider>
  );
}

export default App;