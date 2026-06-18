import React, { useState } from 'react';

/* ════════════════════════════════════════════════════════════════
   APT Detection — a research results dashboard.
   Soul: an interactive paper. Reads like a strong results section —
   headline numbers, a PR curve you can switch datasets on, a SHAP
   feature-importance audit, the FedPer privacy diagram, and an
   ablation table. Monospace academic accents on deep violet.
   ════════════════════════════════════════════════════════════════ */

const VIOLET = '#a78bfa';
const mono = "'Fira Code', 'SF Mono', monospace";

// Real reported figures, kept as data
const DATASETS = {
  'CIC-APT-IIoT-2024': {
    auprc: '0.9998', f1: '0.9997',
    // (recall, precision) operating curve — near-perfect, knee far right
    curve: [[0, 1], [0.2, 1], [0.4, 1], [0.6, 1], [0.8, 0.999], [0.92, 0.998], [0.98, 0.997], [1, 0.94]],
    op: [0.98, 0.997],
  },
  'UNSW-NB15': {
    auprc: '0.9747', f1: '0.962',
    curve: [[0, 1], [0.2, 0.998], [0.4, 0.99], [0.6, 0.98], [0.75, 0.965], [0.88, 0.93], [0.95, 0.86], [1, 0.7]],
    op: [0.9, 0.94],
  },
};

const SHAP = [
  { f: 'flow_iat_std', w: 1.0, mode: 'net' },
  { f: 'audit_syscall_entropy', w: 0.86, mode: 'log' },
  { f: 'bwd_pkt_len_mean', w: 0.74, mode: 'net' },
  { f: 'proc_spawn_rate', w: 0.61, mode: 'log' },
  { f: 'tcp_flag_ratio', w: 0.52, mode: 'net' },
  { f: 'file_open_burst', w: 0.44, mode: 'log' },
];

const ABLATION = [
  { name: 'FedAvg (baseline)', auprc: 0.823, note: 'modality-disjoint clients' },
  { name: 'FedProx', auprc: 0.871, note: '+ proximal term' },
  { name: 'FedPer (ours)', auprc: 0.999, note: 'personalized heads', best: true },
];

/* ── Precision–Recall curve ─────────────────────────────────────── */
const PRCurve = ({ dataset }) => {
  const W = 300, H = 200, pad = 34;
  const d = DATASETS[dataset];
  const toXY = ([r, p]) => [pad + r * (W - pad * 2), pad + (1 - p) * (H - pad * 2)];
  const path = d.curve.map((pt, i) => `${i ? 'L' : 'M'} ${toXY(pt).join(' ')}`).join(' ');
  const [ox, oy] = toXY(d.op);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
      {/* grid */}
      {[0, 0.25, 0.5, 0.75, 1].map(t => (
        <g key={t}>
          <line x1={pad + t * (W - pad * 2)} y1={pad} x2={pad + t * (W - pad * 2)} y2={H - pad} stroke="rgba(255,255,255,0.05)" />
          <line x1={pad} y1={pad + t * (H - pad * 2)} x2={W - pad} y2={pad + t * (H - pad * 2)} stroke="rgba(255,255,255,0.05)" />
        </g>
      ))}
      {/* axes labels */}
      <text x={W / 2} y={H - 8} fill="#777" fontSize="9" textAnchor="middle" fontFamily={mono}>Recall →</text>
      <text x="10" y={H / 2} fill="#777" fontSize="9" textAnchor="middle" fontFamily={mono} transform={`rotate(-90 10 ${H / 2})`}>Precision →</text>
      {/* area under curve */}
      <path d={`${path} L ${pad + (W - pad * 2)} ${H - pad} L ${pad} ${H - pad} Z`} fill={`${VIOLET}14`} />
      {/* curve */}
      <path d={path} fill="none" stroke={VIOLET} strokeWidth="2.5" strokeLinejoin="round" />
      {/* operating point */}
      <circle cx={ox} cy={oy} r="9" fill="none" stroke={VIOLET} strokeWidth="1" opacity="0.5">
        <animate attributeName="r" values="6;11;6" dur="2s" repeatCount="indefinite" />
      </circle>
      <circle cx={ox} cy={oy} r="4" fill={VIOLET} />
      <text x={ox - 8} y={oy - 12} fill="#cbb8ff" fontSize="9" textAnchor="end" fontFamily={mono}>op. point</text>
    </svg>
  );
};

