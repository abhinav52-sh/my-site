import React, { useEffect, useMemo, useState } from 'react';
import { HMAC_HASH, TIME_CLAIMS, claimStatus, decodeJwt, verifyHmac } from '../../../utils/tools/jwt';
import { CopyButton, Field, Note, Row, Rows, Section, ToolHead } from './common';
import { useDebounced, useNow } from './hooks';

// Pretty JSON with spans by token role: keys muted, strings text,
// numbers/booleans/null accent, punctuation faint.
const Json = ({ value, indent = 0 }) => {
  const pad = '  '.repeat(indent);
  const inner = '  '.repeat(indent + 1);
  if (value === null || typeof value === 'number' || typeof value === 'boolean') return <span className="n">{String(value)}</span>;
  if (typeof value === 'string') return <span className="s">{JSON.stringify(value)}</span>;
  if (Array.isArray(value)) {
    if (!value.length) return <span className="p">[]</span>;
    return (
      <>
        <span className="p">[</span>{'\n'}
        {value.map((v, i) => (
          <React.Fragment key={i}>{inner}<Json value={v} indent={indent + 1} />{i < value.length - 1 && <span className="p">,</span>}{'\n'}</React.Fragment>
        ))}
        {pad}<span className="p">]</span>
      </>
    );
  }
  const entries = Object.entries(value);
  if (!entries.length) return <span className="p">{'{}'}</span>;
  return (
    <>
      <span className="p">{'{'}</span>{'\n'}
      {entries.map(([k, v], i) => (
        <React.Fragment key={k}>
          {inner}<span className="k">{JSON.stringify(k)}</span><span className="p">: </span><Json value={v} indent={indent + 1} />
          {i < entries.length - 1 && <span className="p">,</span>}{'\n'}
        </React.Fragment>
      ))}
      {pad}<span className="p">{'}'}</span>
    </>
  );
};

const fmtDate = (sec) => new Date(sec * 1000).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'medium' });

const JwtTool = ({ live }) => {
  const [token, setToken] = useState('');
  const [secret, setSecret] = useState('');
  const [check, setCheck] = useState(null);
  const now = useNow(live, 1000);
  const d = useMemo(() => decodeJwt(token), [token]);
  const decoded = d.header ? d : null;
  const debouncedSecret = useDebounced(secret, 200);
  const hmac = decoded && HMAC_HASH[decoded.alg];

  useEffect(() => {
    if (!decoded || !hmac || !debouncedSecret) return undefined;
    let cancelled = false;
    verifyHmac(decoded, debouncedSecret)
      .then(r => { if (!cancelled) setCheck({ ...r, for: `${decoded.signingInput}.${decoded.signature}|${debouncedSecret}` }); })
      .catch(e => { if (!cancelled) setCheck({ error: e.message, for: `${decoded.signingInput}.${decoded.signature}|${debouncedSecret}` }); });
    return () => { cancelled = true; };
  }, [decoded, debouncedSecret, hmac]);

  const checkKey = decoded ? `${decoded.signingInput}.${decoded.signature}|${debouncedSecret}` : null;
  const result = check && check.for === checkKey && debouncedSecret === secret ? check : null;
  const claims = decoded?.payload && typeof decoded.payload === 'object'
    ? Object.keys(TIME_CLAIMS).filter(k => k in decoded.payload) : [];

  return (
    <>
      <ToolHead title="JWT">Decodes a JSON Web Token in this browser without sending it anywhere.</ToolHead>
      <div className="sys-form sys-form--wide">
        <Field id="jwt-token" label="Token" error={d.error}>
          <textarea id="jwt-token" className="input" value={token} spellCheck={false} autoComplete="off"
            placeholder="eyJhbGciOi…" onChange={e => setToken(e.target.value)} aria-invalid={!!d.error} />
        </Field>
      </div>

      {decoded && (
        <>
          <p className="sys-note sys-note--warn">Decoded only. The signature is not verified{hmac ? ' unless you enter the secret below' : ''}.</p>
          <Rows className="sys-gap-top">
            <Row label="Algorithm">{decoded.alg || 'Not set'}{decoded.alg === 'none' ? ' (unsigned)' : ''}</Row>
            {decoded.header.typ && <Row label="Type">{decoded.header.typ}</Row>}
            {decoded.header.kid && <Row label="Key ID">{decoded.header.kid}</Row>}
            <Row label="Signature">{decoded.unsigned ? 'None' : `${decoded.signatureBytes} bytes`}</Row>
            {claims.map(k => {
              const v = decoded.payload[k];
              const st = claimStatus(k, v, now);
              return (
                <Row key={k} label={`${TIME_CLAIMS[k]} (${k})`} note={st ? <span className={st.state === 'bad' ? 'sys-bad' : st.state === 'ok' ? 'sys-ok' : undefined}>{st.text}</span> : 'Not a number of seconds, so not a valid NumericDate.'}>
                  {st ? fmtDate(v) : String(v)}
                </Row>
              );
            })}
          </Rows>

          <Section title="Header" aside={<CopyButton value={JSON.stringify(decoded.header, null, 2)} label="Copy header JSON" />}>
            <pre className="sys-json"><Json value={decoded.header} /></pre>
          </Section>
          <Section title="Payload" aside={decoded.payload !== null ? <CopyButton value={JSON.stringify(decoded.payload, null, 2)} label="Copy payload JSON" /> : null}>
            {decoded.payload !== null ? <pre className="sys-json"><Json value={decoded.payload} /></pre> : (
              <>
                <p className="sys-err">{decoded.payloadError}</p>
                {decoded.payloadText && <pre className="sys-json">{decoded.payloadText}</pre>}
              </>
            )}
          </Section>

          {hmac && (
            <Section title="Verify">
              <div className="sys-form sys-form--wide">
                <Field id="jwt-secret" label={`${decoded.alg} secret`} hint="Checked with SubtleCrypto HMAC in this browser. The secret is used as UTF-8 text.">
                  <input id="jwt-secret" className="input" type="password" value={secret} autoComplete="off" onChange={e => setSecret(e.target.value)} />
                </Field>
              </div>
              <div role="status">
                {secret && result?.error && <p className="sys-err">{result.error}</p>}
                {secret && result && !result.error && (
                  <p className={result.valid ? 'sys-ok' : 'sys-bad'}>{result.valid ? 'Signature valid for this secret.' : 'Signature invalid for this secret.'}</p>
                )}
              </div>
            </Section>
          )}
          {!hmac && decoded.alg && decoded.alg !== 'none' && (
            <Note>{decoded.alg} uses a public key, so checking it needs that key. This tool only checks HMAC tokens (HS256, HS384, HS512).</Note>
          )}
        </>
      )}
    </>
  );
};

export default JwtTool;
