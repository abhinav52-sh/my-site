import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { SYSTEM_TOOLS, SYSTEM_TOOL_GROUPS, resolveSystemTool, readSavedTool, saveTool } from '../../data/systemData';
import { usePageVisible } from './system/hooks';
import './system/system.css';

// Each tool is its own chunk, loaded the first time it is opened.
const VIEWS = {
  overview: lazy(() => import('./system/Overview')),
  display: lazy(() => import('./system/DisplayTool')),
  storage: lazy(() => import('./system/StorageTool')),
  battery: lazy(() => import('./system/BatteryTool')),
  listen: lazy(() => import('./system/ListenTool')),
  speed: lazy(() => import('./system/SpeedTest')),
  latency: lazy(() => import('./system/LatencyMonitor')),
  subnet: lazy(() => import('./system/SubnetTool')),
  capture: lazy(() => import('./system/CaptureTool')),
  lora: lazy(() => import('./system/LoraTool')),
  chirp: lazy(() => import('./system/ChirpTool')),
  hash: lazy(() => import('./system/HashTool')),
  jwt: lazy(() => import('./system/JwtTool')),
  encode: lazy(() => import('./system/EncodeTool')),
  time: lazy(() => import('./system/TimeTool')),
};

// openApp('skills', { initialTool: 'speed' }) opens one tool directly.
// Pass a fresh toolRequest object as well to re-select the same tool later.
const SystemMonitor = ({ win }) => {
  const requested = resolveSystemTool(win.initialTool);
  const request = win.toolRequest ?? win.initialTool ?? null;
  const [state, setState] = useState(() => ({ tool: requested || readSavedTool(), request }));
  if (request !== state.request) {
    setState({ tool: requested || state.tool, request });
  }
  const tool = state.tool;
  const pageVisible = usePageVisible();
  const navRef = useRef(null);

  // In the narrow tab row, keep the active tab in view (scrolls the row only).
  useEffect(() => {
    const nav = navRef.current;
    const btn = nav?.querySelector('[aria-current="page"]');
    if (!nav || !btn || nav.scrollWidth <= nav.clientWidth) return;
    const left = btn.offsetLeft - nav.offsetLeft;
    if (left < nav.scrollLeft || left + btn.offsetWidth > nav.scrollLeft + nav.clientWidth) {
      nav.scrollLeft = left - 24;
    }
  }, [tool]);
  const live = pageVisible && !win.minimized;

  const select = (key) => {
    saveTool(key);
    setState(s => ({ ...s, tool: key }));
  };

  const View = VIEWS[tool];
  return (
    <div className="app sys-app">
      <div className="sys">
        <nav className="sys-nav" aria-label="Tools" ref={navRef}>
          {SYSTEM_TOOL_GROUPS.map(group => (
            <div key={group.key} className="sys-group">
              <h2 className="label sys-group-name">{group.name}</h2>
              <ul>
                {SYSTEM_TOOLS.filter(t => t.group === group.key).map(t => (
                  <li key={t.key}>
                    <button type="button" className="sys-tab" aria-current={tool === t.key ? 'page' : undefined}
                      onClick={() => select(t.key)}>{t.name}</button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <section className="sys-pane" aria-label={SYSTEM_TOOLS.find(t => t.key === tool)?.name}>
          <Suspense fallback={<div className="sys-loading" aria-busy="true" />}>
            <View key={`${tool}:${win.toolText ?? ''}`} live={live} initialText={win.toolText} />
          </Suspense>
        </section>
      </div>
    </div>
  );
};

export default SystemMonitor;