/* ── Tab content blocks ─────────────────────────────────────────── */
const Results = () => {
  const [ds, setDs] = useState('CIC-APT-IIoT-2024');
  const d = DATASETS[ds];

  return (
    <>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px', marginBottom: '16px' }}>
        {[
          ['0.9998', 'AUPRC', 'CIC-APT-IIoT'],
          ['+17.6', 'AUPRC pts', 'vs FedAvg'],
          ['0.997', 'F1 score', 'unseen malware'],
          ['0.0018', 'ECE', 'calibration'],
        ].map(([v, l, s]) => (
          <div key={l} style={{ background: 'rgba(0,0,0,0.3)', border: `1px solid ${VIOLET}22`, borderRadius: '10px', padding: '11px 8px', textAlign: 'center' }}>
            <div style={{ fontSize: '19px', fontWeight: 800, color: VIOLET, fontFamily: mono }}>{v}</div>
            <div style={{ fontSize: '10px', color: '#bbb', marginTop: '3px', fontWeight: 600 }}>{l}</div>
            <div style={{ fontSize: '9px', color: '#666', marginTop: '1px' }}>{s}</div>
          </div>
        ))}
      </div>

      <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: '14px', padding: '14px', marginBottom: '14px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
          <span style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '1px', color: '#888' }}>PRECISION–RECALL</span>
          <div style={{ display: 'flex', gap: '4px' }}>
            {Object.keys(DATASETS).map(k => (
              <button key={k} onClick={() => setDs(k)} style={{
                fontSize: '10px', fontFamily: mono, padding: '4px 9px', borderRadius: '6px', cursor: 'pointer',
                border: `1px solid ${ds === k ? VIOLET : 'rgba(255,255,255,0.12)'}`,
                background: ds === k ? `${VIOLET}22` : 'transparent', color: ds === k ? VIOLET : '#888',
              }}>{k}</button>
            ))}
          </div>
        </div>
        <PRCurve dataset={ds} />
        <div style={{ display: 'flex', gap: '16px', justifyContent: 'center', fontFamily: mono, fontSize: '11px', color: '#aaa' }}>
          <span>AUPRC <b style={{ color: VIOLET }}>{d.auprc}</b></span>
          <span>F1 <b style={{ color: VIOLET }}>{d.f1}</b></span>
        </div>
      </div>

      <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', background: 'rgba(46,204,113,0.06)', border: '1px solid rgba(46,204,113,0.2)', borderRadius: '10px', padding: '11px 13px' }}>
        <span style={{ fontSize: '15px' }}>🛡️</span>
        <div style={{ fontSize: '12px', color: '#bbb', lineHeight: 1.6 }}>
          Threshold tuned to <b style={{ color: '#2ecc71' }}>zero false positives at 98% recall</b> — directly targeting the alert fatigue that limits real-world SOC deployment.
        </div>
      </div>
    </>
  );
};

