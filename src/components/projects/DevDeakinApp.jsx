import React, { useState } from 'react';

/* ════════════════════════════════════════════════════════════════
   DevDeakin — shown as the running app inside a browser chrome.
   Soul: "look at the actual product". A mock browser frames a live
   Q&A feed preview; other tabs explain the auth + premium flow and
   the stack. You feel like you're using it, not reading about it.
   ════════════════════════════════════════════════════════════════ */

const CYAN = '#61dafb';

const FEED = [
  { tag: 'React', votes: 42, premium: false, q: 'How do I debounce a search input with hooks?', a: 6 },
  { tag: 'Firebase', votes: 31, premium: true, q: 'Securing Firestore rules for role-based access', a: 9 },
  { tag: 'Career', votes: 27, premium: false, q: 'Deakin SIT placement — what to expect?', a: 12 },
  { tag: 'Events', votes: 18, premium: true, q: '[Early access] Hackathon 2026 registrations open', a: 3 },
];

/* Browser-framed app preview */
const AppPreview = () => (
  <div style={{ border: '1px solid rgba(255,255,255,0.12)', borderRadius: '12px', overflow: 'hidden', boxShadow: '0 12px 30px rgba(0,0,0,0.4)' }}>
    {/* chrome */}
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 12px', background: '#1a1f29', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
      <span style={{ display: 'flex', gap: '5px' }}>
        {['#ff5f56', '#ffbd2e', '#27c93f'].map(c => <span key={c} style={{ width: '10px', height: '10px', borderRadius: '50%', background: c }} />)}
      </span>
      <div style={{ flex: 1, background: '#0d1119', borderRadius: '6px', padding: '4px 12px', fontSize: '11px', color: '#8a94a4', fontFamily: 'monospace', display: 'flex', alignItems: 'center', gap: '6px' }}>
        <span style={{ color: '#2ecc71' }}>🔒</span> devdeakin.app/questions
      </div>
    </div>
    {/* app body */}
    <div style={{ background: '#0d1119', padding: '12px' }}>
      {/* app top bar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
        <div style={{ fontSize: '14px', fontWeight: 800, color: CYAN }}>Dev<span style={{ color: '#fff' }}>@</span>Deakin</div>
        <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
          <span style={{ fontSize: '9px', color: '#fbbf24', border: '1px solid #fbbf2455', borderRadius: '20px', padding: '2px 8px', fontWeight: 700 }}>★ PREMIUM</span>
          <span style={{ width: '22px', height: '22px', borderRadius: '50%', background: `linear-gradient(135deg, ${CYAN}, #2c3e50)`, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px', fontWeight: 700, color: '#06121c' }}>A</span>
        </div>
      </div>
      {/* feed */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
        {FEED.map((p, i) => (
          <div key={i} style={{ display: 'flex', gap: '10px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '9px', padding: '9px 11px', alignItems: 'center' }}>
            <div style={{ textAlign: 'center', flexShrink: 0, minWidth: '30px' }}>
              <div style={{ fontSize: '13px', fontWeight: 800, color: p.votes > 30 ? CYAN : '#bbb' }}>▲</div>
              <div style={{ fontSize: '11px', fontWeight: 700, color: '#ccc' }}>{p.votes}</div>
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: '12px', color: '#e0e6ee', lineHeight: 1.4 }}>{p.q}</div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginTop: '4px' }}>
                <span style={{ fontSize: '9px', color: CYAN, background: `${CYAN}18`, borderRadius: '4px', padding: '1px 7px', fontWeight: 600 }}>{p.tag}</span>
                {p.premium && <span style={{ fontSize: '9px', color: '#fbbf24' }}>★ members</span>}
                <span style={{ fontSize: '9px', color: '#667' }}>💬 {p.a}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  </div>
);

const AuthFlow = () => (
  <>
    <div style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '1px', color: '#888', marginBottom: '12px' }}>AUTH & PAYMENT FLOW</div>
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px', marginBottom: '16px' }}>
      {[
        ['👤', 'Sign in', 'Email / Google'],
        ['🔥', 'Firebase Auth', 'role claims'],
        ['🛡️', 'Protected route', 'guard'],
        ['💳', 'Stripe', 'premium tier'],
      ].map(([icon, t, s], i, arr) => (
        <React.Fragment key={t}>
          <div style={{ textAlign: 'center', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '10px', padding: '10px 6px', flex: 1 }}>
            <div style={{ fontSize: '18px' }}>{icon}</div>
            <div style={{ fontSize: '10px', fontWeight: 700, color: '#ddd', marginTop: '3px' }}>{t}</div>
            <div style={{ fontSize: '9px', color: '#777' }}>{s}</div>
          </div>
          {i < arr.length - 1 && <span style={{ color: '#445', fontSize: '13px' }}>→</span>}
        </React.Fragment>
      ))}
    </div>
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      {[
        'Real-time Firestore listeners stream new questions into the feed live',
        'Role-based access: admins, premium members, and guests see different content',
        'Stripe Checkout + webhooks drive the full subscription lifecycle',
        'Cloud Functions keep all payment logic server-side',
      ].map(t => (
        <div key={t} style={{ display: 'flex', gap: '9px', alignItems: 'flex-start', background: 'rgba(255,255,255,0.03)', borderRadius: '8px', padding: '9px 12px', border: `1px solid ${CYAN}14` }}>
          <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: CYAN, flexShrink: 0, marginTop: '5px' }} />
          <span style={{ fontSize: '12px', color: '#bbb', lineHeight: 1.5 }}>{t}</span>
        </div>
      ))}
    </div>
  </>
);

