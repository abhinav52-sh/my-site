import React, { useState } from 'react';
import { linePoints } from '../../utils/viz';

/* ════════════════════════════════════════════════════════════════
   DiscountMate — a product case study.
   Soul: a product/leadership page. The hero shows the product's core
   value (a real price-history chart with a best-buy marker), then the
   leadership story (an org chart, since the role was Team Lead) and
   the measured impact.
   ════════════════════════════════════════════════════════════════ */

const BLUE = '#3498db';
const W = 320, H = 130, PAD = 10;

// Two store price series for a sample grocery item ($)
const STORE_A = [8.5, 8.5, 9.0, 8.8, 7.6, 7.6, 8.2, 6.9, 6.9, 7.4, 8.0, 6.4];
const STORE_B = [9.2, 8.9, 8.9, 8.1, 8.1, 7.9, 7.2, 7.2, 6.8, 7.0, 6.6, 6.6];
const ALL = [...STORE_A, ...STORE_B];
const lo = Math.min(...ALL), hi = Math.max(...ALL);
const bestIdx = STORE_A.indexOf(Math.min(...STORE_A));

const PriceChart = () => {
  const ptsA = linePoints(STORE_A, W, H, PAD).split(' ');
  const ptsB = linePoints(STORE_B, W, H, PAD).split(' ');
  const [bx, by] = ptsA[bestIdx].split(',').map(Number);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
      {/* y gridlines */}
      {[0, 0.5, 1].map(t => (
        <line key={t} x1={PAD} y1={PAD + t * (H - PAD * 2)} x2={W - PAD} y2={PAD + t * (H - PAD * 2)} stroke="rgba(255,255,255,0.05)" />
      ))}
      <text x={PAD} y={PAD + 8} fill="#666" fontSize="8" fontFamily="monospace">${hi.toFixed(1)}</text>
      <text x={PAD} y={H - PAD} fill="#666" fontSize="8" fontFamily="monospace">${lo.toFixed(1)}</text>
      {/* store B */}
      <polyline points={ptsB.join(' ')} fill="none" stroke="#e67e22" strokeWidth="1.6" opacity="0.7" strokeLinejoin="round" />
      {/* store A + fill */}
      <polyline points={`${PAD},${H - PAD} ${ptsA.join(' ')} ${W - PAD},${H - PAD}`} fill={`${BLUE}12`} stroke="none" />
      <polyline points={ptsA.join(' ')} fill="none" stroke={BLUE} strokeWidth="2.2" strokeLinejoin="round" />
      {/* best-buy marker */}
      <line x1={bx} y1={PAD} x2={bx} y2={H - PAD} stroke={`${BLUE}40`} strokeDasharray="2 2" />
      <circle cx={bx} cy={by} r="4.5" fill={BLUE} stroke="#fff" strokeWidth="1.2" />
      <text x={bx} y={by - 9} fill={BLUE} fontSize="8" textAnchor="middle" fontWeight="700" fontFamily="monospace">BUY ${Math.min(...STORE_A).toFixed(2)}</text>
    </svg>
  );
};

const ORG = [
  { role: 'Team Lead', who: 'Abhinav (me)', resp: 'Architecture, code review, sprint planning, stakeholders', c: BLUE, lead: true },
  { role: '2 × Frontend', who: 'Dashboard · charts', resp: 'Components, charting, responsive UI', c: '#2ecc71' },
  { role: 'API Developer', who: 'Node / REST', resp: 'Endpoints, normalisation, caching', c: '#e67e22' },
  { role: 'QA / Data', who: 'Reliability', resp: 'Test coverage, scraper accuracy', c: '#9b59b6' },
];

const Impact = () => (
  <>
    <p style={{ fontSize: '13px', color: '#cdd6e0', lineHeight: 1.7, margin: '0 0 16px' }}>
      <strong style={{ color: '#fff' }}>DiscountMate</strong> tracks grocery prices across Australian supermarkets and tells
      you the right moment to buy. I led the 5-person frontend team across the semester capstone.
    </p>

    <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: '14px', padding: '14px', marginBottom: '14px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
        <span style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '1px', color: '#888' }}>PRICE HISTORY · sample item</span>
        <span style={{ fontSize: '10px', fontFamily: 'monospace', color: '#666' }}>12-week window</span>
      </div>
      <PriceChart />
      <div style={{ display: 'flex', gap: '16px', justifyContent: 'center', fontSize: '10px', color: '#999', marginTop: '4px' }}>
        <span><span style={{ display: 'inline-block', width: '14px', height: '3px', background: BLUE, verticalAlign: 'middle', marginRight: '5px' }} />Store A</span>
        <span><span style={{ display: 'inline-block', width: '14px', height: '3px', background: '#e67e22', verticalAlign: 'middle', marginRight: '5px' }} />Store B</span>
      </div>
    </div>

    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: '8px' }}>
      {[['5', 'team led'], ['+25%', 'user efficiency'], ['−30%', 'API latency'], ['10k+', 'products tracked']].map(([v, l]) => (
        <div key={l} style={{ background: `${BLUE}12`, border: `1px solid ${BLUE}30`, borderRadius: '8px', padding: '10px 4px', textAlign: 'center' }}>
          <div style={{ fontSize: '16px', fontWeight: 800, color: BLUE }}>{v}</div>
          <div style={{ fontSize: '9px', color: '#888', marginTop: '2px' }}>{l}</div>
        </div>
      ))}
    </div>
  </>
);

