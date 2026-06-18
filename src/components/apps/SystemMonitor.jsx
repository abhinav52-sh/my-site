import React, { useState, useEffect } from 'react';

const TOTAL_RAM_GB = 16;
const TOTAL_DISK_GB = 512;
const USED_DISK_GB = 187;

const BASE_PROCESSES = [
  { pid: 1,    name: 'init (Ambition)',          cpu: 0.1, mem: 12,   user: 'root',     status: 'sleeping' },
  { pid: 312,  name: 'WindowServer',             cpu: 3.2, mem: 280,  user: 'root',     status: 'running'  },
  { pid: 581,  name: 'ReactRenderer',            cpu: 8.7, mem: 430,  user: 'abhinav',  status: 'running'  },
  { pid: 694,  name: 'vite-hmr',                 cpu: 2.1, mem: 160,  user: 'abhinav',  status: 'running'  },
  { pid: 820,  name: 'python3 (ML Training)',    cpu: 18.4,mem: 1240, user: 'abhinav',  status: 'running'  },
  { pid: 903,  name: 'node (Express API)',        cpu: 4.5, mem: 195,  user: 'abhinav',  status: 'running'  },
  { pid: 1044, name: 'docker-compose',           cpu: 5.8, mem: 380,  user: 'root',     status: 'running'  },
  { pid: 1182, name: 'nvim',                     cpu: 0.5, mem: 65,   user: 'abhinav',  status: 'sleeping' },
  { pid: 1305, name: 'Spotify',                  cpu: 2.9, mem: 215,  user: 'abhinav',  status: 'running'  },
  { pid: 1488, name: 'chrome (69 tabs)',         cpu: 22.1,mem: 1800, user: 'abhinav',  status: 'running'  },
  { pid: 1667, name: 'ExistentialDaemon',        cpu: 0.0, mem: 8,    user: 'kernel',   status: 'zen'      },
  { pid: 1891, name: 'git blame (therapist)',    cpu: 0.2, mem: 14,   user: 'abhinav',  status: 'waiting'  },
  { pid: 2048, name: 'procrastination.sh',       cpu: 0.0, mem: 4,    user: 'abhinav',  status: 'sleeping' },
  { pid: 2312, name: 'thesis_final_v9_REAL.py',  cpu: 31.0,mem: 2100, user: 'abhinav',  status: 'running'  },
  { pid: 2500, name: 'coffee_monitor',           cpu: 0.1, mem: 6,    user: 'abhinav',  status: 'alert!'   },
  { pid: 2777, name: 'Antigravity (side proj)',  cpu: 44.2,mem: 980,  user: 'ai_agent', status: 'vibing'   },
];

const StatusBadge = ({ status }) => {
  const colors = {
    running: '#2ecc71', sleeping: '#f1c40f', waiting: '#e67e22',
    zen: '#3daee9', 'alert!': '#e74c3c', vibing: '#9b59b6',
  };
  return (
    <span style={{
      fontSize: '10px', padding: '2px 6px', borderRadius: '10px',
      background: (colors[status] || '#aaa') + '22',
      color: colors[status] || '#aaa',
      border: `1px solid ${(colors[status] || '#aaa')}44`,
      fontWeight: 600,
    }}>{status}</span>
  );
};

const MiniBar = ({ value, max = 100, color }) => (
  <div style={{ width: '60px', height: '6px', background: 'rgba(255,255,255,0.08)', borderRadius: '3px', overflow: 'hidden', display: 'inline-block', verticalAlign: 'middle' }}>
    <div style={{ width: `${Math.min(100, (value / max) * 100)}%`, height: '100%', background: color, borderRadius: '3px', transition: 'width 0.5s ease' }} />
  </div>
);

