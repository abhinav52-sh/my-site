import React, { useState, useEffect, useRef } from 'react';
import { useOS } from '../context/OSContext';
import StartMenu from './StartMenu';
import CalendarWidget from './CalendarWidget';

/* ─── Shared constants ─────────────────────────────────────────── */
const ICON_SIZE = 24;   // img px for default layout
const W11_ICON = 22;    // img px for Win11
const MAC_ICON = 30;    // img px for macOS dock (normal state)

/* ─── macOS dock item with smooth hover scale ───────────────────── */
const MacDockItem = ({ win, isActive, onClick }) => {
  const [hov, setHov] = useState(false);
  return (
    <div
      title={win.title}
      onClick={onClick}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', cursor: 'pointer' }}
    >
      <div style={{
        width: hov ? '56px' : '48px',
        height: hov ? '56px' : '48px',
        borderRadius: '14px',
        background: isActive ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.08)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        transform: hov ? 'translateY(-8px)' : 'translateY(0)',
        transition: 'all 0.15s ease',
        boxShadow: isActive
          ? '0 0 0 1.5px var(--os-theme-accent, #3daee9), 0 6px 16px rgba(0,0,0,0.35)'
          : '0 3px 10px rgba(0,0,0,0.25)',
      }}>
        <img src={win.icon} alt={win.title}
          style={{ width: hov ? '34px' : '28px', height: hov ? '34px' : '28px', objectFit: 'contain', transition: '0.15s ease' }} />
      </div>
      {/* Indicator dot */}
      <div style={{
        width: '4px', height: '4px', borderRadius: '50%',
        background: isActive ? 'var(--os-theme-accent, #3daee9)' : 'rgba(255,255,255,0.3)',
        transition: '0.2s'
      }} />
    </div>
  );
};

/* ─── Win11 task button ─────────────────────────────────────────── */
const W11TaskBtn = ({ win, isActive, onClick }) => {
  const [hov, setHov] = useState(false);
  return (
    <div
      title={win.title}
      onClick={onClick}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        width: '44px', height: '44px', borderRadius: '10px',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        cursor: 'pointer', position: 'relative', flexShrink: 0,
        background: isActive ? 'rgba(255,255,255,0.13)' : hov ? 'rgba(255,255,255,0.08)' : 'transparent',
        transition: 'background 0.15s',
      }}
    >
      <img src={win.icon} alt={win.title}
        style={{ width: '28px', height: '28px', objectFit: 'contain' }} />
      {/* Active indicator — absolute so it doesn't shrink the icon area */}
      <div style={{
        position: 'absolute', bottom: '4px', left: '50%', transform: 'translateX(-50%)',
        height: '3px', borderRadius: '2px',
        width: isActive ? '16px' : hov ? '8px' : '0px',
        background: 'var(--os-theme-accent, #3daee9)',
        transition: 'width 0.2s ease',
      }} />
    </div>
  );
};