const Team = () => (
  <>
    <p style={{ fontSize: '12px', color: '#aab4c0', lineHeight: 1.7, margin: '0 0 14px' }}>
      As team lead I owned the architecture and the people — running sprints and reviews, and mentoring 3 juniors
      down to a <strong style={{ color: '#fff' }}>40% shorter ramp-up</strong>.
    </p>
    {/* lead node */}
    <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '6px' }}>
      <OrgCard {...ORG[0]} />
    </div>
    <div style={{ height: '14px', width: '2px', background: `${BLUE}40`, margin: '0 auto' }} />
    <div style={{ height: '2px', background: `${BLUE}30`, margin: '0 12px 12px' }} />
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: '8px' }}>
      {ORG.slice(1).map(o => <OrgCard key={o.role} {...o} />)}
    </div>
  </>
);

const OrgCard = ({ role, who, resp, c, lead }) => (
  <div style={{
    background: lead ? `${c}1a` : 'rgba(255,255,255,0.03)', border: `1px solid ${c}${lead ? '55' : '25'}`,
    borderRadius: '10px', padding: lead ? '12px 18px' : '10px', textAlign: 'center', minWidth: lead ? '180px' : 'auto',
  }}>
    <div style={{ fontSize: lead ? '14px' : '12px', fontWeight: 800, color: c }}>{role}</div>
    <div style={{ fontSize: '10px', color: '#bbb', marginTop: '2px', fontWeight: 600 }}>{who}</div>
    <div style={{ fontSize: '9px', color: '#777', marginTop: '4px', lineHeight: 1.4 }}>{resp}</div>
  </div>
);

const Stack = () => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
    {[
      ['Frontend', ['React.js', 'Tailwind CSS', 'Chart.js', 'React Router', 'Zustand']],
      ['Backend & Data', ['Node.js', 'Express', 'REST API', 'Python Scrapers', 'PostgreSQL']],
      ['Process', ['Agile / Sprints', 'Code Review', 'CI/CD', 'Figma', 'Git']],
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
  { id: 'impact', label: '📊 Product', render: () => <Impact /> },
  { id: 'team', label: '👥 Leadership', render: () => <Team /> },
  { id: 'stack', label: '🛠️ Stack', render: () => <Stack /> },
];

export const CapstoneApp = () => {
  const [tab, setTab] = useState('impact');
  return (
    <div style={{ height: '100%', overflowY: 'auto', overflowX: 'hidden', background: '#0a1018', color: '#e8eef5' }}>
      <div style={{ padding: '18px 18px 14px', background: `linear-gradient(135deg, ${BLUE}1a, transparent)`, borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ width: '44px', height: '44px', borderRadius: '12px', background: `linear-gradient(135deg, ${BLUE}, #2c3e50)`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '22px' }}>🛒</div>
          <div>
            <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 800 }}>DiscountMate</h2>
            <div style={{ fontSize: '11px', color: '#8a94a4' }}>Web Dev Team Lead · DataBytes Capstone · Apr–Oct 2025</div>
          </div>
        </div>
      </div>
      <div style={{ display: 'flex', gap: '6px', padding: '12px 16px 0' }}>
        {TABS.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)} style={{
            flex: 1, padding: '8px 4px', borderRadius: '8px', border: 'none', cursor: 'pointer', fontSize: '11px', fontWeight: 600,
            background: tab === t.id ? `${BLUE}26` : 'rgba(255,255,255,0.05)', color: tab === t.id ? BLUE : '#888', transition: 'all 0.2s',
          }}>{t.label}</button>
        ))}
      </div>
      <div style={{ padding: '16px' }}>{TABS.find(t => t.id === tab).render()}</div>
    </div>
  );
};

export default CapstoneApp;