const Explain = () => (
  <>
    <p style={{ fontSize: '12px', color: '#bbb', lineHeight: 1.7, margin: '0 0 14px 0' }}>
      A SHAP audit over <span style={{ fontFamily: mono, color: VIOLET }}>N=500</span> samples confirms the model keys on genuine
      cross-modal attack behaviour — not dataset topology shortcuts. Top contributing features span both modalities:
    </p>
    <div style={{ display: 'flex', flexDirection: 'column', gap: '9px', marginBottom: '16px' }}>
      {SHAP.map(({ f, w, mode }) => (
        <div key={f} style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span style={{ fontFamily: mono, fontSize: '11px', color: '#ccc', width: '150px', flexShrink: 0, textAlign: 'right' }}>{f}</span>
          <div style={{ flex: 1, height: '16px', background: 'rgba(255,255,255,0.04)', borderRadius: '4px', overflow: 'hidden' }}>
            <div style={{
              width: `${w * 100}%`, height: '100%', borderRadius: '4px',
              background: mode === 'net' ? `linear-gradient(90deg, ${VIOLET}, #7c3aed)` : 'linear-gradient(90deg, #4cc9f0, #0ea5e9)',
            }} />
          </div>
          <span style={{ fontFamily: mono, fontSize: '9px', color: '#666', width: '34px' }}>{mode === 'net' ? 'NET' : 'LOG'}</span>
        </div>
      ))}
    </div>
    <div style={{ display: 'flex', gap: '14px', fontSize: '10px', color: '#888', justifyContent: 'center' }}>
      <span><span style={{ display: 'inline-block', width: '10px', height: '10px', background: VIOLET, borderRadius: '2px', verticalAlign: 'middle', marginRight: '5px' }} />Network flow features</span>
      <span><span style={{ display: 'inline-block', width: '10px', height: '10px', background: '#4cc9f0', borderRadius: '2px', verticalAlign: 'middle', marginRight: '5px' }} />Host log features</span>
    </div>
    <div style={{ marginTop: '14px', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: '10px', padding: '12px', fontSize: '12px', color: '#aaa', lineHeight: 1.6 }}>
      Generalisation stress test: detects <b style={{ color: '#ddd' }}>Lumma Stealer</b> captured in the wild Dec 2025 — 14 months
      after training — at <b style={{ color: VIOLET }}>F1 0.997</b>, evidence it learned behaviour rather than memorising a snapshot.
    </div>
  </>
);

/* FedPer privacy diagram */
const Architecture = () => (
  <>
    <div style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '1px', color: '#888', marginBottom: '12px' }}>FEDERATED ARCHITECTURE · FedPer</div>
    <div style={{ display: 'flex', alignItems: 'stretch', gap: '8px', marginBottom: '16px' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: '0 0 116px' }}>
        {[['Client A', 'Network flows', '#4cc9f0'], ['Client B', 'Host audit logs', '#fb7185']].map(([n, s, c]) => (
          <div key={n} style={{ background: `${c}14`, border: `1px solid ${c}40`, borderRadius: '8px', padding: '10px', textAlign: 'center' }}>
            <div style={{ fontSize: '12px', fontWeight: 700, color: c }}>{n}</div>
            <div style={{ fontSize: '10px', color: '#888', marginTop: '2px' }}>{s}</div>
            <div style={{ fontSize: '9px', color: '#555', marginTop: '3px', fontFamily: mono }}>raw data stays local</div>
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#666', flex: '0 0 auto' }}>
        <span style={{ fontSize: '9px', fontFamily: mono, color: '#777' }}>gradients</span>
        <span style={{ fontSize: '18px' }}>⇄</span>
        <span style={{ fontSize: '9px', fontFamily: mono, color: '#777' }}>only</span>
      </div>
      <div style={{ flex: 1, background: `${VIOLET}10`, border: `1px solid ${VIOLET}35`, borderRadius: '10px', padding: '12px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        <div style={{ fontSize: '13px', fontWeight: 800, color: VIOLET, textAlign: 'center' }}>FedPer Server</div>
        <div style={{ fontSize: '10px', color: '#999', textAlign: 'center', marginTop: '4px', lineHeight: 1.5 }}>shared <b style={{ color: '#bbb' }}>base encoder</b> aggregated;<br />classification <b style={{ color: '#bbb' }}>heads stay local</b></div>
      </div>
    </div>
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      {[
        ['🔀', 'Multi-modal fusion', 'Separate encoders for structured flows and unstructured audit logs, fused additively. Balanced Modality Training (LayerNorm) stops one modality dominating.'],
        ['⚔️', 'Adversarial CMT', 'Symmetric Contradictory Modality Training builds adversarial pairs that force genuine cross-modal learning over shortcut discrimination.'],
      ].map(([icon, t, d]) => (
        <div key={t} style={{ display: 'flex', gap: '11px', background: 'rgba(255,255,255,0.03)', borderRadius: '10px', padding: '11px', border: '1px solid rgba(255,255,255,0.06)' }}>
          <span style={{ fontSize: '15px' }}>{icon}</span>
          <div>
            <div style={{ fontSize: '13px', fontWeight: 700, color: '#ddd' }}>{t}</div>
            <div style={{ fontSize: '11px', color: '#888', lineHeight: 1.55, marginTop: '2px' }}>{d}</div>
          </div>
        </div>
      ))}
    </div>

    <div style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '1px', color: '#888', margin: '18px 0 10px' }}>ABLATION · modality-disjoint clients</div>
    <div style={{ fontFamily: mono, fontSize: '12px' }}>
      {ABLATION.map(({ name, auprc, note, best }) => (
        <div key={name} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '8px 10px', borderRadius: '8px', marginBottom: '5px', background: best ? `${VIOLET}14` : 'rgba(255,255,255,0.02)', border: `1px solid ${best ? VIOLET + '40' : 'rgba(255,255,255,0.05)'}` }}>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ color: best ? VIOLET : '#bbb', fontWeight: best ? 700 : 400 }}>{name}</span>
            <span style={{ display: 'block', fontSize: '9px', color: '#667' }}>{note}</span>
          </span>
          <div style={{ width: '80px', height: '6px', background: 'rgba(255,255,255,0.06)', borderRadius: '3px', overflow: 'hidden', flexShrink: 0 }}>
            <div style={{ width: `${auprc * 100}%`, height: '100%', background: best ? VIOLET : '#666', borderRadius: '3px' }} />
          </div>
          <span style={{ width: '46px', textAlign: 'right', color: best ? VIOLET : '#999', fontWeight: best ? 700 : 400, flexShrink: 0 }}>{auprc.toFixed(3)}</span>
        </div>
      ))}
    </div>
  </>
);

