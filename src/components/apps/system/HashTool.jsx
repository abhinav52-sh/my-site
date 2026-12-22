import React, { useEffect, useRef, useState } from 'react';
import { bytesToBase64, bytesToHex } from '../../../utils/tools/encode';
import { formatBytes } from '../../../utils/tools/format';
import { CopyButton, Field, Row, Rows, Section, Segmented, ToolHead, Unsupported } from './common';
import { useDebounced } from './hooks';

const ALGOS = ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'];
const MAX_FILE = 128 * 1024 * 1024;

const digestAll = async (buffer) => {
  const out = await Promise.all(ALGOS.map(a => crypto.subtle.digest(a, buffer)));
  return Object.fromEntries(ALGOS.map((a, i) => [a, new Uint8Array(out[i])]));
};

const HashTool = () => {
  const subtle = !!globalThis.crypto?.subtle;
  const [mode, setMode] = useState('text');
  const [text, setText] = useState('');
  const [file, setFile] = useState(null);
  const [over, setOver] = useState(false);
  const [encoding, setEncoding] = useState('hex');
  const [compare, setCompare] = useState('');
  const [state, setState] = useState({ digests: null, busy: false, progress: null, error: null, source: null });
  const readerRef = useRef(null);
  const inputRef = useRef(null);
  const debounced = useDebounced(text, 150);

  useEffect(() => {
    if (!subtle || mode !== 'text') return undefined;
    let cancelled = false;
    digestAll(new TextEncoder().encode(debounced))
      .then(d => { if (!cancelled) setState({ kind: 'text', digests: d, busy: false, progress: null, error: null, source: debounced ? `${formatBytes(new TextEncoder().encode(debounced).length)} of UTF-8 text` : 'Empty text' }); })
      .catch(e => { if (!cancelled) setState(s => ({ ...s, error: e.message })); });
    return () => { cancelled = true; };
  }, [debounced, mode, subtle]);

  useEffect(() => () => readerRef.current?.abort(), []);

  const hashFile = (f) => {
    if (!f) return;
    readerRef.current?.abort();
    setFile(f);
    if (f.size > MAX_FILE) {
      setState({ digests: null, busy: false, progress: null, error: `${f.name} is ${formatBytes(f.size)}. This tool hashes files up to ${formatBytes(MAX_FILE, 0)}, because the browser's hash API needs the whole file in memory at once.`, source: null });
      return;
    }
    const reader = new FileReader();
    readerRef.current = reader;
    setState({ digests: null, busy: true, progress: 0, error: null, source: null });
    reader.onprogress = (e) => { if (e.lengthComputable) setState(s => ({ ...s, progress: e.loaded / e.total })); };
    reader.onerror = () => setState({ digests: null, busy: false, progress: null, error: `The browser could not read ${f.name}.`, source: null });
    reader.onload = () => {
      if (readerRef.current !== reader) return;
      setState(s => ({ ...s, progress: 1 }));
      digestAll(reader.result)
        .then(d => { if (readerRef.current === reader) setState({ digests: d, busy: false, progress: null, error: null, source: `${f.name}, ${formatBytes(f.size)}`, kind: 'file' }); })
        .catch(e => setState({ digests: null, busy: false, progress: null, error: e.message, source: null }));
    };
    reader.readAsArrayBuffer(f);
  };

  const onDrop = (e) => {
    e.preventDefault();
    setOver(false);
    const f = e.dataTransfer.files?.[0];
    if (f) { setMode('file'); hashFile(f); }
  };

  const fmt = (bytes) => (encoding === 'hex' ? bytesToHex(bytes) : bytesToBase64(bytes));
  const want = compare.replace(/\s+/g, '');
  let match = null;
  if (want && state.digests && state.kind === mode) {
    const hit = ALGOS.find(a => {
      const d = state.digests[a];
      return bytesToHex(d) === want.toLowerCase() || bytesToBase64(d) === want;
    });
    match = hit ? { ok: true, text: `Matches the ${hit} digest.` } : { ok: false, text: 'Does not match any of the four digests.' };
  }

  if (!subtle) {
    return (
      <>
        <ToolHead title="Hash">SHA digests of text or a file, computed by this browser.</ToolHead>
        <Unsupported>This browser does not expose SubtleCrypto here. It needs a secure (https) page.</Unsupported>
      </>
    );
  }

  return (
    <>
      <ToolHead title="Hash">SHA digests of text or a file, computed by SubtleCrypto without anything leaving this browser.</ToolHead>
      <div className="sys-actions">
        <Segmented label="Input" value={mode} onChange={setMode} options={[['text', 'Text'], ['file', 'File']]} />
        <Segmented label="Output encoding" value={encoding} onChange={setEncoding} options={[['hex', 'Hex'], ['base64', 'Base64']]} />
      </div>

      {mode === 'text' ? (
        <div className="sys-form sys-form--wide">
          <Field id="hash-text" label="Text" hint="Hashed as UTF-8, exactly as typed (including trailing spaces and newlines).">
            <textarea id="hash-text" className="input" value={text} spellCheck={false} onChange={e => setText(e.target.value)} />
          </Field>
        </div>
      ) : (
        <div className="sys-drop" data-over={over}
          onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={onDrop}>
          {file ? <strong>{file.name}</strong> : <span>Drop a file here, or choose one.</span>}
          <span>Up to {formatBytes(MAX_FILE, 0)}. The file is read locally and never uploaded.</span>
          <input ref={inputRef} type="file" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={e => { hashFile(e.target.files?.[0]); e.target.value = ''; }} />
          <button type="button" className="btn btn--primary" onClick={() => inputRef.current?.click()}>Choose file</button>
        </div>
      )}

      <div role="status" className="sys-gap-top">
        {state.busy && <p className="sys-status"><span className="dot dot--live" aria-hidden="true" />Hashing, {state.progress !== null ? `${Math.round(state.progress * 100)}% read` : 'working'}</p>}
        {state.error && <p className="sys-err">{state.error}</p>}
      </div>
      {state.busy && state.progress !== null && (
        <div className="sys-bar" aria-hidden="true"><i style={{ width: `${state.progress * 100}%` }} /></div>
      )}

      {state.digests && !state.busy && state.kind === mode && (
        <Section title={state.source}>
          <Rows>
            {ALGOS.map(a => <Row key={a} label={a} copy={fmt(state.digests[a])}><span className="sys--out">{fmt(state.digests[a])}</span></Row>)}
          </Rows>
        </Section>
      )}

      <Section title="Compare">
        <div className="sys-form sys-form--wide">
          <Field id="hash-compare" label="Expected digest" hint="Paste a published checksum in hex or Base64. Spaces and letter case in hex are ignored.">
            <input id="hash-compare" className="input" value={compare} spellCheck={false} autoComplete="off" onChange={e => setCompare(e.target.value)} />
          </Field>
        </div>
        {match && <p className={match.ok ? 'sys-ok' : 'sys-bad'} role="status">{match.text}</p>}
      </Section>
    </>
  );
};

export default HashTool;