const Stack = () => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
    {[
      ['Frontend', ['React.js', 'React Router', 'Context API', 'Tailwind CSS']],
      ['Backend & Services', ['Firebase Auth', 'Cloud Firestore', 'Cloud Functions', 'Storage']],
      ['Payments', ['Stripe Checkout', 'Stripe Webhooks', 'Server-side logic']],
    ].map(([cat, tags]) => (
      <div key={cat}>
        <div style={{ fontSize: '11px', color: '#666', fontWeight: 700, letterSpacing: '1px', marginBottom: '8px' }}>{cat.toUpperCase()}</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
          {tags.map(t => <span key={t} style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '6px', padding: '4px 10px', fontSize: '12px', color: '#ccc' }}>{t}</span>)}
        </div>
      </div>
    ))}
  </div>
);

const TABS = [
  { id: 'app', label: '🖥️ Live Preview', render: () => <AppPreview /> },
  { id: 'flow', label: '🔐 How it works', render: () => <AuthFlow /> },
  { id: 'stack', label: '🛠️ Stack', render: () => <Stack /> },
];

export const DevDeakinApp = () => {
  const [tab, setTab] = useState('app');
  return (
    <div style={{ height: '100%', overflowY: 'auto', overflowX: 'hidden', background: '#070b11', color: '#e8eef5' }}>
      <div style={{ padding: '16px 18px 12px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
        <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 800 }}>Dev<span style={{ color: CYAN }}>@</span>Deakin</h2>
        <div style={{ fontSize: '11px', color: '#8a94a4', marginTop: '3px' }}>Full-stack student community platform · React · Firebase · Stripe</div>
      </div>
      <div style={{ display: 'flex', gap: '6px', padding: '12px 16px 0' }}>
        {TABS.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)} style={{
            flex: 1, padding: '8px 4px', borderRadius: '8px', border: 'none', cursor: 'pointer', fontSize: '11px', fontWeight: 600,
            background: tab === t.id ? `${CYAN}22` : 'rgba(255,255,255,0.05)', color: tab === t.id ? CYAN : '#888', transition: 'all 0.2s',
          }}>{t.label}</button>
        ))}
      </div>
      <div style={{ padding: '16px' }}>{TABS.find(t => t.id === tab).render()}</div>
    </div>
  );
};

export default DevDeakinApp;
