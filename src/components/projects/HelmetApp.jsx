import React, { useState, useEffect, useRef } from 'react';
import { arcPath, polar, clamp } from '../../utils/viz';

/* ════════════════════════════════════════════════════════════════
   Smart LoRaWAN Helmet — a live mine-safety control panel.
   Soul: an industrial HMI / control-room screen. Animated sensor
   gauges drift in real time; a "Simulate gas leak" button trips the
   hazard chain so a recruiter can watch the alert fire end-to-end.
   ════════════════════════════════════════════════════════════════ */

const AMBER = '#fbbf24';

/* ── Radial gauge ───────────────────────────────────────────────── */
const Gauge = ({ label, unit, value, min, max, danger, warn }) => {
  const cx = 60, cy = 58, r = 44;
  const START = -120, END = 120; // sweep
  const t = clamp((value - min) / (max - min), 0, 1);
  const angle = START + t * (END - START);
  const tip = polar(cx, cy, r - 4, angle);
  const state = value >= danger ? 'danger' : value >= warn ? 'warn' : 'ok';
  const col = state === 'danger' ? '#fb4934' : state === 'warn' ? AMBER : '#2dd4bf';

  return (
    <div style={{ background: 'rgba(0,0,0,0.35)', border: `1px solid ${col}33`, borderRadius: '12px', padding: '10px 8px 8px', textAlign: 'center' }}>
      <svg viewBox="0 0 120 92" style={{ width: '100%', height: 'auto' }}>
        {/* track */}
        <path d={arcPath(cx, cy, r, START, END)} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="7" strokeLinecap="round" />
        {/* value arc */}
        <path d={arcPath(cx, cy, r, START, angle)} fill="none" stroke={col} strokeWidth="7" strokeLinecap="round" style={{ transition: 'all 0.4s ease', filter: `drop-shadow(0 0 4px ${col}88)` }} />
        {/* needle */}
        <line x1={cx} y1={cy} x2={tip.x} y2={tip.y} stroke={col} strokeWidth="2" strokeLinecap="round" style={{ transition: 'all 0.4s ease' }} />
        <circle cx={cx} cy={cy} r="4" fill={col} />
        <text x={cx} y={cy - 14} fill="#fff" fontSize="17" fontWeight="800" textAnchor="middle" fontFamily="monospace">{value}</text>
        <text x={cx} y={cy - 2} fill="#888" fontSize="8" textAnchor="middle">{unit}</text>
      </svg>
      <div style={{ fontSize: '10px', color: '#aaa', fontWeight: 600, letterSpacing: '0.5px', marginTop: '-2px' }}>{label}</div>
    </div>
  );
};

/* ── Signal-path pulse ──────────────────────────────────────────── */
const SignalPath = ({ alarm }) => {
  const nodes = [
    { icon: '⛑️', label: 'Helmet' },
    { icon: '📡', label: 'LoRa' },
    { icon: '🗼', label: 'Gateway' },
    { icon: '☁️', label: 'Cloud' },
  ];
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'rgba(0,0,0,0.25)', borderRadius: '10px', padding: '12px 14px', position: 'relative', overflow: 'hidden' }}>
      <div style={{ position: 'absolute', left: 0, right: 0, top: '50%', height: '2px', background: 'rgba(255,255,255,0.08)' }} />
      <div style={{
        position: 'absolute', top: 'calc(50% - 3px)', left: 0, width: '8px', height: '8px', borderRadius: '50%',
        background: alarm ? '#fb4934' : '#2dd4bf', boxShadow: `0 0 8px ${alarm ? '#fb4934' : '#2dd4bf'}`,
        animation: 'loraPulse 2.4s linear infinite',
      }} />
      {nodes.map((n) => (
        <div key={n.label} style={{ textAlign: 'center', zIndex: 1, background: '#11151f', padding: '0 4px' }}>
          <div style={{ fontSize: '18px' }}>{n.icon}</div>
          <div style={{ fontSize: '9px', color: '#888', marginTop: '2px', fontFamily: 'monospace' }}>{n.label}</div>
        </div>
      ))}
      <style>{`@keyframes loraPulse { 0%{left:4%;opacity:0} 10%{opacity:1} 90%{opacity:1} 100%{left:92%;opacity:0} }`}</style>
    </div>
  );
};

