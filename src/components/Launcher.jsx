import React, { useEffect, useRef, useState } from 'react';
import { useOS } from '../context/OSContext';
import { SHELVES, SITE_LINKS, appVars, iconFor } from '../data/apps';
import { SYSTEM_TOOLS, TOOL_ALIAS } from '../data/systemData';
import { THEMES, THEME_ORDER } from '../data/themes';
import { trackResumeDownload } from '../utils/analytics';
import { point, unpoint } from './stage/point';
import { warm } from './views';
import AppArt from './AppArt';
import Icon from './Icon';

const aliases = (key) => Object.keys(TOOL_ALIAS).filter((a) => TOOL_ALIAS[a] === key).join(' ');

// 3: title starts with the query, 2: a title word does, 1: title contains it, 0: keyword only.
const score = (row, query) => {
  const title = row.title.toLowerCase();
  const q = query.toLowerCase();
  if (title.startsWith(q)) return 3;
  if (title.split(/\s+/).some((word) => word.startsWith(q))) return 2;
  return title.includes(q) ? 1 : 0;
};
const matches = (row, query) => {
  const hay = `${row.title} ${row.hint || ''} ${row.words || ''}`.toLowerCase();
  return query.toLowerCase().split(/\s+/).filter(Boolean).every((t) => hay.includes(t));
};

