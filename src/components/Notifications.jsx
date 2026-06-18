import React from 'react';
import { useOS } from '../context/OSContext';

// OS-style toast notifications, stacked above the taskbar (bottom-right).
const Notifications = () => {
  const { notifications, dismissNotification, isMobile, layoutMode } = useOS();

  if (notifications.length === 0) return null;

  // macOS layout has a floating dock; give toasts a little more clearance
  const bottom = layoutMode === 'macos' ? 84 : 68;

  return (
    <div style={{
      position: 'fixed',
      bottom: `${bottom}px`,
      right: isMobile ? '10px' : '16px',
      left: isMobile ? '10px' : 'auto',
      display: 'flex',
      flexDirection: 'column',
      gap: '8px',
      zIndex: 8500,
      pointerEvents: 'none',
    }}>
      {notifications.map(n => (
        <div
          key={n.id}
          onClick={() => dismissNotification(n.id)}
          title="Dismiss"
          style={{
            pointerEvents: 'auto',
            display: 'flex',
            alignItems: 'center',
            gap: '11px',
            minWidth: isMobile ? 'auto' : '260px',
            maxWidth: isMobile ? 'none' : '340px',
            padding: '11px 14px',
            borderRadius: '12px',
            background: 'var(--os-theme-card-bg, rgba(22,22,28,0.92))',
            border: '1px solid var(--os-theme-card-border, rgba(255,255,255,0.1))',
            boxShadow: '0 12px 32px rgba(0,0,0,0.55)',
            backdropFilter: 'blur(24px)',
            cursor: 'pointer',
            animation: 'toastIn 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        >
          <span style={{ fontSize: '17px', flexShrink: 0 }}>{n.icon}</span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '1px', color: 'var(--os-theme-accent, #3daee9)', marginBottom: '2px' }}>
              ABHINAV OS
            </div>
            <div style={{ fontSize: '13px', color: 'var(--os-theme-text, #eee)', lineHeight: 1.4 }}>
              {n.message}
            </div>
          </div>
        </div>
      ))}
      <style>{`
        @keyframes toastIn {
          from { opacity: 0; transform: translateX(24px); }
          to   { opacity: 1; transform: translateX(0); }
        }
      `}</style>
    </div>
  );
};

export default Notifications;
