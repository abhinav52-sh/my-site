import React, { useEffect, useState } from 'react';

// Mounted only while open (see Taskbar), so initial state is always fresh
const CalendarWidget = ({ isOpen = true, date: initialDate, layoutMode = 'default' }) => {
  const [currentTime, setCurrentTime] = useState(new Date());
  const [viewDate, setViewDate] = useState(initialDate || new Date());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const days = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
  const getDaysInMonth = (d) => new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  const getFirstDay = (d) => new Date(d.getFullYear(), d.getMonth(), 1).getDay();

  const daysInMonth = getDaysInMonth(viewDate);
  const firstDay = getFirstDay(viewDate);
  const currentDay = currentTime.getDate();
  const isCurrentMonth = viewDate.getMonth() === currentTime.getMonth() && viewDate.getFullYear() === currentTime.getFullYear();

  const blanks = Array(firstDay).fill(null);
  const monthDays = Array.from({ length: daysInMonth }, (_, i) => i + 1);
  const totalCells = blanks.length + monthDays.length;
  const emptyCells = Array(42 - totalCells).fill(null);

  const changeMonth = (offset) => {
    const newDate = new Date(viewDate);
    newDate.setMonth(newDate.getMonth() + offset);
    setViewDate(newDate);
  };

  // Position based on layout; entrance handled by the calIn keyframe
  const posStyle = (() => {
    if (layoutMode === 'macos') {
      return { top: '36px', right: '10px', bottom: 'auto' };
    }
    if (layoutMode === 'win11') {
      return { bottom: '70px', left: '50%', right: 'auto', transform: 'translateX(-50%)' };
    }
    return { bottom: '70px', right: '10px' };
  })();

  if (!isOpen) return null;

  return (
    <div
      className="calendar-widget"
      onClick={(e) => e.stopPropagation()}
      style={{
        position: 'fixed',
        width: '300px',
        background: 'var(--os-theme-card-bg, rgba(22, 22, 28, 0.92))',
        backdropFilter: 'blur(40px) saturate(160%)',
        border: '1px solid rgba(255,255,255,0.1)',
        borderRadius: '16px',
        padding: '18px',
        animation: 'calIn 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
        transition: 'background 0.5s ease',
        zIndex: 5001,
        boxShadow: '0 20px 50px rgba(0,0,0,0.5)',
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
        ...posStyle
      }}
    >
      {/* Clock */}
      <div style={{ paddingBottom: '14px', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px' }}>
          <span style={{ fontSize: '40px', fontWeight: 200, color: '#fff', lineHeight: 1, letterSpacing: '-1px' }}>
            {currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
          <span style={{ fontSize: '20px', fontWeight: 200, color: 'rgba(255,255,255,0.4)', lineHeight: 1 }}>
            {String(currentTime.getSeconds()).padStart(2, '0')}
          </span>
        </div>
        <div style={{ fontSize: '13px', color: 'var(--os-theme-accent, #3daee9)', marginTop: '5px', fontWeight: 500, transition: 'color 0.5s ease' }}>
          {currentTime.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
        </div>
      </div>

      {/* Calendar Grid */}
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
          <span style={{ fontWeight: 600, fontSize: '14px', color: 'var(--os-theme-text, #eee)', transition: 'color 0.5s ease' }}>
            {viewDate.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
          </span>
          <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
            <button onClick={() => setViewDate(new Date())} style={navBtnStyle}>Today</button>
            <button onClick={() => changeMonth(-1)} style={{ ...navBtnStyle, width: '26px', padding: 0, fontSize: '16px', fontWeight: 400 }}>‹</button>
            <button onClick={() => changeMonth(1)} style={{ ...navBtnStyle, width: '26px', padding: 0, fontSize: '16px', fontWeight: 400 }}>›</button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', textAlign: 'center', fontSize: '11px', color: '#666', marginBottom: '6px' }}>
          {days.map(d => <div key={d} style={{ padding: '4px 0' }}>{d}</div>)}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', textAlign: 'center', fontSize: '13px' }}>
          {blanks.map((_, i) => <div key={`b-${i}`} style={{ padding: '6px 0' }} />)}
          {monthDays.map(d => (
            <div key={d} className={`cal-day ${isCurrentMonth && d === currentDay ? 'today' : ''}`}>{d}</div>
          ))}
          {emptyCells.map((_, i) => <div key={`e-${i}`} style={{ padding: '6px 0', opacity: 0 }}>1</div>)}
        </div>
      </div>

      <style>{`
        @keyframes calIn {
          from { opacity: 0; scale: 0.96; }
          to   { opacity: 1; scale: 1; }
        }
        .cal-day {
          padding: 6px 0;
          border-radius: 50%;
          cursor: pointer;
          transition: all 0.15s;
          color: rgba(255,255,255,0.6);
        }
        .cal-day:hover { background: rgba(255,255,255,0.1); color: #fff; }
        .cal-day.today {
          background: var(--os-theme-accent, #3daee9);
          color: #fff;
          font-weight: bold;
          box-shadow: 0 0 10px color-mix(in srgb, var(--os-theme-accent, #3daee9) 50%, transparent);
        }
      `}</style>
    </div>
  );
};

const navBtnStyle = {
  background: 'rgba(255,255,255,0.07)',
  border: '1px solid rgba(255,255,255,0.08)',
  color: 'rgba(255,255,255,0.7)',
  borderRadius: '6px',
  padding: '3px 8px',
  fontSize: '11px',
  cursor: 'pointer',
  height: '24px',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  lineHeight: 1,
};

export default CalendarWidget;