// Everything there is, with search: the grid button, Search or Ctrl/Cmd+K.
// The windows step back while it is open and the dots show the chosen item.
// Mounted only while open, so its state is always fresh.
const Launcher = ({ onClose }) => {
  const { openApp, osTheme, updateOSTheme, soundEnabled, toggleSound, windowMode, toggleWindowMode, isMobile, dotsOn, setDotsOn, copySetupLink } = useOS();
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(0);
  const [moved, setMoved] = useState(false); // until then the clock stays
  const [returnFocus] = useState(() => document.activeElement);
  const launched = useRef(null);
  const panelRef = useRef(null);
  const inputRef = useRef(null);
  const listRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true });
    return () => {
      unpoint(true);
      const appId = launched.current;
      if (!appId) { if (returnFocus?.isConnected) { returnFocus.focus({ preventScroll: true }); unpoint(true); } return; }
      // Land in the window that was opened, unless its app already put the cursor somewhere.
      setTimeout(() => {
        const win = document.getElementById(`window-${appId}`);
        if (win && !win.contains(document.activeElement)) win.focus({ preventScroll: true });
      }, 60);
    };
  }, [returnFocus]);

  const tiling = windowMode === 'tile';
  // searchOnly groups appear while searching, so the first view stays short.
  const groups = [
    ...SHELVES.map((s) => ({ label: s.label, rows: s.icons.map((icon) => ({ ...icon, words: `${icon.words || ''} ${icon.params ? aliases(icon.params.initialTool) : ''}` })) })),
    { label: 'Tools', searchOnly: true, rows: SYSTEM_TOOLS.filter((t) => !['speed', 'chirp', 'listen'].includes(t.key)).map((t) => ({
      key: `tool-${t.key}`, art: 'skills', id: 'skills', title: t.name, color: 'discountmate', words: aliases(t.key), params: { initialTool: t.key },
    })) },
    { label: 'On the main site', rows: [
      ...SITE_LINKS.map(iconFor),
      { key: 'page', title: 'Resume (PDF)', color: 'thesis', say: 'One file, ready to print.', words: 'cv download', run: () => { trackResumeDownload(); window.open('/resume.pdf', '_blank', 'noopener'); } },
    ] },
    { label: 'Actions', searchOnly: true, rows: [
      ...THEME_ORDER.map((key) => ({
        key: `scheme-${key}`, title: `${THEMES[key].name} colours`, hint: key === osTheme ? 'On now' : '',
        glyph: 'palette', words: `theme scheme color dark ${THEMES[key].mode}`, run: () => updateOSTheme(key),
      })),
      { key: 'sound', title: soundEnabled ? 'Turn sounds off' : 'Turn sounds on', glyph: soundEnabled ? 'sound-off' : 'sound-on', words: 'audio mute', run: toggleSound },
      !isMobile && { key: 'layout', title: tiling ? 'Let windows float' : 'Put windows side by side', glyph: tiling ? 'float' : 'tile', words: 'layout tile tiling float', run: toggleWindowMode },
      { key: 'dots', title: dotsOn ? 'Turn the dots off' : 'Turn the dots on', glyph: 'grid', words: 'wallpaper background', run: () => setDotsOn(!dotsOn) },
      { key: 'link', title: 'Copy a link to this setup', glyph: 'link', words: 'share url', run: copySetupLink },
    ] },
  ];

  const q = query.trim();
  // While searching, the best title matches come first: rows are ranked
  // inside each group and groups by their best row.
  const visibleGroups = groups
    .map((g) => {
      const rows = (g.searchOnly && !q) ? [] : g.rows.filter(Boolean).filter((r) => !q || matches(r, q));
      if (q) rows.sort((a, b) => score(b, q) - score(a, q));
      return { ...g, rows, best: q && rows.length ? score(rows[0], q) : 0 };
    })
    .filter((g) => g.rows.length)
    .sort((a, b) => b.best - a.best);
  const flat = visibleGroups.flatMap((g) => g.rows);
  const current = Math.min(selected, Math.max(0, flat.length - 1));
  const chosen = flat[current];

  useEffect(() => {
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [current, q]);

  // The dots become whatever is selected.
  const show = moved || q ? chosen : null;
  const showKey = show && !show.glyph ? show.art || show.key : null;
  useEffect(() => {
    if (!showKey) { unpoint(true); return; }
    point({ key: showKey, title: show.title, say: show.say, color: show.color });
    if (show.id) warm(show.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `show` is rebuilt every render; its key says when it changed
  }, [showKey, show?.title]);

  const run = (row) => {
    if (!row) return;
    if (row.run) row.run();
    else {
      launched.current = row.id;
      openApp(row.id, { ...row.params, toolRequest: {} });
    }
    onClose();
  };

  const choose = (i) => { setMoved(true); setSelected(i); };
  // Up and down go to the nearest icon in the next row on screen.
  const vertical = (dir) => {
    const cells = [...listRef.current.querySelectorAll('[role="option"]')];
    const from = cells[current]?.getBoundingClientRect();
    if (!from) return;
    let best = -1, far = Infinity;
    cells.forEach((cell, i) => {
      const r = cell.getBoundingClientRect(), dy = (r.top - from.top) * dir;
      if (dy < 10) return;
      const d = dy * 4 + Math.abs(r.left - from.left);
      if (d < far) { far = d; best = i; }
    });
    if (best >= 0) choose(best);
  };

  const onInputKey = (e) => {
    const n = Math.max(flat.length, 1);
    if (e.key === 'ArrowDown') { e.preventDefault(); if (moved || q) vertical(1); else choose(0); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); vertical(-1); }
    else if (e.key === 'ArrowRight' && !query) { e.preventDefault(); choose(moved ? (current + 1) % n : 0); }
    else if (e.key === 'ArrowLeft' && !query) { e.preventDefault(); choose((current - 1 + n) % n); }
    else if (e.key === 'Home' && !query) { e.preventDefault(); choose(0); }
    else if (e.key === 'End' && !query) { e.preventDefault(); choose(flat.length - 1); }
    else if (e.key === 'Enter' && (moved || q)) { e.preventDefault(); run(chosen); }
  };
  const onPanelKey = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose(); return; }
    if (e.key === 'Tab') { e.preventDefault(); if (flat.length) choose((current + (e.shiftKey ? -1 : moved ? 1 : 0) + flat.length) % flat.length); }
  };

  const position = new Map(flat.map((row, i) => [row.key, i]));
  return (
    <div className="launcher" ref={panelRef} role="dialog" aria-modal="true" aria-label="All apps" onKeyDown={onPanelKey}
      onPointerDown={(e) => { if (!e.target.closest('button, input, label')) onClose(); }}
      onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); }}>
      <div className="launcher-in">
        <label className="launcher-search">
          <Icon name="search" size={20} />
          <input ref={inputRef} className="launcher-input" type="text" value={query}
            placeholder="Search" aria-label="Search apps, tools and pages"
            role="combobox" aria-expanded="true" aria-controls="launcher-list" aria-autocomplete="list"
            aria-activedescendant={(moved || q) && chosen ? `launcher-${chosen.key}` : undefined}
            onChange={(e) => { setQuery(e.target.value); setSelected(0); }} onKeyDown={onInputKey} />
          <button type="button" className="kbd launcher-esc" onClick={onClose} aria-label="Close" tabIndex={-1}>{isMobile ? 'Close' : 'Esc'}</button>
        </label>
        <div id="launcher-list" role="listbox" aria-label="Results" ref={listRef}>
          {flat.length === 0 && <p className="launcher-empty">Nothing matches. Try “game”, “ping” or “resume”.</p>}
          {visibleGroups.map((group) => (
            <div key={group.label} role="group" aria-label={group.label} className="launcher-group">
              <div className="launcher-heading" aria-hidden="true">{group.label}</div>
              <div className="launcher-grid">
                {group.rows.map((row) => {
                  const i = position.get(row.key);
                  return (
                    <button type="button" key={row.key} id={`launcher-${row.key}`} tabIndex={-1} style={appVars(row.color)}
                      role="option" aria-selected={(moved || !!q) && i === current} aria-label={row.title}
                      className="launcher-item" onPointerMove={() => { if (i !== current || !moved) choose(i); }}
                      onClick={() => run(row)}>
                      <span className="app-icon">{row.glyph ? <Icon name={row.glyph} size={26} /> : <AppArt name={row.art || row.key} />}</span>
                      <span className="launcher-title">{row.short || row.title}</span>
                      {row.hint && <span className="launcher-hint">{row.hint}</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default Launcher;
