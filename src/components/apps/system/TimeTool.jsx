import React, { useState } from 'react';
import { CHARSETS, buildAlphabet, entropyBits, localIso, parseDateTime, parseEpoch, randomString, strengthWord, utcOffset } from '../../../utils/tools/time';
import { humanDuration } from '../../../utils/tools/jwt';
import { CopyButton, Field, Note, Row, Rows, Section, ToolHead, Unsupported } from './common';
import { useNow } from './hooks';

const randomU32 = (n) => crypto.getRandomValues(new Uint32Array(n));
const SET_NAMES = { lower: 'a-z', upper: 'A-Z', digits: '0-9', symbols: 'Symbols' };

const Converter = ({ now }) => {
  const [epoch, setEpoch] = useState('');
  const [date, setDate] = useState('');
  const [source, setSource] = useState('epoch');
  const pe = parseEpoch(epoch);
  const pd = parseDateTime(date);
  const ms = source === 'epoch' ? pe.value : pd.value;
  const valid = ms !== null && ms !== undefined && Number.isFinite(ms);
  const d = valid ? new Date(ms) : null;
  const diff = valid ? ms - now : 0;
  return (
    <>
      <div className="sys-form sys-form--two">
        <Field id="time-epoch" label="Epoch" error={pe.error}
          hint={source === 'epoch' && pe.unit ? `Read as ${pe.unit === 's' ? 'seconds' : 'milliseconds'} (values under 10^11 are seconds).` : 'Seconds or milliseconds; the unit is detected.'}>
          <input id="time-epoch" className="input" inputMode="numeric" value={source === 'epoch' ? epoch : (valid ? String(Math.floor(ms / 1000)) : '')}
            spellCheck={false} autoComplete="off" onChange={e => { setSource('epoch'); setEpoch(e.target.value); }} aria-invalid={!!pe.error} />
        </Field>
        <Field id="time-date" label="Date and time" error={pd.error}
          hint={source === 'date' && pd.local ? 'No offset given, so it is read as local time.' : 'ISO 8601. Add Z or +hh:mm for a fixed offset.'}>
          <input id="time-date" className="input" value={source === 'date' ? date : (valid ? localIso(d) : '')}
            spellCheck={false} autoComplete="off" onChange={e => { setSource('date'); setDate(e.target.value); }} aria-invalid={!!pd.error} />
        </Field>
      </div>
      {valid && (
        <Rows>
          <Row label="Seconds" copy={String(Math.floor(ms / 1000))}>{Math.floor(ms / 1000)}</Row>
          <Row label="Milliseconds" copy={String(ms)}>{ms}</Row>
          <Row label="UTC" copy={d.toISOString()}>{d.toISOString()}</Row>
          <Row label="Local" copy={localIso(d)} note={`${d.toLocaleString(undefined, { dateStyle: 'full', timeStyle: 'long' })}`}>{localIso(d)}</Row>
          <Row label="Relative">{Math.abs(diff) < 1000 ? 'now' : diff > 0 ? `in ${humanDuration(diff)}` : `${humanDuration(diff)} ago`}</Row>
        </Rows>
      )}
    </>
  );
};

const Generators = () => {
  const hasRandom = !!globalThis.crypto?.getRandomValues;
  const hasUuid = typeof globalThis.crypto?.randomUUID === 'function';
  const [uuid, setUuid] = useState(() => (hasUuid ? crypto.randomUUID() : ''));
  const [length, setLength] = useState('24');
  const [sets, setSets] = useState({ lower: true, upper: true, digits: true, symbols: false });
  const [noLookalikes, setNoLookalikes] = useState(false);
  const len = Number(length);
  const lenOk = /^\d+$/.test(length.trim()) && len >= 4 && len <= 256;
  const alphabet = buildAlphabet(sets, { noLookalikes });
  const [secret, setSecret] = useState(() => (hasRandom ? randomString(buildAlphabet({ lower: true, upper: true, digits: true }), 24, randomU32) : ''));
  const generate = () => { if (lenOk && alphabet.length) setSecret(randomString(alphabet, len, randomU32)); };
  const bits = lenOk ? entropyBits(alphabet.length, len) : 0;
  return (
    <>
      <Section title="UUID v4" aside={hasUuid ? <button type="button" className="btn btn--quiet" onClick={() => setUuid(crypto.randomUUID())}>New</button> : null}>
        {hasUuid ? (
          <Rows><Row label="UUID" copy={uuid}><span className="sys--out">{uuid}</span></Row></Rows>
        ) : <Unsupported>This browser does not offer crypto.randomUUID here (it needs a secure https page).</Unsupported>}
      </Section>

      <Section title="Password or token">
        {!hasRandom ? <Unsupported>This browser does not offer a secure random source.</Unsupported> : (
          <>
            <div className="sys-form">
              <Field id="pw-len" label="Length" error={lenOk ? null : 'Length must be 4 to 256.'}>
                <input id="pw-len" className="input" inputMode="numeric" value={length} onChange={e => setLength(e.target.value)} aria-invalid={!lenOk} />
              </Field>
              <fieldset className="sys-field sys-field--span sys-fieldset">
                <legend className="label">Characters</legend>
                <div className="sys-checks">
                  {Object.keys(CHARSETS).map(k => (
                    <label key={k} className="sys-check">
                      <input type="checkbox" checked={sets[k]} onChange={e => setSets(s => ({ ...s, [k]: e.target.checked }))} />{SET_NAMES[k]}
                    </label>
                  ))}
                  <label className="sys-check">
                    <input type="checkbox" checked={noLookalikes} onChange={e => setNoLookalikes(e.target.checked)} />No look-alikes (I l 1 O 0 o)
                  </label>
                </div>
              </fieldset>
            </div>
            <div className="sys-actions">
              <button type="button" className="btn btn--primary" onClick={generate} disabled={!lenOk || !alphabet.length}>Generate</button>
              {!alphabet.length && <span className="sys-err">Pick at least one character set.</span>}
            </div>
            <Rows>
              <Row label="Result" copy={secret}><span className="sys--out">{secret}</span></Row>
              <Row label="Entropy" unit="bits" note={lenOk && alphabet.length ? `${len} characters from ${alphabet.length} possible, each picked uniformly with crypto.getRandomValues. Rated ${strengthWord(bits)}.` : null}>
                {lenOk && alphabet.length ? bits.toFixed(1) : 'Not yet'}
              </Row>
            </Rows>
            <Note>The entropy is for the settings above. A generated string is only as strong as those settings, and the result above may be from earlier ones until you press Generate.</Note>
          </>
        )}
      </Section>
    </>
  );
};

const TimeTool = ({ live }) => {
  const now = useNow(live, 250);
  const d = new Date(now);
  const sec = Math.floor(now / 1000);
  return (
    <>
      <ToolHead title="Time">Unix time from this device's clock, with an epoch converter and a secure random generator below it.</ToolHead>
      <Rows>
        <Row label="Unix seconds" big copy={String(sec)}>{sec}</Row>
        <Row label="Unix ms" copy={String(now)}>{now}</Row>
        <Row label="ISO 8601 UTC" copy={d.toISOString()}>{d.toISOString().replace(/\.\d{3}Z$/, 'Z')}</Row>
        <Row label="Local" copy={localIso(d)} note={`${Intl.DateTimeFormat().resolvedOptions().timeZone || ''} ${utcOffset(d)}`.trim()}>{localIso(d)}</Row>
      </Rows>
      <Section title="Convert">
        <Converter now={now} />
      </Section>
      <Generators />
    </>
  );
};

export default TimeTool;