/* ─── Default layout task button ────────────────────────────────── */
const DefaultTaskBtn = ({ win, isActive, onClick, showName, isMobile }) => (
  <div
    title={win.title}
    onClick={onClick}
    style={{
      minWidth: '40px', maxWidth: '170px', height: '36px', padding: '0 10px',
      background: isActive ? 'color-mix(in srgb, var(--os-theme-accent, #3daee9) 18%, transparent)' : 'rgba(255,255,255,0.05)',
      borderRadius: '6px', display: 'flex', alignItems: 'center', gap: '8px',
      cursor: 'pointer',
      borderBottom: isActive ? '2px solid var(--os-theme-accent, #3daee9)' : '2px solid transparent',
      transition: '0.2s', flexShrink: 0,
    }}
    onMouseEnter={e => { if (!isActive) e.currentTarget.style.background = 'rgba(255,255,255,0.1)'; }}
    onMouseLeave={e => { if (!isActive) e.currentTarget.style.background = 'rgba(255,255,255,0.05)'; }}
  >
    <img src={win.icon} alt={win.title}
      style={{ width: `${ICON_SIZE}px`, height: `${ICON_SIZE}px`, objectFit: 'contain', flexShrink: 0 }} />
    {showName && !isMobile && (
      <span style={{ fontSize: '13px', color: 'var(--os-theme-text, #ddd)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 }}>
        {win.title}
      </span>
    )}
  </div>
);

/* ─── Start button glyph ────────────────────────────────────────── */
const StartIcon = ({ size = 22 }) => (
  <svg viewBox="0 0 24 24" style={{ width: size, height: size, fill: 'var(--os-theme-text, #fff)' }}>
    <path d="M12,2L2,22H22L12,2M12,6L18,18H6L12,6Z" />
  </svg>
);

/* ─── Divider ───────────────────────────────────────────────────── */
const Divider = ({ vertical = true, length = '28px' }) => (
  <div style={{
    width: vertical ? '1px' : length,
    height: vertical ? length : '1px',
    background: 'rgba(255,255,255,0.12)',
    flexShrink: 0,
    margin: vertical ? '0 4px' : '4px 0',
  }} />
);

/* ═══════════════════════════════════════════════════════════════ */
const Taskbar = () => {
  const {
    windows, activeId, restoreApp, minimizeApp,
    taskbarConfig, isMobile, layoutMode,
    shutdown, toggleCmdPalette,
  } = useOS();

  const [time, setTime] = useState(new Date());
  const [menuOpen, setMenuOpen] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  const calendarRef = useRef(null);
  const clockRef = useRef(null);
  const startRef = useRef(null);
  const startBtnRef = useRef(null);

  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (calendarOpen && calendarRef.current && !calendarRef.current.contains(e.target)
        && clockRef.current && !clockRef.current.contains(e.target)) {
        setCalendarOpen(false);
      }
      if (menuOpen && startRef.current && !startRef.current.contains(e.target)
        && startBtnRef.current && !startBtnRef.current.contains(e.target)) {
        if (!showLogoutModal) setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [calendarOpen, menuOpen, showLogoutModal]);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Meta') setMenuOpen(p => !p); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleTaskClick = (id) => {
    const win = windows.find(w => w.id === id);
    if (win.minimized || activeId !== id) restoreApp(id);
    else minimizeApp(id);
  };

  const toggleMenu = () => { setMenuOpen(p => !p); setCalendarOpen(false); };
  const toggleCal = () => { if (taskbarConfig.enableCalendar) { setCalendarOpen(p => !p); setMenuOpen(false); } };

  /* ── Shared sub-widgets ── */
  const startMenuEl = (
    <StartMenu ref={startRef} isOpen={menuOpen}
      onClose={() => setMenuOpen(false)}
      toggleLogout={() => { setMenuOpen(false); setShowLogoutModal(true); }} />
  );

  const calendarEl = taskbarConfig.enableCalendar ? (
    <div ref={calendarRef}>
      {calendarOpen && <CalendarWidget date={time} layoutMode={layoutMode} />}
    </div>
  ) : null;

  const logoutModal = showLogoutModal ? (
    <div style={{
      position: 'fixed', inset: 0,
      background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(6px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999
    }}>
      <div style={{
        background: 'var(--os-theme-card-bg, #1c1c1e)', width: '340px', padding: '28px',
        borderRadius: '16px', border: '1px solid rgba(255,255,255,0.1)',
        boxShadow: '0 24px 64px rgba(0,0,0,0.7)', textAlign: 'center',
        color: 'var(--os-theme-text, #fff)'
      }}>
        <div style={{ fontSize: '22px', fontWeight: 700, marginBottom: '6px' }}>AbhinavOS</div>
        <p style={{ color: '#888', fontSize: '14px', margin: '0 0 24px' }}>Shut down the system?</p>
        <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
          <button onClick={() => setShowLogoutModal(false)}
            style={{ padding: '10px 22px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.1)', background: 'rgba(255,255,255,0.07)', color: '#fff', cursor: 'pointer', fontWeight: 600 }}>
            Cancel
          </button>
          <button onClick={() => shutdown()}
            style={{ padding: '10px 22px', borderRadius: '8px', border: 'none', background: '#e74c3c', color: '#fff', cursor: 'pointer', fontWeight: 600 }}>
            Shut Down
          </button>
        </div>
      </div>
    </div>
  ) : null;

  /* ════════════════════════════════
     macOS LAYOUT
  ════════════════════════════════ */
  if (layoutMode === 'macos') {
    return (
      <>
        {startMenuEl}
        {calendarEl}
        {logoutModal}

        {/* ── Top Menu Bar ── */}
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, height: '28px',
          background: 'rgba(10,10,14,0.92)',
          backdropFilter: 'blur(30px) saturate(180%)',
          borderBottom: '1px solid rgba(255,255,255,0.07)',
          display: 'flex', alignItems: 'center', padding: '0 14px',
          zIndex: 5000, userSelect: 'none', gap: '0',
        }}>
          {/* Logo / home */}
          <span ref={startBtnRef} onClick={toggleMenu}
            style={{ fontSize: '16px', marginRight: '12px', cursor: 'pointer', lineHeight: 1, opacity: 0.9 }}>
            🌀
          </span>
          <span style={{ fontSize: '13px', fontWeight: 700, color: '#fff', marginRight: '18px' }}>
            AbhinavOS
          </span>
          {['File', 'Edit', 'View', 'Help'].map(m => (
            <span key={m}
              style={{ fontSize: '13px', color: 'rgba(255,255,255,0.65)', marginRight: '14px', cursor: 'default', padding: '2px 6px', borderRadius: '4px' }}
              onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.12)'}
              onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
            >{m}</span>
          ))}
          <div style={{ flex: 1 }} />
          {/* System tray icons */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '13px', color: 'rgba(255,255,255,0.7)' }}>
            <span title="Volume">🔊</span>
            <span title="WiFi">📶</span>
            {/* Clock clickable */}
            <div ref={clockRef} onClick={toggleCal}
              style={{ cursor: 'pointer', fontWeight: 500, fontSize: '12px', color: '#fff', padding: '2px 6px', borderRadius: '4px', background: calendarOpen ? 'rgba(255,255,255,0.15)' : 'transparent', transition: '0.15s' }}
              onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.12)'}
              onMouseLeave={e => e.currentTarget.style.background = calendarOpen ? 'rgba(255,255,255,0.15)' : 'transparent'}
            >
              {time.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}
              {' '}
              {time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </div>
          </div>
        </div>

        {/* ── Floating Dock ── */}
        <div data-context="taskbar" style={{
          position: 'fixed', bottom: '8px', left: '50%', transform: 'translateX(-50%)',
          background: 'rgba(255,255,255,0.13)',
          backdropFilter: 'blur(40px) saturate(200%)',
          border: '1px solid rgba(255,255,255,0.2)',
          borderRadius: '22px',
          padding: '8px 14px 4px',
          display: 'flex', alignItems: 'flex-end', gap: '6px',
          zIndex: 5000,
          boxShadow: '0 8px 40px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.18)',
        }}>
          {/* Home button */}
          <div
            ref={startBtnRef}
            onClick={toggleMenu}
            title="Start"
            style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', cursor: 'pointer' }}
          >
            <div style={{
              width: '48px', height: '48px', borderRadius: '14px',
              background: menuOpen ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.1)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              transition: '0.15s',
            }}
              onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-6px) scale(1.1)'}
              onMouseLeave={e => e.currentTarget.style.transform = ''}
            >
              <StartIcon size={26} />
            </div>
            <div style={{ width: '4px', height: '4px', borderRadius: '50%', background: 'rgba(255,255,255,0.4)' }} />
          </div>

          {/* Divider before open apps */}
          {windows.length > 0 && <Divider length="42px" />}

          {windows.map(win => (
            <MacDockItem
              key={win.id}
              win={win}
              isActive={activeId === win.id && !win.minimized}
              onClick={() => handleTaskClick(win.id)}
            />
          ))}
        </div>
      </>
    );
  }

  /* ════════════════════════════════
     Windows 11 LAYOUT
  ════════════════════════════════ */
  if (layoutMode === 'win11') {
    return (
      <>
        {startMenuEl}
        {calendarEl}
        {logoutModal}

        <div data-context="taskbar" style={{
          position: 'fixed', bottom: '8px',
          left: '50%', transform: 'translateX(-50%)',
          height: '54px',
          background: 'var(--os-theme-card-bg, rgba(18,18,24,0.9))',
          backdropFilter: 'blur(30px) saturate(180%)',
          border: '1px solid rgba(255,255,255,0.1)',
          borderRadius: '16px',
          display: 'flex', alignItems: 'center',
          padding: '5px 10px', gap: '2px',
          zIndex: 5000,
          boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
        }}>
          {/* Start */}
          <div
            ref={startBtnRef}
            onClick={toggleMenu}
            title="Start"
            style={{
              width: '44px', height: '44px', borderRadius: '10px',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              cursor: 'pointer', flexShrink: 0,
              background: menuOpen ? 'rgba(255,255,255,0.15)' : 'transparent',
              transition: 'background 0.15s',
            }}
            onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.1)'}
            onMouseLeave={e => e.currentTarget.style.background = menuOpen ? 'rgba(255,255,255,0.15)' : 'transparent'}
          >
            <StartIcon size={22} />
          </div>

          {/* Search */}
          <div
            onClick={toggleCmdPalette}
            title="Search apps  (Ctrl+K)"
            style={{
              width: '44px', height: '44px', borderRadius: '10px',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              cursor: 'pointer', flexShrink: 0,
              color: 'rgba(255,255,255,0.5)',
              transition: 'background 0.15s, color 0.15s',
            }}
            onMouseEnter={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.1)'; e.currentTarget.style.color = '#fff'; }}
            onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'rgba(255,255,255,0.5)'; }}
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
          </div>

          {windows.length > 0 && <Divider />}

          {/* Open apps */}
          {windows.map(win => (
            <W11TaskBtn
              key={win.id}
              win={win}
              isActive={activeId === win.id}
              onClick={() => handleTaskClick(win.id)}
            />
          ))}

          {/* Clock */}
          {taskbarConfig.showClock && (
            <>
              <Divider />
              <div
                ref={clockRef}
                onClick={toggleCal}
                style={{
                  padding: '4px 12px', cursor: taskbarConfig.enableCalendar ? 'pointer' : 'default',
                  textAlign: 'center', borderRadius: '8px', flexShrink: 0,
                  background: calendarOpen ? 'rgba(255,255,255,0.1)' : 'transparent',
                  transition: 'background 0.15s',
                }}
                onMouseEnter={e => { if (taskbarConfig.enableCalendar) e.currentTarget.style.background = 'rgba(255,255,255,0.08)'; }}
                onMouseLeave={e => e.currentTarget.style.background = calendarOpen ? 'rgba(255,255,255,0.1)' : 'transparent'}
              >
                <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--os-theme-text, #fff)', lineHeight: 1.2 }}>
                  {time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </div>
                <div style={{ fontSize: '10px', color: 'var(--os-theme-text-secondary, rgba(255,255,255,0.5))', lineHeight: 1.2 }}>
                  {time.toLocaleDateString([], { month: 'numeric', day: 'numeric' })}
                </div>
              </div>
            </>
          )}
        </div>
      </>
    );
  }

  /* ════════════════════════════════
     DEFAULT LAYOUT
  ════════════════════════════════ */
  return (
    <>
      {startMenuEl}
      {calendarEl}
      {logoutModal}

      <div data-context="taskbar" style={{
        position: 'fixed', bottom: '6px', left: '6px', right: '6px', height: '50px',
        background: 'var(--os-theme-card-bg, rgba(20,20,20,0.82))',
        backdropFilter: 'blur(20px)',
        border: '1px solid rgba(255,255,255,0.08)',
        borderRadius: '12px',
        display: 'flex', alignItems: 'center', padding: '0 10px', gap: '6px',
        zIndex: 5000, transition: 'background 0.5s ease',
      }}>
        {/* Start */}
        <div
          ref={startBtnRef}
          onClick={toggleMenu}
          style={{
            width: '36px', height: '36px', flexShrink: 0,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'pointer', borderRadius: '8px', marginRight: '8px',
            background: menuOpen ? 'color-mix(in srgb, var(--os-theme-accent, #3daee9) 25%, transparent)' : 'transparent',
            transition: '0.2s',
          }}
          onMouseEnter={e => { if (!menuOpen) e.currentTarget.style.background = 'rgba(255,255,255,0.1)'; }}
          onMouseLeave={e => { if (!menuOpen) e.currentTarget.style.background = 'transparent'; }}
        >
          <StartIcon size={22} />
        </div>

        {/* Search / Command Palette button — next to Start, like Windows */}
        <div
          onClick={toggleCmdPalette}
          title="Search apps  (Ctrl+K)"
          style={{
            width: '32px', height: '32px', flexShrink: 0,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'pointer', borderRadius: '8px', marginRight: '8px',
            color: 'rgba(255,255,255,0.45)',
            transition: '0.2s',
          }}
          onMouseEnter={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.1)'; e.currentTarget.style.color = '#fff'; }}
          onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'rgba(255,255,255,0.45)'; }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
        </div>

        {/* Open windows */}
        <div style={{ display: 'flex', gap: '4px', flexGrow: 1, overflow: 'hidden' }}>
          {windows.map(win => (
            <DefaultTaskBtn
              key={win.id}
              win={win}
              isActive={activeId === win.id}
              onClick={() => handleTaskClick(win.id)}
              showName={taskbarConfig.showAppNames}
              isMobile={isMobile}
            />
          ))}
        </div>

        {/* Clock */}
        {taskbarConfig.showClock && (
          <div
            ref={clockRef}
            onClick={toggleCal}
            style={{
              fontSize: '13px', color: 'var(--os-theme-text, #ccc)',
              cursor: taskbarConfig.enableCalendar ? 'pointer' : 'default',
              padding: '5px 10px', borderRadius: '6px', flexShrink: 0,
              background: calendarOpen ? 'color-mix(in srgb, var(--os-theme-accent, #3daee9) 15%, transparent)' : 'transparent',
              textAlign: 'center', lineHeight: 1.25,
              transition: 'background 0.2s, color 0.5s',
            }}
          >
            <div style={{ fontSize: '14px', fontWeight: 'bold' }}>
              {time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </div>
            <div style={{ fontSize: '10px', color: 'var(--os-theme-text-secondary, #777)' }}>
              {time.toLocaleDateString()}
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export default Taskbar;
