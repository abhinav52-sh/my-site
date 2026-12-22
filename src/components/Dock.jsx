import React from 'react';
import { useOS } from '../context/OSContext';
import { DOCK, iconFor } from '../data/apps';
import AppButton from './AppButton';
import AppArt from './AppArt';
import { pointing, unpoint } from './stage/point';

const PINNED = new Set(DOCK.flat().map((icon) => icon.id));
const ALL = { key: 'all', title: 'All apps', say: 'Everything, with search.', color: 'iot' };

// Bottom of the screen: my work, a few apps, a few games, whatever else is
// open, and the way to everything. A mark shows what is open; clicking the app
// in front puts it away.
const Dock = () => {
  const { windows, activeId, minimizeApp, restoreApp, focusApp, launcherOpen, toggleLauncher } = useOS();
  const open = new Map(windows.filter((w) => !w.closing).map((w) => [w.id, w]));
  const extra = windows.filter((w) => !PINNED.has(w.id)).map((w) => iconFor(w.id));

  const item = (icon) => {
    const win = open.get(icon.id);
    const active = win && activeId === icon.id && !win.minimized;
    const onOpen = win && !launcherOpen ? () => {
      if (active) minimizeApp(icon.id);
      else if (win.minimized) restoreApp(icon.id);
      else focusApp(icon.id);
    } : undefined;
    return (
      <AppButton key={icon.key} icon={icon} className="dock-item" onOpen={onOpen} aria-label={`${icon.title}${win?.minimized ? ', put away' : win ? ', open' : ''}`}
        data-state={active ? 'active' : win ? (win.minimized ? 'away' : 'open') : undefined}
        {...(win ? { 'data-context': 'taskbtn', 'data-id': icon.id } : {})}>
        <span className="dock-tip" aria-hidden="true">{icon.title}</span>
      </AppButton>
    );
  };

  return (
    <nav className="dock" aria-label="Apps">
      {[...DOCK, extra].filter((group) => group.length).map((group, i) => (
        <div key={i} className="dock-group">{group.map(item)}</div>
      ))}
      <div className="dock-group">
        <button type="button" className="dock-item dock-all" aria-label="All apps" aria-expanded={launcherOpen} style={{ '--p': 'var(--d-iot)' }}
          {...pointing(ALL)} onClick={() => { unpoint(true); toggleLauncher(); }}>
          <span className="app-icon"><AppArt name="all" /></span><span className="dock-tip" aria-hidden="true">All apps</span>
        </button>
      </div>
    </nav>
  );
};

export default Dock;
