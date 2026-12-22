import React, { useState } from 'react';
import { DUTY_CYCLES, LORA_BANDWIDTHS, dutyCycleLimits, loraAirtime, schematicSymbols } from '../../../utils/tools/lora';
import { formatNumber } from '../../../utils/tools/format';
import { Field, Note, Row, Rows, Section, Segmented, ToolHead } from './common';
import { useWidth } from './hooks';

const MAX_DRAWN_PREAMBLE = 64;

const ms = (s) => formatNumber(s * 1000, 3);

const intField = (raw, lo, hi, name) => {
  const s = String(raw).trim();
  if (!/^\d+$/.test(s)) return { error: `${name} must be a whole number.` };
  const n = Number(s);
  if (n < lo || n > hi) return { error: `${name} must be ${lo} to ${hi}.` };
  return { value: n };
};

// Schematic spectrogram: time runs left to right (to scale), frequency
// bottom to top across the channel bandwidth. Payload symbol values are
// pseudo-random because real ones depend on the data.
const Chirps = ({ r, bwLabel }) => {
  const [ref, width] = useWidth();
  const H = 150; const left = 58; const top = 10; const plotH = 92; const right = 6;
  const nPre = Math.min(r.nPre, MAX_DRAWN_PREAMBLE);
  const shortened = r.nPre > MAX_DRAWN_PREAMBLE;
  const total = nPre + 4.25 + r.payloadSymbols;
  const sx = (width - left - right) / total;
  const X = (sym) => left + sym * sx;
  const Y = (f) => top + (1 - f) * plotH;
  const up = (t0, v) => {
    const wrap = t0 + (1 - v);
    const parts = [`M${X(t0).toFixed(2)} ${Y(v).toFixed(2)}`, `L${X(wrap).toFixed(2)} ${Y(1).toFixed(2)}`];
    if (v > 0) parts.push(`M${X(wrap).toFixed(2)} ${Y(0).toFixed(2)}`, `L${X(t0 + 1).toFixed(2)} ${Y(v).toFixed(2)}`);
    return parts.join('');
  };
  const down = (t0, len) => `M${X(t0).toFixed(2)} ${Y(1).toFixed(2)}L${X(t0 + len).toFixed(2)} ${Y(1 - len).toFixed(2)}`;
  let pre = '';
  for (let i = 0; i < nPre; i += 1) pre += up(i, 0);
  let sfd = up(nPre, 0.25) + up(nPre + 1, 0.5);
  sfd += down(nPre + 2, 1) + down(nPre + 3, 1) + down(nPre + 4, 0.25);
  const values = schematicSymbols(r.payloadSymbols, r.SF, r.PL + 1);
  let pay = '';
  values.forEach((v, i) => { pay += up(nPre + 4.25 + i, v); });
  const yAxis = top + plotH;
  const marks = [[0, 'Preamble'], [nPre, 'Sync'], [nPre + 4.25, 'Payload']];
  return (
    <figure className="sys-chart" ref={ref}>
      <svg width={width} height={H} role="img"
        aria-label={`Schematic of one LoRa packet: ${r.nPre} preamble up-chirps, sync word and 2.25 down-chirps, then ${r.payloadSymbols} payload symbols. Total ${ms(r.toa)} ms.`}>
        <rect className="sys-band" x={left} y={top} width={Math.max(0, width - left - right)} height={plotH} />
        <text className="sys-axis" x={left - 8} y={Y(1)} textAnchor="end" dominantBaseline="hanging">+{bwLabel / 2}</text>
        <text className="sys-axis" x={left - 8} y={Y(0.5)} textAnchor="end" dominantBaseline="middle">kHz</text>
        <text className="sys-axis" x={left - 8} y={Y(0)} textAnchor="end" dominantBaseline="auto">−{bwLabel / 2}</text>
        <path className="sys-chirp sys-chirp--pre" d={pre} />
        <path className="sys-chirp sys-chirp--sfd" d={sfd} />
        <path className="sys-chirp" d={pay} />
        {marks.map(([s, name]) => (
          <g key={name}>
            <line className="sys-grid" x1={Math.round(X(s)) + 0.5} x2={Math.round(X(s)) + 0.5} y1={yAxis} y2={yAxis + 8} />
            {(name !== 'Sync' || 4.25 * sx > 34) && <text className="sys-axis" x={X(s) + 4} y={yAxis + 18} dominantBaseline="middle">{name}</text>}
          </g>
        ))}
        <text className="sys-axis" x={width - right} y={yAxis + 36} textAnchor="end">{ms(r.toa)} ms</text>
        <text className="sys-axis" x={left} y={yAxis + 36}>0</text>
      </svg>
      <figcaption className="sys-chart-cap">
        Schematic, time to scale. Payload chirp offsets are illustrative; the real ones depend on the data.{shortened ? ` Only ${MAX_DRAWN_PREAMBLE} of ${r.nPre} preamble symbols are drawn.` : ''}
      </figcaption>
    </figure>
  );
};