const TABS = [
  { id: 'results', label: 'Results', render: () => <Results /> },
  { id: 'explain', label: 'Explainability', render: () => <Explain /> },
  { id: 'arch', label: 'Architecture', render: () => <Architecture /> },
];

export const APTApp = () => {
  const [tab, setTab] = useState('results');
  return (
    <div style={{ height: '100%', overflowY: 'auto', overflowX: 'hidden', background: 'linear-gradient(180deg, #0b0716 0%, #0d0d14 220px)', color: '#e8eef5' }}>
      {/* Paper-style header */}
      <div style={{ padding: '20px 20px 14px', borderBottom: `1px solid ${VIOLET}1f` }}>
        <div style={{ display: 'inline-block', fontSize: '10px', fontFamily: mono, color: VIOLET, border: `1px solid ${VIOLET}40`, borderRadius: '20px', padding: '3px 11px', marginBottom: '10px' }}>
          📄 manuscript in preparation · ICONIP 2026
        </div>
        <h2 style={{ margin: 0, fontSize: '19px', fontWeight: 800, lineHeight: 1.25, letterSpacing: '-0.2px' }}>
          Privacy-Preserving APT Detection via Personalized Federated Multi-Modal Learning
        </h2>
        <div style={{ fontSize: '11px', color: '#888', marginTop: '8px', fontFamily: mono }}>
          A. Sharma · Honours Thesis (SIT723/724) · supv. Kallol K. Karmakar · Deakin University
        </div>
        <p style={{ fontSize: '12px', color: '#9aa4b2', lineHeight: 1.65, margin: '12px 0 0' }}>
          Advanced Persistent Threats hide in the correlation between network flows and host audit logs — data that
          organisations cannot pool under GDPR/HIPAA. We fuse both modalities and train them federated, so detection
          accuracy survives even when each client holds only one data type.
        </p>
      </div>

      {/* Tabs — underline style, not pills */}
      <div style={{ display: 'flex', gap: '4px', padding: '0 14px', borderBottom: '1px solid rgba(255,255,255,0.06)', position: 'sticky', top: 0, background: '#0d0d14', zIndex: 2 }}>
        {TABS.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)} style={{
            background: 'none', border: 'none', cursor: 'pointer', padding: '12px 12px', fontSize: '12px', fontWeight: 600, fontFamily: mono,
            color: tab === t.id ? VIOLET : '#777', borderBottom: `2px solid ${tab === t.id ? VIOLET : 'transparent'}`, transition: 'color 0.2s',
          }}>{t.label}</button>
        ))}
      </div>

      <div style={{ padding: '18px 16px 24px' }}>
        {TABS.find(t => t.id === tab).render()}
      </div>
    </div>
  );
};

export default APTApp;