const GraphWidget = ({ title, data, color, value, sub, extra }) => {
  const points = data.map((val, i) => `${i * (100 / (data.length - 1))},${100 - val}`).join(' ');
  return (
    <div style={{ background: 'var(--os-theme-card-bg)', padding: '15px', borderRadius: '10px', borderLeft: `3px solid ${color}`, border: `1px solid rgba(255,255,255,0.07)` }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px', alignItems: 'flex-start' }}>
        <div>
          <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--os-theme-text)' }}>{title}</div>
          <div style={{ fontSize: '11px', color: '#888', marginTop: '2px' }}>{sub}</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: '22px', fontWeight: 300, color, lineHeight: 1 }}>{value}</div>
          {extra && <div style={{ fontSize: '10px', color: '#666', marginTop: '2px' }}>{extra}</div>}
        </div>
      </div>
      <div style={{ height: '55px', width: '100%', background: 'rgba(0,0,0,0.25)', position: 'relative', overflow: 'hidden', borderRadius: '6px' }}>
        <div style={{ position: 'absolute', top: '25%', width: '100%', borderTop: '1px dashed rgba(255,255,255,0.07)' }} />
        <div style={{ position: 'absolute', top: '50%', width: '100%', borderTop: '1px dashed rgba(255,255,255,0.07)' }} />
        <div style={{ position: 'absolute', top: '75%', width: '100%', borderTop: '1px dashed rgba(255,255,255,0.07)' }} />
        <svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
          <defs>
            <linearGradient id={`grad-${color.replace('#','')}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity="0.4" />
              <stop offset="100%" stopColor={color} stopOpacity="0.02" />
            </linearGradient>
          </defs>
          <polygon points={`0,100 ${points} 100,100`} fill={`url(#grad-${color.replace('#','')})`} />
          <polyline points={points} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" />
        </svg>
      </div>
    </div>
  );
};

