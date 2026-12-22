import React, { useState } from 'react';
import {
  BASES, base64ToText, formatBigInt, hexToText, parseBigInt, textToBase64, textToHex, urlDecode, urlEncode,
} from '../../../utils/tools/encode';
import { CopyButton, Field, Note, Segmented, ToolHead } from './common';

const CODECS = {
  base64: { name: 'Base64', enc: (t) => textToBase64(t), dec: (e) => base64ToText(e), note: 'Standard alphabet with + and / and = padding (RFC 4648 section 4).' },
  base64url: { name: 'Base64URL', enc: (t) => textToBase64(t, true), dec: (e) => base64ToText(e, true), note: 'URL-safe alphabet with - and _ and no padding, as used in JWTs (RFC 4648 section 5).' },
  url: { name: 'URL', enc: urlEncode, dec: urlDecode, note: 'Percent-encoding as encodeURIComponent does it: everything except letters, digits and - _ . ! ~ * \' ( ).' },
  hex: { name: 'Hex', enc: textToHex, dec: hexToText, note: 'The UTF-8 bytes of the text. Spaces, colons and 0x prefixes are ignored when decoding.' },
};

const MODES = [...Object.entries(CODECS).map(([k, c]) => [k, c.name]), ['bases', 'Number bases']];

const TextPair = ({ codec }) => {
  const [text, setText] = useState('Hello, LoRa ✓');
  const [encoded, setEncoded] = useState(() => codec.enc('Hello, LoRa ✓'));
  const [error, setError] = useState(null);
  const onText = (t) => { setText(t); setEncoded(codec.enc(t)); setError(null); };
  const onEncoded = (e) => {
    setEncoded(e);
    const r = codec.dec(e);
    if (r.error) setError(r.error);
    else { setText(r.value); setError(null); }
  };
  return (
    <div className="sys-form sys-form--wide">
      <Field id="enc-text" label="Text">
        <textarea id="enc-text" className="input" value={text} spellCheck={false} onChange={e => onText(e.target.value)} />
      </Field>
      <div className="sys-copyline"><CopyButton value={text} label="Copy text" /></div>
      <Field id="enc-out" label={codec.name} error={error} hint={codec.note}>
        <textarea id="enc-out" className="input" value={encoded} spellCheck={false} onChange={e => onEncoded(e.target.value)} aria-invalid={!!error} />
      </Field>
      <div className="sys-copyline"><CopyButton value={error ? '' : encoded} label={`Copy ${codec.name}`} /></div>
    </div>
  );
};

const NumberBases = () => {
  const [values, setValues] = useState({ dec: '255', hex: 'ff', bin: '11111111', oct: '377' });
  const [error, setError] = useState(null);
  const [bits, setBits] = useState(8);
  const onChange = (key, raw) => {
    const base = BASES.find(b => b.key === key);
    const r = parseBigInt(raw, base.radix);
    if (r.error) { setValues(v => ({ ...v, [key]: raw })); setError({ key, message: r.error }); return; }
    setError(null);
    if (r.value === null) { setValues({ dec: '', hex: '', bin: '', oct: '' }); setBits(0); return; }
    const next = Object.fromEntries(BASES.map(b => [b.key, b.key === key ? raw : formatBigInt(r.value, b.radix)]));
    setValues(next);
    const abs = r.value < 0n ? -r.value : r.value;
    setBits(abs === 0n ? 1 : abs.toString(2).length);
  };
  return (
    <>
      <div className="sys-form">
        {BASES.map(b => (
          <Field key={b.key} id={`base-${b.key}`} label={`${b.name}${b.prefix ? ` (${b.prefix})` : ''}`} error={error?.key === b.key ? error.message : null}>
            <input id={`base-${b.key}`} className="input" value={values[b.key]} spellCheck={false} autoComplete="off" inputMode={b.radix === 16 ? 'text' : 'numeric'}
              onChange={e => onChange(b.key, e.target.value)} aria-invalid={error?.key === b.key} />
          </Field>
        ))}
      </div>
      <Note>{bits ? `${bits} bit${bits === 1 ? '' : 's'} of magnitude. ` : ''}Any size, using BigInt. Underscores and spaces are ignored, and a minus sign is allowed.</Note>
    </>
  );
};

const EncodeTool = () => {
  const [mode, setMode] = useState('base64');
  return (
    <>
      <ToolHead title="Encode">Converts text to and from common encodings and numbers between bases, updating the other side as you type.</ToolHead>
      <div className="sys-actions">
        <Segmented label="Encoding" value={mode} onChange={setMode} options={MODES} />
      </div>
      {mode === 'bases' ? <NumberBases /> : <TextPair key={mode} codec={CODECS[mode]} />}
    </>
  );
};

export default EncodeTool;
