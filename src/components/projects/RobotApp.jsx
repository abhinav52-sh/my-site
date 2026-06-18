import React, { useState, useEffect, useRef } from 'react';

/* ════════════════════════════════════════════════════════════════
   Autonomous Patrolling Robot — a robot operations console.
   Soul: a surveillance ops screen. A robot icon drives a patrol
   loop on a top-down map while a mock camera feed (scanlines +
   tracking reticle) and a scrolling event log bring it to life.
   ════════════════════════════════════════════════════════════════ */

const GREEN = '#4ade80';
const mono = "'Fira Code', monospace";

// Patrol waypoints (in the 200x140 map viewBox)
const PATH = [[30, 30], [170, 30], [170, 110], [95, 110], [95, 65], [30, 65]];

const lerp = (a, b, t) => a + (b - a) * t;

const usePatrol = () => {
  const [p, setP] = useState({ x: PATH[0][0], y: PATH[0][1], seg: 0, head: 0 });
  const raf = useRef();
  const prog = useRef(0);
  useEffect(() => {
    let last = performance.now();
    const tick = (now) => {
      const dt = (now - last) / 1000; last = now;
      prog.current += dt * 0.28; // speed along segment
      let seg = Math.floor(prog.current) % PATH.length;
      const t = prog.current % 1;
      const [ax, ay] = PATH[seg];
      const [bx, by] = PATH[(seg + 1) % PATH.length];
      const x = lerp(ax, bx, t), y = lerp(ay, by, t);
      const head = Math.atan2(by - ay, bx - ax) * 180 / Math.PI;
      setP({ x, y, seg, head });
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, []);
  return p;
};

/* ── Top-down patrol map ────────────────────────────────────────── */
const PatrolMap = ({ p }) => (
  <svg viewBox="0 0 200 140" style={{ width: '100%', height: 'auto', display: 'block', background: '#06140c', borderRadius: '10px' }}>
    <defs>
      <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
        <path d="M20 0H0V20" fill="none" stroke={`${GREEN}14`} strokeWidth="0.5" />
      </pattern>
    </defs>
    <rect width="200" height="140" fill="url(#grid)" />
    {/* zones */}
    <rect x="24" y="24" width="152" height="92" fill="none" stroke={`${GREEN}33`} strokeWidth="1" strokeDasharray="3 3" rx="4" />
    <text x="28" y="20" fill={`${GREEN}88`} fontSize="7" fontFamily="monospace">PERIMETER · SECTOR 7</text>
    {/* patrol route */}
    <polygon points={PATH.map(pt => pt.join(',')).join(' ')} fill="none" stroke={`${GREEN}40`} strokeWidth="1.2" strokeDasharray="2 3" />
    {/* waypoints */}
    {PATH.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="2" fill={`${GREEN}66`} />)}
    {/* scan cone + robot */}
    <g transform={`translate(${p.x} ${p.y}) rotate(${p.head})`}>
      <path d="M0 0 L34 -16 L34 16 Z" fill={`${GREEN}22`} stroke="none" />
      <circle r="5.5" fill={GREEN} />
      <circle r="9" fill="none" stroke={GREEN} strokeWidth="0.8" opacity="0.6">
        <animate attributeName="r" values="6;13;6" dur="1.8s" repeatCount="indefinite" />
        <animate attributeName="opacity" values="0.6;0;0.6" dur="1.8s" repeatCount="indefinite" />
      </circle>
    </g>
  </svg>
);

/* ── Mock camera feed ───────────────────────────────────────────── */
const CameraFeed = ({ p }) => {
  const [clock, setClock] = useState('');
  useEffect(() => {
    const id = setInterval(() => setClock(new Date().toLocaleTimeString('en-GB')), 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <div style={{ position: 'relative', background: 'radial-gradient(circle at 50% 40%, #0c2417, #05130b)', borderRadius: '10px', overflow: 'hidden', aspectRatio: '16/10' }}>
      {/* scanlines */}
      <div style={{ position: 'absolute', inset: 0, backgroundImage: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.18) 0 1px, transparent 1px 3px)', pointerEvents: 'none' }} />
      {/* sweeping scan bar */}
      <div style={{ position: 'absolute', left: 0, right: 0, height: '40%', background: `linear-gradient(180deg, ${GREEN}14, transparent)`, animation: 'camScan 3s linear infinite' }} />
      {/* tracking reticle following robot phase */}
      <div style={{
        position: 'absolute', width: '46px', height: '46px', border: `1.5px solid ${GREEN}`, borderRadius: '4px',
        left: `${30 + (p.x / 200) * 40}%`, top: `${25 + (p.y / 140) * 40}%`, transition: 'all 0.4s ease',
        boxShadow: `0 0 10px ${GREEN}55`,
      }}>
        <span style={{ position: 'absolute', top: '-14px', left: 0, fontSize: '8px', color: GREEN, fontFamily: mono }}>TRACK 01</span>
      </div>
      {/* HUD corners */}
      <div style={{ position: 'absolute', top: 8, left: 10, fontSize: '9px', color: GREEN, fontFamily: mono, display: 'flex', alignItems: 'center', gap: '5px' }}>
        <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#fb4934', animation: 'pulse-soft 1.2s infinite' }} />REC
      </div>
      <div style={{ position: 'absolute', top: 8, right: 10, fontSize: '9px', color: `${GREEN}cc`, fontFamily: mono }}>CAM-01 · 360°</div>
      <div style={{ position: 'absolute', bottom: 8, left: 10, fontSize: '9px', color: `${GREEN}99`, fontFamily: mono }}>{clock}</div>
      <div style={{ position: 'absolute', bottom: 8, right: 10, fontSize: '9px', color: `${GREEN}99`, fontFamily: mono }}>MJPEG · WiFi</div>
      <style>{`@keyframes camScan { from { top: -40% } to { top: 100% } }`}</style>
    </div>
  );
};

const EVENTS = [
  'waypoint reached · WP-2',
  'metal signature — logging GPS',
  'video keyframe pushed',
  'heading correction +3°',
  'perimeter clear',
  'low-power cycle armed',
  'anomaly cleared · false positive',
];

export const RobotApp = () => {
  const p = usePatrol();
  const [log, setLog] = useState([{ t: '—', m: 'patrol initialised · sector 7' }]);

  useEffect(() => {
    let i = 0;
    const id = setInterval(() => {
      i = (i + 1) % EVENTS.length;
      setLog(prev => [{ t: new Date().toLocaleTimeString('en-GB'), m: EVENTS[i] }, ...prev].slice(0, 6));
    }, 2600);
    return () => clearInterval(id);
  }, []);

  return (
    <div style={{ height: '100%', overflowY: 'auto', overflowX: 'hidden', background: '#05130b', color: '#dcf5e6', fontFamily: 'system-ui, sans-serif' }}>
      {/* console header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '12px 16px', borderBottom: `1px solid ${GREEN}22`, background: 'linear-gradient(90deg,#08200f,#05130b)' }}>
        <span style={{ fontSize: '20px' }}>🤖</span>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: '13px', fontWeight: 800, letterSpacing: '0.5px' }}>PATROL OPS CONSOLE</div>
          <div style={{ fontSize: '10px', color: `${GREEN}99`, fontFamily: mono }}>unit R-1 · autonomous · C++ firmware @ 50 Hz</div>
        </div>
        <div style={{ fontSize: '10px', fontFamily: mono, color: GREEN, display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: GREEN, boxShadow: `0 0 6px ${GREEN}`, animation: 'pulse-soft 1.4s infinite' }} />ONLINE
        </div>
      </div>

      <div style={{ padding: '14px 16px' }}>
        {/* dual pane: map + feed */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '12px' }}>
          <div>
            <div style={{ fontSize: '9px', fontFamily: mono, color: `${GREEN}88`, marginBottom: '5px' }}>▸ PATROL MAP</div>
            <PatrolMap p={p} />
          </div>
          <div>
            <div style={{ fontSize: '9px', fontFamily: mono, color: `${GREEN}88`, marginBottom: '5px' }}>▸ LIVE FEED</div>
            <CameraFeed p={p} />
          </div>
        </div>

        {/* telemetry */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: '8px', marginBottom: '12px' }}>
          {[
            ['4 m/s', 'speed'],
            [`${(((p.head % 360) + 360) % 360).toFixed(0)}°`, 'heading'],
            ['87%', 'battery'],
            ['IR+Metal', 'sensors'],
          ].map(([v, l]) => (
            <div key={l} style={{ background: 'rgba(74,222,128,0.06)', border: `1px solid ${GREEN}22`, borderRadius: '8px', padding: '8px 4px', textAlign: 'center' }}>
              <div style={{ fontSize: '13px', fontWeight: 800, color: GREEN, fontFamily: mono }}>{v}</div>
              <div style={{ fontSize: '9px', color: `${GREEN}88`, marginTop: '2px' }}>{l}</div>
            </div>
          ))}
        </div>

        {/* event log */}
        <div style={{ fontSize: '9px', fontFamily: mono, color: `${GREEN}88`, marginBottom: '6px' }}>▸ EVENT LOG</div>
        <div style={{ background: 'rgba(0,0,0,0.3)', border: `1px solid ${GREEN}1f`, borderRadius: '8px', padding: '8px 10px', fontFamily: mono, fontSize: '11px', minHeight: '128px' }}>
          {log.map((e, i) => (
            <div key={`${e.t}-${i}`} style={{ display: 'flex', gap: '10px', padding: '2px 0', opacity: i === 0 ? 1 : 0.55 - i * 0.06, color: '#bfeccd' }}>
              <span style={{ color: `${GREEN}77`, flexShrink: 0 }}>{e.t}</span>
              <span>{e.m}</span>
            </div>
          ))}
        </div>

        <p style={{ fontSize: '12px', color: '#9bbfa9', lineHeight: 1.7, marginTop: '14px' }}>
          An autonomous patrolling robot for sensitive sites: a Raspberry&nbsp;Pi + Arduino stack runs a tight C++ control loop —
          IR and encoder feedback hold the route, a metal-detection array flags buried anomalies and logs their coordinates,
          and an onboard MJPEG server streams the camera to this console in real time.
        </p>
      </div>
    </div>
  );
};

export default RobotApp;