const ResourcesTab = ({ cpu, mem, net, uptimeSecs }) => {
  const cpuVal = Math.round(cpu[cpu.length - 1]);
  const memVal = Math.round(mem[mem.length - 1]);
  const memGB = ((memVal / 100) * TOTAL_RAM_GB).toFixed(1);
  const netVal = Math.round(net[net.length - 1]);

  const hrs = Math.floor(uptimeSecs / 3600);
  const mins = Math.floor((uptimeSecs % 3600) / 60);
  const secs = uptimeSecs % 60;
  const uptimeStr = `${hrs}h ${mins}m ${String(secs).padStart(2,'0')}s`;

  return (
    <div style={{ padding: '16px', overflowY: 'auto', height: '100%', display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <GraphWidget
        title="CPU — Neural Engine v21"
        data={cpu}
        color="#3daee9"
        value={`${cpuVal}%`}
        sub="8-core · TypeScript / Python / C++ workloads"
        extra={`Uptime: ${uptimeStr}`}
      />
      <GraphWidget
        title="Memory — Knowledge Cache"
        data={mem}
        color="#2ecc71"
        value={`${memGB} GB`}
        sub={`${TOTAL_RAM_GB} GB DDR5 · ${memVal}% utilized`}
        extra="Federated Learning models + browser tabs"
      />
      <GraphWidget
        title="Network — Social I/O"
        data={net}
        color="#f39c12"
        value={`${netVal} KB/s`}
        sub="GitHub commits · LinkedIn pings · API calls"
        extra="IPv6 enabled · TLS 1.3"
      />
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
        <div style={{ background: 'var(--os-theme-card-bg)', padding: '12px', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.07)' }}>
          <div style={{ fontSize: '11px', color: '#888', marginBottom: '6px' }}>DISK — Research Vault</div>
          <div style={{ fontSize: '18px', fontWeight: 300, color: '#e74c3c' }}>{USED_DISK_GB} GB</div>
          <div style={{ fontSize: '10px', color: '#666', margin: '4px 0 6px' }}>of {TOTAL_DISK_GB} GB · {Math.round(USED_DISK_GB/TOTAL_DISK_GB*100)}% full</div>
          <MiniBar value={USED_DISK_GB} max={TOTAL_DISK_GB} color="#e74c3c" />
        </div>
        <div style={{ background: 'var(--os-theme-card-bg)', padding: '12px', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.07)' }}>
          <div style={{ fontSize: '11px', color: '#888', marginBottom: '6px' }}>GPU — Render Farm</div>
          <div style={{ fontSize: '18px', fontWeight: 300, color: '#9b59b6' }}>78%</div>
          <div style={{ fontSize: '10px', color: '#666', margin: '4px 0 6px' }}>CUDA cores · ML training active</div>
          <MiniBar value={78} color="#9b59b6" />
        </div>
      </div>
    </div>
  );
};

const Th = ({ col, label, sortCol, setSortCol }) => (
  <th
    onClick={() => setSortCol(col)}
    style={{ padding: '8px 10px', color: sortCol === col ? 'var(--os-theme-accent)' : '#888', cursor: 'pointer', userSelect: 'none', fontWeight: 600, fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.5px', textAlign: col === 'name' ? 'left' : 'right', whiteSpace: 'nowrap' }}
  >
    {label} {sortCol === col ? '▼' : ''}
  </th>
);

const ProcessesTab = () => {
  const [procs, setProcs] = useState(BASE_PROCESSES);
  const [sortCol, setSortCol] = useState('cpu');

  useEffect(() => {
    const id = setInterval(() => {
      setProcs(prev => prev.map(p => ({
        ...p,
        cpu: Math.max(0, Math.min(99, p.cpu + (Math.random() * 4 - 2))),
        mem: Math.max(4, p.mem + Math.round(Math.random() * 10 - 5)),
      })));
    }, 1500);
    return () => clearInterval(id);
  }, []);

  const sorted = [...procs].sort((a, b) => b[sortCol] - a[sortCol]);
  const totalCpu = procs.reduce((s, p) => s + p.cpu, 0);
  const totalMem = procs.reduce((s, p) => s + p.mem, 0);

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <div style={{ padding: '8px 12px', background: 'rgba(255,255,255,0.03)', borderBottom: '1px solid rgba(255,255,255,0.07)', fontSize: '11px', color: '#888', display: 'flex', gap: '20px' }}>
        <span>Processes: <b style={{ color: '#fff' }}>{procs.length}</b></span>
        <span>CPU total: <b style={{ color: '#3daee9' }}>{totalCpu.toFixed(1)}%</b></span>
        <span>Mem total: <b style={{ color: '#2ecc71' }}>{(totalMem / 1024).toFixed(1)} GB</b></span>
      </div>
      <div style={{ overflowY: 'auto', flexGrow: 1 }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', color: 'var(--os-theme-text)' }}>
          <thead style={{ position: 'sticky', top: 0, background: 'var(--os-theme-card-bg)', zIndex: 1 }}>
            <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
              <th style={{ padding: '8px 10px', textAlign: 'left', fontSize: '11px', color: '#888', textTransform: 'uppercase', letterSpacing: '0.5px' }}>PID</th>
              <Th col="name" label="Process" sortCol={sortCol} setSortCol={setSortCol} />
              <Th col="cpu" label="CPU %" sortCol={sortCol} setSortCol={setSortCol} />
              <Th col="mem" label="Mem MB" sortCol={sortCol} setSortCol={setSortCol} />
              <th style={{ padding: '8px 10px', textAlign: 'left', fontSize: '11px', color: '#888', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Status</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((proc) => (
              <tr key={proc.pid} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)', transition: 'background 0.2s' }}
                onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.04)'}
                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
              >
                <td style={{ padding: '7px 10px', color: '#555', fontFamily: 'monospace', fontSize: '11px' }}>{proc.pid}</td>
                <td style={{ padding: '7px 10px', maxWidth: '180px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{proc.name}</td>
                <td style={{ padding: '7px 10px', textAlign: 'right' }}>
                  <span style={{ color: proc.cpu > 20 ? '#e74c3c' : proc.cpu > 8 ? '#f39c12' : '#2ecc71', fontVariantNumeric: 'tabular-nums' }}>
                    {proc.cpu.toFixed(1)}%
                  </span>
                  <div style={{ marginTop: '3px' }}><MiniBar value={proc.cpu} color={proc.cpu > 20 ? '#e74c3c' : proc.cpu > 8 ? '#f39c12' : '#2ecc71'} /></div>
                </td>
                <td style={{ padding: '7px 10px', textAlign: 'right', color: '#aaa', fontVariantNumeric: 'tabular-nums' }}>{proc.mem}</td>
                <td style={{ padding: '7px 10px' }}><StatusBadge status={proc.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const SKILLS = [
  { label: 'Python / ML', pct: 90, color: '#3daee9' },
  { label: 'React / JS', pct: 85, color: '#2ecc71' },
  { label: 'C / Embedded', pct: 75, color: '#f39c12' },
  { label: 'Docker / DevOps', pct: 70, color: '#9b59b6' },
  { label: 'SQL / Databases', pct: 72, color: '#e74c3c' },
];

const SystemInfoTab = () => (
  <div style={{ padding: '20px', overflowY: 'auto', height: '100%', display: 'flex', flexDirection: 'column', gap: '16px' }}>
    {/* OS Banner */}
    <div style={{ background: 'var(--os-theme-card-bg)', borderRadius: '12px', padding: '20px', border: '1px solid rgba(255,255,255,0.07)', display: 'flex', gap: '16px', alignItems: 'center' }}>
      <div style={{ fontSize: '48px', lineHeight: 1 }}>🖥️</div>
      <div>
        <div style={{ fontSize: '18px', fontWeight: 700, color: 'var(--os-theme-text)' }}>AbhinavOS v6.0 "Aurora"</div>
        <div style={{ fontSize: '12px', color: '#888', marginTop: '3px' }}>React 19 + Vite · Linux kernel · Glassmorphism UI</div>
        <div style={{ fontSize: '11px', color: 'var(--os-theme-accent)', marginTop: '5px' }}>⚡ All systems nominal · No segfaults in 21 years</div>
      </div>
    </div>

    {/* Specs Grid */}
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
      {[
        { icon: '🧠', label: 'Processor', value: 'Neural Engine v21', sub: 'M.AI Deakin · APT Research Unit' },
        { icon: '💾', label: 'Memory', value: `${TOTAL_RAM_GB} GB DDR5`, sub: 'Federated learning + chrome tabs' },
        { icon: '🎨', label: 'Render Pipeline', value: 'ReactJS + CSS3', sub: 'Glassmorphism · 60 fps target' },
        { icon: '📡', label: 'Networking', value: 'REST · WebSocket · LoRa', sub: 'TLS 1.3 · IPv6 · Low-latency' },
        { icon: '🐧', label: 'OS Base', value: 'Arch Linux', sub: 'btw, I use Arch' },
        { icon: '🛠️', label: 'DevTools', value: 'nvim · tmux · git', sub: 'configured since 2019' },
        { icon: '🤖', label: 'AI Stack', value: 'PyTorch · Flower FL', sub: 'FedPer · Transformers · SHAP' },
        { icon: '⚡', label: 'Hardware', value: 'Arduino · RPi · LoRaWAN', sub: 'Smart Helmet IoT · CAN bus' },
      ].map(({ icon, label, value, sub }) => (
        <div key={label} style={{ background: 'var(--os-theme-card-bg)', padding: '13px', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.07)' }}>
          <div style={{ fontSize: '11px', color: '#666', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '4px' }}>{icon} {label}</div>
          <div style={{ fontSize: '13px', fontWeight: 600 }}>{value}</div>
          <div style={{ fontSize: '11px', color: '#777', marginTop: '2px' }}>{sub}</div>
        </div>
      ))}
    </div>

    {/* Skill Bars */}
    <div style={{ background: 'var(--os-theme-card-bg)', borderRadius: '12px', padding: '16px', border: '1px solid rgba(255,255,255,0.07)' }}>
      <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--os-theme-accent)', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '14px' }}>Skill Allocation</div>
      {SKILLS.map(({ label, pct, color }) => (
        <div key={label} style={{ marginBottom: '10px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '4px' }}>
            <span style={{ color: 'var(--os-theme-text)' }}>{label}</span>
            <span style={{ color, fontWeight: 600 }}>{pct}%</span>
          </div>
          <div style={{ height: '5px', background: 'rgba(255,255,255,0.08)', borderRadius: '3px', overflow: 'hidden' }}>
            <div style={{ width: `${pct}%`, height: '100%', background: `linear-gradient(90deg, ${color}aa, ${color})`, borderRadius: '3px' }} />
          </div>
        </div>
      ))}
    </div>

    {/* Fun fact footer */}
    <div style={{ fontSize: '11px', color: '#555', textAlign: 'center', paddingBottom: '8px' }}>
      ⚠️ No coffee script processes found. This is either very good or very bad.
    </div>
  </div>
);

const TabButton = ({ active, onClick, icon, label }) => (
  <div
    onClick={onClick}
    style={{
      padding: '10px 20px', cursor: 'pointer', display: 'flex', gap: '8px',
      alignItems: 'center', fontSize: '13px',
      background: active ? 'rgba(255,255,255,0.05)' : 'transparent',
      borderBottom: active ? '2px solid var(--os-theme-accent)' : '2px solid transparent',
      color: active ? '#fff' : '#888', transition: 'all 0.15s',
    }}
  >
    <span>{icon}</span> {label}
  </div>
);

const QUIPS = [
  'Compiling sarcasm… done.',
  'Memory leak: enthusiasm overflowing.',
  'Warning: caffeine levels critical.',
  '0 bugs detected (definition of bug updated).',
  'Achievement unlocked: thesis submitted.',
  'Kernel panic averted by sheer determination.',
];

const SystemMonitor = () => {
  const [activeTab, setActiveTab] = useState('resources');
  const [cpuHistory, setCpuHistory] = useState(() => {
    const h = [28]; for (let i = 1; i < 40; i++) h.push(Math.min(95, Math.max(5, h[i-1] + (Math.random()*18-9)))); return h;
  });
  const [memHistory, setMemHistory] = useState(() => {
    const h = [52]; for (let i = 1; i < 40; i++) h.push(Math.min(88, Math.max(30, h[i-1] + (Math.random()*8-4)))); return h;
  });
  const [netHistory, setNetHistory] = useState(() => new Array(40).fill(0).map(() => Math.random() * 40));
  const [uptimeSecs, setUptimeSecs] = useState(0);
  const [quipIdx, setQuipIdx] = useState(0);

  useEffect(() => {
    const iv = setInterval(() => {
      setCpuHistory(prev => [...prev.slice(1), Math.min(95, Math.max(5, prev[prev.length-1] + (Math.random()*18-9)))]);
      setMemHistory(prev => [...prev.slice(1), Math.min(88, Math.max(30, prev[prev.length-1] + (Math.random()*6-3)))]);
      setNetHistory(prev => [...prev.slice(1), Math.random() * 60]);
      setUptimeSecs(s => s + 1);
    }, 1000);
    const qi = setInterval(() => setQuipIdx(i => (i + 1) % QUIPS.length), 5000);
    return () => { clearInterval(iv); clearInterval(qi); };
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', background: 'transparent', color: 'var(--os-theme-text)', fontFamily: "'Segoe UI', system-ui, sans-serif" }}>
      <div style={{ display: 'flex', background: 'var(--os-theme-card-bg)', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
        <TabButton active={activeTab === 'resources'} onClick={() => setActiveTab('resources')} icon="📈" label="Performance" />
        <TabButton active={activeTab === 'processes'} onClick={() => setActiveTab('processes')} icon="⚙️" label="Processes" />
        <TabButton active={activeTab === 'system'}    onClick={() => setActiveTab('system')}    icon="ℹ️" label="System Info" />
      </div>

      <div style={{ flexGrow: 1, overflow: 'hidden' }}>
        {activeTab === 'resources' && <ResourcesTab cpu={cpuHistory} mem={memHistory} net={netHistory} uptimeSecs={uptimeSecs} />}
        {activeTab === 'processes' && <ProcessesTab />}
        {activeTab === 'system'    && <SystemInfoTab />}
      </div>

      <div style={{ padding: '5px 12px', background: 'rgba(0,0,0,0.3)', borderTop: '1px solid rgba(255,255,255,0.06)', fontSize: '10px', color: '#666', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontStyle: 'italic', color: 'var(--os-theme-accent)', opacity: 0.7, transition: 'opacity 0.5s' }}>{QUIPS[quipIdx]}</span>
        <span>{new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
      </div>
    </div>
  );
};

export default SystemMonitor;
