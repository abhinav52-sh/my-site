import React, { useState } from 'react';
import { useOS } from '../../context/OSContext';

const CHANNELS = [
  {
    icon: '📧',
    label: 'Email',
    value: 'contact@abhinavsharma.cc',
    href: 'mailto:contact@abhinavsharma.cc',
    copyVal: 'contact@abhinavsharma.cc',
    color: '#e74c3c',
    preferred: true,
  },
  {
    icon: '💼',
    label: 'LinkedIn',
    value: 'linkedin.com/in/abhinav431',
    href: 'https://linkedin.com/in/abhinav431',
    copyVal: 'https://linkedin.com/in/abhinav431',
    color: '#0a66c2',
  },
  {
    icon: '🐙',
    label: 'GitHub',
    value: 'github.com/abhinav52-sh',
    href: 'https://github.com/abhinav52-sh',
    copyVal: 'https://github.com/abhinav52-sh',
    color: '#aaa',
  },
  {
    icon: '📱',
    label: 'Phone',
    value: '+61 414 351 888',
    href: 'tel:+61414351888',
    copyVal: '+61414351888',
    color: '#2ecc71',
  },
];

const Contact = () => {
  const { notify } = useOS();
  const [copied, setCopied] = useState(null);
  const [form, setForm] = useState({ name: '', message: '' });
  const [sent, setSent] = useState(false);

  const copy = async (val, label) => {
    try {
      await navigator.clipboard.writeText(val);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = val;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(label);
    notify(`${label} copied to clipboard`, '📋');
    setTimeout(() => setCopied(null), 2000);
  };

  const handleSend = () => {
    if (!form.message.trim()) return;
    const sub = encodeURIComponent(`Hello from ${form.name || 'your portfolio visitor'}`);
    const body = encodeURIComponent(
      form.name
        ? `Hi Abhinav,\n\n${form.message}\n\n— ${form.name}`
        : form.message
    );
    window.open(`mailto:contact@abhinavsharma.cc?subject=${sub}&body=${body}`, '_self');
    setSent(true);
    setTimeout(() => { setSent(false); setForm({ name: '', message: '' }); }, 3000);
  };

  return (
    <div style={{
      height: '100%',
      overflowY: 'auto',
      background: 'var(--os-theme-bg, #0d0d14)',
      color: 'var(--os-theme-text, #fff)',
      fontFamily: 'inherit',
    }}>

      {/* ── Header ─────────────────────────────── */}
      <div style={{
        padding: '24px 22px 18px',
        background: 'linear-gradient(135deg, color-mix(in srgb, var(--os-theme-accent, #3daee9) 8%, transparent) 0%, transparent 60%)',
        borderBottom: '1px solid rgba(255,255,255,0.07)',
        position: 'relative',
        overflow: 'hidden',
      }}>
        {/* Decorative orb */}
        <div style={{
          position: 'absolute', top: -50, right: -50, width: 180, height: 180, borderRadius: '50%',
          background: 'radial-gradient(circle, color-mix(in srgb, var(--os-theme-accent, #3daee9) 10%, transparent), transparent 70%)',
          pointerEvents: 'none',
        }} />

        <div style={{ display: 'flex', alignItems: 'center', gap: '15px', position: 'relative' }}>
          <div style={{
            width: '54px', height: '54px', borderRadius: '14px', flexShrink: 0,
            background: 'linear-gradient(135deg, var(--os-theme-accent, #3daee9) 0%, #2ecc71 100%)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '26px', boxShadow: '0 6px 18px rgba(61,174,233,0.3)',
          }}>📬</div>
          <div>
            <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 800 }}>Get In Touch</h2>
            <p style={{ margin: '3px 0 0 0', fontSize: '12px', color: '#777' }}>
              Abhinav Sharma · Melbourne, Australia · UTC+10
            </p>
          </div>
        </div>

        {/* Availability pill */}
        <div style={{
          display: 'inline-flex', alignItems: 'center', gap: '7px', marginTop: '14px',
          background: 'rgba(46,204,113,0.1)', border: '1px solid rgba(46,204,113,0.2)',
          borderRadius: '20px', padding: '5px 13px', fontSize: '12px', color: '#2ecc71', fontWeight: 600,
        }}>
          <span style={{
            width: '7px', height: '7px', borderRadius: '50%', background: '#2ecc71',
            display: 'inline-block', boxShadow: '0 0 6px #2ecc71aa',
            animation: 'pulse-dot 2s ease-in-out infinite',
          }} />
          RA in IoT Security · open to graduate &amp; research roles
        </div>
      </div>

      <div style={{ padding: '18px 20px 24px' }}>

        {/* ── Contact Channels ───────────────────── */}
        <div style={{ fontSize: '10px', color: '#555', fontWeight: 700, letterSpacing: '1px', marginBottom: '10px' }}>
          CONTACT CHANNELS
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '7px', marginBottom: '22px' }}>
          {CHANNELS.map(({ icon, label, value, href, copyVal, color, preferred }) => (
            <ChannelRow
              key={label}
              icon={icon}
              label={label}
              value={value}
              href={href}
              color={color}
              preferred={preferred}
              isCopied={copied === label}
              onCopy={() => copy(copyVal, label)}
            />
          ))}
        </div>

        {/* ── Quick Message ──────────────────────── */}
        <div style={{ fontSize: '10px', color: '#555', fontWeight: 700, letterSpacing: '1px', marginBottom: '10px' }}>
          SEND A QUICK MESSAGE
        </div>

        <div style={{
          background: 'rgba(255,255,255,0.03)',
          border: '1px solid rgba(255,255,255,0.07)',
          borderRadius: '14px',
          padding: '16px',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
        }}>
          <FocusInput
            placeholder="Your name (optional)"
            value={form.name}
            onChange={v => setForm(f => ({ ...f, name: v }))}
          />
          <FocusTextarea
            placeholder="Your message…"
            value={form.message}
            onChange={v => setForm(f => ({ ...f, message: v }))}
          />
          <button
            onClick={handleSend}
            disabled={!form.message.trim() || sent}
            style={{
              padding: '11px', borderRadius: '10px', border: 'none',
              cursor: form.message.trim() && !sent ? 'pointer' : 'not-allowed',
              background: sent
                ? 'rgba(46,204,113,0.15)'
                : 'var(--os-theme-accent, #3daee9)',
              color: sent ? '#2ecc71' : '#fff',
              fontSize: '13px', fontWeight: 700,
              opacity: form.message.trim() ? 1 : 0.45,
              transition: 'all 0.2s',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
            }}
          >
            {sent ? '✓ Opening mail client…' : '✉  Send via Email'}
          </button>
          <p style={{ margin: 0, fontSize: '11px', color: '#444', textAlign: 'center' }}>
            Opens your default mail app with the message pre-filled
          </p>
        </div>
      </div>

      <style>{`
        @keyframes pulse-dot {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.4; }
        }
      `}</style>
    </div>
  );
};

