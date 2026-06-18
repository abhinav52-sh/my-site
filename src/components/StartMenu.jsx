import React, { useState, forwardRef } from 'react';
import { useOS } from '../context/OSContext';
import { fileSystem } from '../data/filesystem';
import { USER_PROFILE } from '../data/userProfile';

// Ordered sections shown in the Pinned tab
const PINNED_SECTIONS = [
  {
    label: 'Portfolio',
    ids: ['about', 'contact', 'projects', 'skills'],
  },
  {
    label: 'Tools',
    ids: ['terminal', 'notepad', 'settings'],
  },
  {
    label: 'Games',
    ids: ['game_snake', 'game_2048', 'game_tictactoe', 'game_maze', 'game_tetris'],
  },
  {
    label: 'Research & Projects',
    ids: ['proj_apt', 'proj_helmet', 'proj_capstone', 'proj_robot', 'proj_dev'],
  },
];

const getGreeting = () => {
  const h = new Date().getHours();
  if (h < 12) return 'Good Morning';
  if (h < 18) return 'Good Afternoon';
  return 'Good Evening';
};

const StartMenu = forwardRef(({ isOpen, onClose, toggleLogout }, ref) => {
  const { openApp, hiddenApps, isMobile, layoutMode } = useOS();
  // Win11 / macOS layouts have a centered taskbar — anchor the menu to match
  const centered = isMobile || layoutMode === 'win11' || layoutMode === 'macos';
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState('pinned');

  const allApps = Object.keys(fileSystem).filter(
    key => fileSystem[key].startMenu && fileSystem[key].type !== 'properties'
  );

  const searchResults = searchQuery
    ? allApps.filter(id =>
        fileSystem[id].title.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : [];

  if (!isOpen) return null;

  const launch = (appId) => { openApp(appId); onClose(); };

  return (
    <div
      ref={ref}
      className="start-menu-container"
      onClick={e => e.stopPropagation()}
      style={{
        position: 'fixed',
        bottom: layoutMode === 'macos' ? '86px' : '70px',
        left: centered ? '50%' : '10px',
        width: isMobile ? '90vw' : '390px',
        height: '580px',
        maxHeight: '82vh',
        transform: centered ? 'translateX(-50%)' : 'none',
        background: 'var(--os-theme-card-bg, rgba(22,22,28,0.92))',
        backdropFilter: 'blur(40px)',
        border: '1px solid rgba(255,255,255,0.08)',
        borderRadius: '16px',
        display: 'flex',
        flexDirection: 'column',
        zIndex: 5001,
        boxShadow: '0 24px 60px rgba(0,0,0,0.6)',
        animation: 'slideUpFade 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
        overflow: 'hidden',
      }}
    >
      {/* ── Header ──────────────────────────────── */}
      <div style={{ padding: '18px 18px 12px 18px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
        <div style={{ fontSize: '20px', fontWeight: 800, marginBottom: '2px', background: 'linear-gradient(to right, #fff, #aaa)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
          {getGreeting()}!
        </div>
        <div style={{ fontSize: '11px', color: '#555', marginBottom: '13px' }}>
          Explore Abhinav's portfolio
        </div>

        {/* Search */}
        <div style={{ position: 'relative' }}>
          <span style={{ position: 'absolute', left: '11px', top: '50%', transform: 'translateY(-50%)', color: '#555', fontSize: '14px', pointerEvents: 'none' }}>⌕</span>
          <input
            type="text"
            placeholder="Search apps…"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            autoFocus
            style={{
              width: '100%', boxSizing: 'border-box',
              padding: '9px 10px 9px 32px',
              borderRadius: '9px',
              border: '1px solid rgba(255,255,255,0.09)',
              background: 'rgba(0,0,0,0.25)',
              color: '#fff', fontSize: '13px', outline: 'none',
              transition: 'border-color 0.2s',
            }}
            onFocus={e => e.target.style.borderColor = 'var(--os-theme-accent, #3daee9)'}
            onBlur={e => e.target.style.borderColor = 'rgba(255,255,255,0.09)'}
          />
        </div>
      </div>

      {/* ── Tabs ────────────────────────────────── */}
      {!searchQuery && (
        <div style={{ display: 'flex', padding: '0 18px', gap: '4px', marginTop: '10px' }}>
          {['pinned', 'all'].map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              style={{
                padding: '6px 14px', borderRadius: '7px', border: 'none', cursor: 'pointer',
                fontSize: '12px', fontWeight: 600, transition: 'all 0.18s', fontFamily: 'inherit',
                background: activeTab === tab ? 'rgba(255,255,255,0.1)' : 'transparent',
                color: activeTab === tab ? '#fff' : '#666',
              }}
            >
              {tab === 'pinned' ? 'Pinned' : 'All Apps'}
            </button>
          ))}
        </div>
      )}

      {/* ── Body ────────────────────────────────── */}
      <div className="custom-scrollbar" style={{ flex: 1, overflowY: 'auto', padding: '10px 14px 12px 14px' }}>

        {/* Search results */}
        {searchQuery && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
            {searchResults.length === 0
              ? <div style={{ color: '#555', fontSize: '13px', textAlign: 'center', padding: '20px' }}>No apps found</div>
              : searchResults.map(id => <AppListRow key={id} id={id} launch={launch} hiddenApps={hiddenApps} />)
            }
          </div>
        )}

        {/* Pinned — sectioned */}
        {!searchQuery && activeTab === 'pinned' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            {PINNED_SECTIONS.map(section => {
              const visible = section.ids.filter(id => fileSystem[id]);
              if (!visible.length) return null;
              return (
                <div key={section.label}>
                  <div style={{ fontSize: '10px', color: '#444', fontWeight: 700, letterSpacing: '1px', marginBottom: '8px', paddingLeft: '4px' }}>
                    {section.label.toUpperCase()}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '4px' }}>
                    {visible.map(id => (
                      <AppGridItem key={id} id={id} launch={launch} hiddenApps={hiddenApps} />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* All Apps — alphabetical list */}
        {!searchQuery && activeTab === 'all' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
            {[...allApps]
              .sort((a, b) => fileSystem[a].title.localeCompare(fileSystem[b].title))
              .map(id => <AppListRow key={id} id={id} launch={launch} hiddenApps={hiddenApps} />)
            }
          </div>
        )}
      </div>

      {/* ── Footer ──────────────────────────────── */}
      <div style={{
        padding: '12px 16px',
        borderTop: '1px solid rgba(255,255,255,0.05)',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        background: 'rgba(0,0,0,0.18)',
      }}>
        <div
          onClick={() => launch('about')}
          className="start-menu-footer-item"
          style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', padding: '6px 8px', borderRadius: '8px', transition: 'background 0.2s' }}
        >
          <div style={{
            width: '34px', height: '34px', borderRadius: '50%',
            background: 'linear-gradient(135deg, var(--os-theme-accent, #3daee9), #2c3e50)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontWeight: 'bold', color: '#fff', fontSize: '13px', boxShadow: '0 2px 8px rgba(0,0,0,0.3)',
          }}>
            {USER_PROFILE.initials}
          </div>
          <div>
            <div style={{ fontSize: '13px', fontWeight: 600, color: '#fff' }}>{USER_PROFILE.name}</div>
            <div style={{ fontSize: '11px', color: '#555' }}>{USER_PROFILE.role}</div>
          </div>
        </div>

        <div
          onClick={toggleLogout}
          className="start-menu-footer-item"
          title="Power Options"
          style={{ padding: '8px', borderRadius: '8px', cursor: 'pointer', transition: 'background 0.2s' }}
        >
          <svg width="18" height="18" fill="none" stroke="#ff5f56" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round">
            <path d="M18.36 6.64a9 9 0 1 1-12.73 0" /><line x1="12" y1="2" x2="12" y2="12" />
          </svg>
        </div>
      </div>

      <style>{`
        .start-menu-footer-item:hover { background: rgba(255,255,255,0.07) !important; }
        @keyframes slideUpFade {
          from { opacity: 0; transform: translateY(16px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
});

/* ── App grid cell (pinned view) ───────────────── */
const AppGridItem = ({ id, launch, hiddenApps }) => {
  const app = fileSystem[id];
  const [hov, setHov] = useState(false);
  if (!app) return null;
  return (
    <div
      onClick={() => launch(id)}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px',
        padding: '10px 6px', borderRadius: '10px', cursor: 'pointer', textAlign: 'center',
        background: hov ? 'rgba(255,255,255,0.09)' : 'transparent',
        transition: 'background 0.15s, transform 0.15s',
        transform: hov ? 'translateY(-2px)' : 'none',
        opacity: hiddenApps.includes(id) ? 0.45 : 1,
        filter: hiddenApps.includes(id) ? 'grayscale(100%)' : 'none',
      }}
    >
      <div style={{ width: '44px', height: '44px', background: 'rgba(255,255,255,0.06)', borderRadius: '11px', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 3px 8px rgba(0,0,0,0.25)' }}>
        <img src={app.icon} width="28" height="28" alt={app.title} />
      </div>
      <span style={{ fontSize: '11px', color: '#bbb', lineHeight: 1.2, maxWidth: '70px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {app.title}
      </span>
    </div>
  );
};

/* ── App list row (all apps / search view) ─────── */
const AppListRow = ({ id, launch, hiddenApps }) => {
  const app = fileSystem[id];
  const [hov, setHov] = useState(false);
  if (!app) return null;
  return (
    <div
      onClick={() => launch(id)}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        display: 'flex', alignItems: 'center', gap: '12px', padding: '8px 10px',
        borderRadius: '8px', cursor: 'pointer',
        background: hov ? 'rgba(255,255,255,0.08)' : 'transparent',
        transition: 'background 0.15s',
        opacity: hiddenApps.includes(id) ? 0.45 : 1,
        filter: hiddenApps.includes(id) ? 'grayscale(100%)' : 'none',
      }}
    >
      <img src={app.icon} width="24" height="24" alt={app.title} />
      <span style={{ fontSize: '13px', color: '#ccc', fontWeight: 500 }}>{app.title}</span>
      {app.category && (
        <span style={{ marginLeft: 'auto', fontSize: '10px', color: '#444', textTransform: 'capitalize' }}>{app.category}</span>
      )}
    </div>
  );
};

export default StartMenu;