export const HelmetApp = () => {
  const [t, setT] = useState(0);
  const [hazard, setHazard] = useState(false);
  const hazardRef = useRef(false);
  useEffect(() => { hazardRef.current = hazard; }, [hazard]);

  // live drift
  useEffect(() => {
    const id = setInterval(() => setT(v => v + 1), 1100);
    return () => clearInterval(id);
  }, []);

  // pseudo-random but smooth via sine + tick
  const wob = (base, amp, phase) => Math.round(base + Math.sin(t / 2 + phase) * amp);
  const gas = hazard ? 820 + (t % 3) * 12 : wob(60, 14, 0);
  const temp = wob(31, 2, 1) + (hazard ? 4 : 0);
  const hr = hazard ? wob(118, 6, 2) : wob(82, 7, 2);
  const batt = clamp(94 - Math.floor(t / 12), 60, 100);

  return (
    <div style={{ height: '100%', overflowY: 'auto', overflowX: 'hidden', background: '#0a0e16', color: '#e8eef5', fontFamily: 'system-ui, sans-serif' }}>
      {/* HMI title bar */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '12px 16px', background: 'linear-gradient(90deg, #14110a, #0a0e16)', borderBottom: `1px solid ${AMBER}22` }}>
        <span style={{ fontSize: '20px' }}>⛑️</span>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: '13px', fontWeight: 800, letterSpacing: '0.5px' }}>MINE SAFETY · LIVE TELEMETRY</div>
          <div style={{ fontSize: '10px', color: '#888', fontFamily: 'monospace' }}>worker #A-014 · shaft 3 · LoRaWAN uplink</div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '10px', fontFamily: 'monospace', color: hazard ? '#fb4934' : '#2dd4bf' }}>
          <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: hazard ? '#fb4934' : '#2dd4bf', boxShadow: `0 0 6px currentColor`, animation: 'pulse-soft 1.4s ease-in-out infinite' }} />
          {hazard ? 'ALARM' : 'NOMINAL'}
        </div>
      </div>

      {/* Hazard banner */}
      <div style={{
        overflow: 'hidden', transition: 'all 0.35s ease',
        maxHeight: hazard ? '60px' : '0px', opacity: hazard ? 1 : 0,
        background: 'rgba(251,73,52,0.16)', borderBottom: hazard ? '1px solid rgba(251,73,52,0.4)' : 'none',
      }}>
        <div style={{ padding: '11px 16px', display: 'flex', alignItems: 'center', gap: '10px', fontSize: '12px', fontWeight: 700, color: '#ff7a6b' }}>
          <span style={{ fontSize: '16px', animation: 'pulse-soft 0.8s ease-in-out infinite' }}>⚠️</span>
          GAS THRESHOLD EXCEEDED — local buzzer tripped, supervisor alerted over LoRaWAN (&lt;1s)
        </div>
      </div>

      <div style={{ padding: '14px 16px' }}>
        {/* Gauges */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px', marginBottom: '14px' }}>
          <Gauge label="GAS · MQ-2" unit="ppm" value={gas} min={0} max={1000} warn={300} danger={600} />
          <Gauge label="TEMP" unit="°C" value={temp} min={0} max={60} warn={38} danger={45} />
          <Gauge label="HEART RATE" unit="bpm" value={hr} min={40} max={160} warn={110} danger={140} />
          <Gauge label="BATTERY" unit="%" value={batt} min={0} max={100} warn={200} danger={300} />
        </div>

        {/* Interactive trigger */}
        <button
          onClick={() => setHazard(h => !h)}
          style={{
            width: '100%', padding: '11px', borderRadius: '10px', cursor: 'pointer', marginBottom: '14px',
            border: `1px solid ${hazard ? '#fb4934' : AMBER}55`, fontWeight: 700, fontSize: '13px', transition: 'all 0.2s',
            background: hazard ? 'rgba(251,73,52,0.15)' : `${AMBER}14`, color: hazard ? '#ff7a6b' : AMBER,
          }}
        >
          {hazard ? '✓ Restore safe conditions' : '⚠ Simulate a gas leak — watch the alert chain fire'}
        </button>

        {/* Signal path */}
        <div style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '1px', color: '#777', marginBottom: '8px' }}>UPLINK PATH · NO CELLULAR / WI-FI UNDERGROUND</div>
        <SignalPath alarm={hazard} />

        {/* Spec strip */}
        <div style={{ display: 'flex', gap: '8px', marginTop: '14px' }}>
          {[['10 km', 'LoRa range'], ['<1 s', 'alert latency'], ['5', 'sensor types'], ['SX1276', 'radio']].map(([v, l]) => (
            <div key={l} style={{ flex: 1, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: '8px', padding: '8px 4px', textAlign: 'center' }}>
              <div style={{ fontSize: '13px', fontWeight: 800, color: AMBER, fontFamily: 'monospace' }}>{v}</div>
              <div style={{ fontSize: '9px', color: '#777', marginTop: '2px' }}>{l}</div>
            </div>
          ))}
        </div>

        <p style={{ fontSize: '12px', color: '#8a94a4', lineHeight: 1.7, marginTop: '14px' }}>
          A safety wearable embedded in a standard hard hat: an Arduino reads gas, temperature and biometric sensors,
          flags hazards on-helmet, and relays status up a 10&nbsp;km LoRaWAN link to a Raspberry&nbsp;Pi surface gateway and
          a React dashboard — purpose-built for the underground dead zones where Wi-Fi and cellular don't reach.
        </p>

        <a href="https://www.instructables.com/LoRaWAN-Based-Smart-Helmet-for-Coal-Mine-Workers/" target="_blank" rel="noopener noreferrer"
          style={{ display: 'inline-block', marginTop: '6px', padding: '9px 18px', background: AMBER, color: '#1a1206', textDecoration: 'none', borderRadius: '8px', fontSize: '13px', fontWeight: 700 }}>
          Full build on Instructables ↗
        </a>
      </div>
    </div>
  );
};

export default HelmetApp;