/* ── Sub-components ──────────────────────────── */

const ChannelRow = ({ icon, label, value, href, color, preferred, isCopied, onCopy }) => {
  const [hov, setHov] = useState(false);

  return (
    <div
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 12px',
        background: hov ? `${color}0f` : 'rgba(255,255,255,0.03)',
        borderRadius: '11px',
        border: `1px solid ${hov ? `${color}30` : 'rgba(255,255,255,0.06)'}`,
        transition: 'all 0.18s',
      }}
    >
      <div style={{
        width: '36px', height: '36px', borderRadius: '10px', flexShrink: 0,
        background: `${color}18`, border: `1px solid ${color}25`,
        display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '17px',
      }}>{icon}</div>

      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span style={{ fontSize: '10px', color: '#555', fontWeight: 700, letterSpacing: '0.5px' }}>{label.toUpperCase()}</span>
          {preferred && (
            <span style={{ fontSize: '9px', background: 'rgba(46,204,113,0.15)', color: '#2ecc71', borderRadius: '4px', padding: '1px 5px', fontWeight: 700 }}>PREFERRED</span>
          )}
        </div>
        <div style={{ fontSize: '13px', color: '#ccc', marginTop: '1px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {value}
        </div>
      </div>

      <div style={{ display: 'flex', gap: '5px', flexShrink: 0 }}>
        <IconBtn onClick={onCopy} title="Copy" active={isCopied} color={isCopied ? '#2ecc71' : '#666'}>
          {isCopied ? '✓' : '⎘'}
        </IconBtn>
        <IconBtn onClick={() => window.open(href, '_blank', 'noopener,noreferrer')} title="Open">
          ↗
        </IconBtn>
      </div>
    </div>
  );
};

const IconBtn = ({ onClick, title, children, active, color }) => {
  const [hov, setHov] = useState(false);
  return (
    <button
      onClick={onClick}
      title={title}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        width: '30px', height: '30px', borderRadius: '8px', border: 'none', cursor: 'pointer',
        background: hov || active ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.06)',
        color: color || (hov ? '#ddd' : '#777'),
        fontSize: '13px', transition: 'all 0.15s', fontFamily: 'inherit',
      }}
    >{children}</button>
  );
};

const FocusInput = ({ placeholder, value, onChange }) => {
  const [foc, setFoc] = useState(false);
  return (
    <input
      type="text"
      placeholder={placeholder}
      value={value}
      onChange={e => onChange(e.target.value)}
      onFocus={() => setFoc(true)}
      onBlur={() => setFoc(false)}
      style={{
        background: 'rgba(255,255,255,0.05)',
        border: `1px solid ${foc ? 'var(--os-theme-accent, #3daee9)' : 'rgba(255,255,255,0.09)'}`,
        borderRadius: '9px', padding: '9px 13px', color: '#fff', fontSize: '13px', outline: 'none',
        transition: 'border-color 0.2s', width: '100%', boxSizing: 'border-box', fontFamily: 'inherit',
      }}
    />
  );
};

const FocusTextarea = ({ placeholder, value, onChange }) => {
  const [foc, setFoc] = useState(false);
  return (
    <textarea
      placeholder={placeholder}
      value={value}
      onChange={e => onChange(e.target.value)}
      onFocus={() => setFoc(true)}
      onBlur={() => setFoc(false)}
      rows={3}
      style={{
        background: 'rgba(255,255,255,0.05)',
        border: `1px solid ${foc ? 'var(--os-theme-accent, #3daee9)' : 'rgba(255,255,255,0.09)'}`,
        borderRadius: '9px', padding: '9px 13px', color: '#fff', fontSize: '13px', outline: 'none',
        resize: 'vertical', minHeight: '72px', fontFamily: 'inherit', transition: 'border-color 0.2s',
        width: '100%', boxSizing: 'border-box',
      }}
    />
  );
};

export default Contact;
