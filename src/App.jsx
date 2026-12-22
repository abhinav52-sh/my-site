import React, { useEffect, useRef, useState } from 'react';
import { OSProvider, useOS } from './context/OSContext';
import Window from './components/Window';
import TopBar from './components/TopBar';
import Dock from './components/Dock';
import PhoneHome from './components/PhoneHome';
import Stage from './components/stage/Stage';
import Launcher from './components/Launcher';
import ContextMenu from './components/ContextMenu';
import Notifications from './components/Notifications';
import { APPS } from './data/apps';
import { computeLayout } from './utils/wm';
import { BAR_H, DOCK_H } from './utils/layout';

// ?open=<id> wins. ?term= comes from old /search links: words that mean the
// terminal open it with the text typed in, anything else goes to the best match.
const readTarget = () => {
  const params = new URLSearchParams(window.location.search);
  const open = params.get('open');
  if (open && Object.hasOwn(APPS, open)) return { id: open };
  const term = params.get('term');
  if (!term) return null;
  // eslint-disable-next-line no-control-regex -- stripping control characters is the point of this sanitizer
  const text = term.replace(/[\x00-\x1f\x7f]/g, '').slice(0, 200);
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.some(w => ['terminal', 'term', 'cmd', 'command', 'console', 'cli', 'code'].includes(w))) {
    return { id: 'terminal', params: { initialInput: text } };
  }
  const hit = Object.keys(APPS).find(id => {
    const known = `${APPS[id].title} ${APPS[id].words || ''}`.toLowerCase().split(/\s+/);
    return words.some(w => w.length > 2 && known.some(k => k.startsWith(w)));
  });
  return { id: hit || 'about' };
};

const NONE = [];
const PHONE_CLOCK = 190; // height of the clock on a phone (.phone in shell.css)

const Desktop = () => {
  const {
    windows, activeId, viewport, windowMode, isMobile,
    openApp, closeApp, minimizeApp, restoreApp, maximizeApp, centerApp, makeMainApp,
    launcherOpen, setLauncherOpen, toggleLauncher,
    toggleWindowMode, openSettings, copySetupLink,
  } = useOS();
  const [menu, setMenu] = useState(null);
  const [scrolled, setScrolled] = useState(0);

  // Ctrl/Cmd+K toggles the launcher from anywhere.
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        toggleLauncher();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggleLauncher]);

  // First open: the link's target, if there is one.
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const target = readTarget();
    if (target && APPS[target.id].href) { window.location.replace(APPS[target.id].href); return; }
    if (window.location.search || window.location.hash) window.history.replaceState(null, '', '/os/');
    if (target) openApp(target.id, target.params);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, at load
  }, []);

  const { layout, tiling } = computeLayout(windows, viewport, windowMode);
  const shown = Object.values(layout).filter(l => l.rect && l.role !== 'closing');
  const covered = !launcherOpen && shown.some(l => l.role === 'max' || l.role === 'mobile' || (l.role === 'main' && shown.length > 1));
  // Where the dots may stand: beside the launcher, or on top of a phone's icons.
  const area = isMobile ? { x: 0, y: BAR_H, w: viewport.width, h: PHONE_CLOCK }
    : launcherOpen ? { x: viewport.width * 0.57, y: BAR_H, w: viewport.width * 0.41, h: viewport.height - BAR_H - DOCK_H }
      : undefined;

  const onContextMenu = (e) => {
    const { target } = e;
    if (target.closest('input, textarea, a, .term, [contenteditable]')) { setMenu(null); return; }
    e.preventDefault();
    const id = target.closest('[data-context="window"], [data-context="taskbtn"]')?.dataset.id;
    const win = id && windows.find(w => w.id === id);
    const options = win ? [
      { label: win.title, heading: true },
      win.minimized
        ? { label: 'Restore', icon: 'restore', action: () => restoreApp(id) }
        : { label: 'Minimise', icon: 'minimise', action: () => minimizeApp(id) },
      !isMobile && !win.minimized && { label: win.maximized ? 'Restore size' : 'Maximise', icon: win.maximized ? 'restore' : 'maximise', action: () => maximizeApp(id) },
      tiling && layout[id]?.role === 'tile' && { label: 'Make this the main window', icon: 'main', action: () => makeMainApp(id) },
      !tiling && !isMobile && { label: 'Centre', icon: 'plus', action: () => centerApp(id) },
      { separator: true },
      { label: 'Close', icon: 'close', action: () => closeApp(id) },
    ] : [
      { label: 'All apps', icon: 'grid', hint: 'Ctrl K', action: () => setLauncherOpen(true) },
      !isMobile && { label: windowMode === 'tile' ? 'Let windows float' : 'Put windows side by side', icon: windowMode === 'tile' ? 'float' : 'tile', action: toggleWindowMode },
      { label: 'Settings', icon: 'settings', action: () => openSettings() },
      { label: 'Copy a link to this setup', icon: 'link', action: copySetupLink },
    ];
    setMenu({ x: e.clientX, y: e.clientY, options: options.filter(Boolean) });
  };

  return (
    <>
      <div className={`desktop${launcherOpen ? ' is-back' : ''}`} data-context="desktop" onContextMenu={onContextMenu}>
        <h1 className="sr-only">AbhinavOS</h1>
        {activeId && (
          <a className="skip-link" href={`#window-${activeId}`} onClick={(e) => {
            e.preventDefault();
            document.getElementById(`window-${activeId}`)?.focus();
          }}>Skip to the open window</a>
        )}
        <TopBar />
        <Stage rects={launcherOpen || isMobile ? NONE : shown.map(l => l.rect)} covered={covered} home={area} top={isMobile ? scrolled : 0} />
        {isMobile && <PhoneHome covered={covered || launcherOpen} onScroll={setScrolled} />}
        <main className="windows" aria-label="Windows" inert={launcherOpen}>
          {windows.map(win => (
            <Window key={win.id} win={win} slot={layout[win.id]} tiling={tiling}
              isActive={activeId === win.id && !win.minimized && !win.closing} />
          ))}
        </main>
        {launcherOpen && <Launcher onClose={() => setLauncherOpen(false)} />}
        {!isMobile && <Dock />}
        <Notifications />
      </div>
      {menu && <ContextMenu x={menu.x} y={menu.y} options={menu.options} onClose={() => setMenu(null)} />}
    </>
  );
};

const App = () => <OSProvider><Desktop /></OSProvider>;

export default App;
