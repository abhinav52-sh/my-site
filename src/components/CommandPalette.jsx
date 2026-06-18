import React, { useState, useEffect, useRef } from 'react';
import { useOS } from '../context/OSContext';
import { fileSystem } from '../data/filesystem';
import { THEMES, THEME_ORDER } from '../data/themes';


const ALL_APPS = Object.keys(fileSystem)
  .filter(key => fileSystem[key].startMenu)
  .map(id => ({ id, ...fileSystem[id] }));

// Mounted only while open (see App.jsx), so query/selection state is always fresh
const CommandPalette = ({ onClose }) => {
  const {
    openApp, updateOSTheme, soundEnabled, toggleSound, particlesEnabled, toggleParticles,
    osTheme, layoutMode, activeId, notify, canInstall, promptInstall,
  } = useOS();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef(null);
  const listRef = useRef(null);

  // Builds a shareable deep link reproducing the current theme/layout/app
  // (see "Deep linking" in README.md)
  const copySetupLink = async () => {
    const params = new URLSearchParams();
    if (osTheme !== 'default') params.set('theme', osTheme);
    if (layoutMode !== 'default') params.set('layout', layoutMode);
    if (activeId) params.set('open', activeId);
    const url = `${window.location.origin}/${params.size ? '?' + params.toString() : ''}`;
    try {
      await navigator.clipboard.writeText(url);
      notify('Link copied — opens this exact setup', '🔗');
    } catch {
      notify('Could not access clipboard', '⚠️');
    }
  };

  // Quick actions + theme entries — only surfaced while searching, so the
  // default list stays a clean app launcher.
  const extras = [
    { id: 'action_resume', title: 'Open Resume (PDF)', emoji: '📄', category: 'action', run: () => window.open('/resume.pdf', '_blank', 'noopener,noreferrer') },
    { id: 'action_share', title: 'Copy Link to This Setup', emoji: '🔗', category: 'action', run: copySetupLink },
    ...(canInstall ? [{ id: 'action_install', title: 'Install AbhinavOS as App', emoji: '📦', category: 'action', run: promptInstall }] : []),
    { id: 'action_sound', title: soundEnabled ? 'Sound Effects: Turn Off' : 'Sound Effects: Turn On', emoji: '🔊', category: 'action', run: toggleSound },
    { id: 'action_particles', title: particlesEnabled ? 'Particles: Turn Off' : 'Particles: Turn On', emoji: '✨', category: 'action', run: toggleParticles },
    ...THEME_ORDER.map(key => ({
      id: `theme_${key}`,
      title: `Theme: ${THEMES[key].name}`,
      emoji: '🎨',
      category: 'theme',
      swatch: THEMES[key].accent,
      run: () => updateOSTheme(key),
    })),
  ];

  const filtered = query.trim()
    ? [...ALL_APPS, ...extras].filter(item => item.title.toLowerCase().includes(query.toLowerCase()))
    : ALL_APPS;

  useEffect(() => {
    const el = listRef.current?.children[selectedIndex];
    el?.scrollIntoView({ block: 'nearest' });
  }, [selectedIndex]);

  const launch = (item) => {
    if (item.run) item.run();
    else openApp(item.id);
    onClose();
  };

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setSelectedIndex(i => Math.min(i + 1, filtered.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSelectedIndex(i => Math.max(i - 1, 0)); }
    else if (e.key === 'Enter') { if (filtered[selectedIndex]) launch(filtered[selectedIndex]); }
    else if (e.key === 'Escape') onClose();
  };

  return (
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 9000,
        background: 'rgba(0,0,0,0.55)',
        backdropFilter: 'blur(10px)',
        display: 'flex', alignItems: 'flex-start', justifyContent: 'center',
        paddingTop: '14vh',
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: '560px', maxWidth: '92vw',
          background: 'rgba(14,14,20,0.97)',
          border: '1px solid rgba(255,255,255,0.1)',
          borderRadius: '16px',
          boxShadow: '0 32px 80px rgba(0,0,0,0.8), 0 0 0 1px rgba(255,255,255,0.03)',
          overflow: 'hidden',
          animation: 'cpIn 0.18s cubic-bezier(0.16,1,0.3,1)',
        }}
        onClick={e => e.stopPropagation()}
      >
        {/* Search input */}
        <div style={{ display: 'flex', alignItems: 'center', padding: '15px 18px', borderBottom: '1px solid rgba(255,255,255,0.07)', gap: '12px' }}>
          <span style={{ fontSize: '18px', color: '#555', flexShrink: 0 }}>⌕</span>
          <input
            ref={inputRef}
            type="text"
            placeholder="Search apps, themes, actions…"
            value={query}
            autoFocus
            onChange={e => { setQuery(e.target.value); setSelectedIndex(0); }}
            onKeyDown={handleKeyDown}
            style={{
              flex: 1, background: 'transparent', border: 'none', outline: 'none',
              color: '#fff', fontSize: '16px', fontFamily: 'inherit',
              caretColor: 'var(--os-theme-accent, #3daee9)',
            }}
          />
          <kbd style={{ fontSize: '10px', color: '#3a3a3a', background: 'rgba(255,255,255,0.05)', padding: '3px 8px', borderRadius: '5px', border: '1px solid rgba(255,255,255,0.07)', fontFamily: 'inherit', flexShrink: 0 }}>ESC</kbd>
        </div>

        {/* Results list */}
        <div ref={listRef} style={{ maxHeight: '380px', overflowY: 'auto' }}>
          {filtered.length === 0 && (
            <div style={{ padding: '28px', textAlign: 'center', color: '#444', fontSize: '14px' }}>No results — try an app name, "theme" or "resume"</div>
          )}
          {filtered.map((app, i) => (
            <div
              key={app.id}
              onClick={() => launch(app)}
              onMouseEnter={() => setSelectedIndex(i)}
              style={{
                display: 'flex', alignItems: 'center', gap: '13px', padding: '10px 18px',
                cursor: 'pointer',
                background: i === selectedIndex ? 'color-mix(in srgb, var(--os-theme-accent, #3daee9) 10%, transparent)' : 'transparent',
                borderLeft: `2px solid ${i === selectedIndex ? 'var(--os-theme-accent, #3daee9)' : 'transparent'}`,
                transition: 'background 0.1s',
              }}
            >
              {app.emoji
                ? <span style={{ width: '22px', textAlign: 'center', fontSize: '16px', flexShrink: 0 }}>{app.emoji}</span>
                : <img src={app.icon} width="22" height="22" alt="" style={{ opacity: 0.9, flexShrink: 0 }} />
              }
              <span style={{ flex: 1, fontSize: '14px', color: '#ddd', fontWeight: 500 }}>{app.title}</span>
              {app.swatch && (
                <span style={{ width: '14px', height: '14px', borderRadius: '50%', background: app.swatch, border: '1px solid rgba(255,255,255,0.2)', flexShrink: 0 }} />
              )}
              {app.category && (
                <span style={{ fontSize: '10px', color: '#444', background: 'rgba(255,255,255,0.05)', padding: '2px 8px', borderRadius: '4px', textTransform: 'capitalize', flexShrink: 0 }}>
                  {app.category}
                </span>
              )}
              {i === selectedIndex && (
                <kbd style={{ fontSize: '10px', color: '#3a3a3a', background: 'rgba(255,255,255,0.05)', padding: '2px 7px', borderRadius: '4px', border: '1px solid rgba(255,255,255,0.07)', fontFamily: 'inherit', flexShrink: 0 }}>↵</kbd>
              )}
            </div>
          ))}
        </div>

        {/* Footer hints */}
        <div style={{ padding: '9px 18px', borderTop: '1px solid rgba(255,255,255,0.05)', display: 'flex', alignItems: 'center', gap: '14px' }}>
          <span style={{ fontSize: '11px', color: '#333' }}>↑↓ navigate</span>
          <span style={{ fontSize: '11px', color: '#333' }}>↵ open</span>
          <span style={{ fontSize: '11px', color: '#333' }}>ESC close</span>
          <span style={{ marginLeft: 'auto', fontSize: '11px', color: '#2a2a2a', background: 'rgba(255,255,255,0.04)', padding: '2px 8px', borderRadius: '4px' }}>Ctrl + K</span>
        </div>
      </div>

      <style>{`
        @keyframes cpIn {
          from { opacity: 0; transform: translateY(-14px) scale(0.97); }
          to   { opacity: 1; transform: translateY(0) scale(1); }
        }
      `}</style>
    </div>
  );
};

export default CommandPalette;