const LoraTool = () => {
  const [sf, setSf] = useState('7');
  const [bw, setBw] = useState('125');
  const [cr, setCr] = useState('1');
  const [payload, setPayload] = useState('13');
  const [preamble, setPreamble] = useState('8');
  const [header, setHeader] = useState('explicit');
  const [crc, setCrc] = useState('on');
  const [ldro, setLdro] = useState('auto');
  const [duty, setDuty] = useState('1');

  const pl = intField(payload, 0, 255, 'Payload');
  const pre = intField(preamble, 6, 65535, 'Preamble');
  const bwInfo = LORA_BANDWIDTHS.find(b => b.label === bw);
  const ok = !pl.error && !pre.error;
  const r = ok ? loraAirtime({
    sf: Number(sf), bwHz: bwInfo.hz, cr: Number(cr), payload: pl.value, preamble: pre.value,
    implicitHeader: header === 'implicit', crc: crc === 'on', ldro,
  }) : null;
  const dc = DUTY_CYCLES.find(d => d.key === duty);
  const lim = r ? dutyCycleLimits(r.toa, dc.value) : null;

  return (
    <>
      <ToolHead title="LoRa airtime">Time on air for one packet on a Semtech SX127x radio (the SX1278 family), using the datasheet formula.</ToolHead>
      <div className="sys-form">
        <Field id="lora-sf" label="Spreading factor">
          <select id="lora-sf" className="input" value={sf} onChange={e => setSf(e.target.value)}>
            {[6, 7, 8, 9, 10, 11, 12].map(v => <option key={v} value={v}>SF{v}</option>)}
          </select>
        </Field>
        <Field id="lora-bw" label="Bandwidth">
          <select id="lora-bw" className="input" value={bw} onChange={e => setBw(e.target.value)}>
            {LORA_BANDWIDTHS.map(b => <option key={b.label} value={b.label}>{b.label} kHz</option>)}
          </select>
        </Field>
        <Field id="lora-cr" label="Coding rate">
          <select id="lora-cr" className="input" value={cr} onChange={e => setCr(e.target.value)}>
            {[1, 2, 3, 4].map(v => <option key={v} value={v}>4/{v + 4}</option>)}
          </select>
        </Field>
        <Field id="lora-pl" label="Payload bytes" error={pl.error}>
          <input id="lora-pl" className="input" inputMode="numeric" value={payload} onChange={e => setPayload(e.target.value)} aria-invalid={!!pl.error} />
        </Field>
        <Field id="lora-pre" label="Preamble symbols" error={pre.error}>
          <input id="lora-pre" className="input" inputMode="numeric" value={preamble} onChange={e => setPreamble(e.target.value)} aria-invalid={!!pre.error} />
        </Field>
        <div className="sys-form-row">
        <div className="sys-field">
          <span className="label">Header</span>
          <Segmented label="Header" value={header} onChange={setHeader} options={[['explicit', 'Explicit'], ['implicit', 'Implicit']]} />
        </div>
        <div className="sys-field">
          <span className="label">CRC</span>
          <Segmented label="CRC" value={crc} onChange={setCrc} options={[['on', 'On'], ['off', 'Off']]} />
        </div>
        <div className="sys-field">
          <span className="label">Low data rate opt.</span>
          <Segmented label="Low data rate optimisation" value={ldro} onChange={setLdro} options={[['auto', 'Auto'], ['on', 'On'], ['off', 'Off']]} />
        </div>
        </div>
      </div>

      {r && (
        <>
          {r.sf6NeedsImplicit && <Note tone="warn">On the SX127x, SF6 works only with an implicit header. Switch the header to implicit.</Note>}
          {r.ldroMismatch && <Note tone="warn">{r.deAuto ? 'The datasheet requires low data rate optimisation when the symbol time is over 16 ms.' : 'Low data rate optimisation is forced on although the symbol time is 16 ms or less.'}</Note>}
          <Rows>
            <Row label="Time on air" big unit="ms" copy={`${ms(r.toa)} ms`}>{ms(r.toa)}</Row>
            <Row label="Symbol time" unit="ms">{ms(r.Ts)}</Row>
            <Row label="Preamble" unit="ms" note={`${r.nPre} + 4.25 symbols (sync word and frame delimiter).`}>{ms(r.tPreamble)}</Row>
            <Row label="Payload symbols" note={`${ms(r.tPayload)} ms`}>{r.payloadSymbols}</Row>
            <Row label="Low data rate opt." note={ldro === 'auto' ? 'Auto: on when the symbol time is over 16 ms.' : null}>{r.DE ? 'On' : 'Off'}</Row>
            <Row label="Equivalent bit rate" unit="bit/s" note="SF × BW / 2^SF × 4 / (4 + CR), from the datasheet.">{formatNumber(r.equivalentBitRate, 1)}</Row>
            <Row label="Payload rate" unit="bit/s" note="Payload bits over the whole time on air, preamble included.">{formatNumber(r.payloadBitRate, 1)}</Row>
          </Rows>

          <Section title="Duty cycle">
            <div className="sys-field">
              <span className="label">Limit</span>
              <Segmented label="Duty-cycle limit" value={duty} onChange={setDuty} options={DUTY_CYCLES.map(d => [d.key, d.label])} />
            </div>
            <Rows className="sys-gap-top">
              <Row label="Wait before next" unit={dc.value ? 'ms' : null} note={dc.value ? `Off time = time on air × (1 / ${dc.label} − 1).` : 'No limit: packets can go back to back.'}>{dc.value ? ms(lim.offTime) : '0'}</Row>
              <Row label="Packets per hour" note={dc.value ? `Most packets one transmitter can send per hour under a ${dc.label} limit.` : 'Back to back, with no gap.'}>{formatNumber(lim.perHour, 0)}</Row>
            </Rows>
            <Note>1%, 0.1% and 10% are the common duty-cycle classes for sub-GHz bands. Check the rule for your band and region.</Note>
          </Section>

          <Section title="Packet">
            <Chirps r={r} bwLabel={Number(bw)} />
          </Section>
        </>
      )}
    </>
  );
};

export default LoraTool;
