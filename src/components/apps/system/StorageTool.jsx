import React, { useCallback, useEffect, useState } from 'react';
import ConfirmDialog from '../../ConfirmDialog';
import { formatBytes, storageEntries } from '../../../utils/tools/format';
import { Note, Row, Rows, Section, ToolHead, Unsupported } from './common';

const DETAIL_NAMES = { caches: 'Cache storage', indexedDB: 'IndexedDB', serviceWorkerRegistrations: 'Service worker', fileSystem: 'File system' };

const readLocal = () => {
  try { return { list: storageEntries(localStorage) }; } catch { return { blocked: true, list: [] }; }
};

const StorageTool = () => {
  const supported = !!navigator.storage?.estimate;
  const [estimate, setEstimate] = useState(null);
  const [persisted, setPersisted] = useState(null);
  const [error, setError] = useState(null);
  const [local, setLocal] = useState(readLocal);
  const [confirming, setConfirming] = useState(false);

  const refresh = useCallback(() => {
    if (!supported) return () => {};
    let cancelled = false;
    navigator.storage.estimate()
      .then(e => { if (!cancelled) { setEstimate(e); setError(null); } })
      .catch(e => { if (!cancelled) setError(e?.message || 'unknown error'); });
    navigator.storage.persisted?.().then(p => { if (!cancelled) setPersisted(p); }).catch(() => {});
    return () => { cancelled = true; };
  }, [supported]);

  useEffect(() => refresh(), [refresh]);

  const reload = () => { refresh(); setLocal(readLocal()); };
  const clearAll = () => {
    try { localStorage.clear(); } catch { /* blocked: the reload below still resets in-memory state */ }
    window.location.reload();
  };

  const usage = estimate?.usage ?? null;
  const quota = estimate?.quota ?? null;
  const share = usage !== null && quota ? usage / quota : null;
  const details = estimate?.usageDetails ? Object.entries(estimate.usageDetails).filter(([, v]) => v > 0) : [];
  const localTotal = local.list.reduce((s, e) => s + e.bytes, 0);

  return (
    <>
      <ToolHead title="Storage">How much this site is storing in your browser, from the Storage API, and what it keeps in localStorage.</ToolHead>
      {!supported ? (
        <Unsupported>This browser does not expose storage estimates.</Unsupported>
      ) : error ? (
        <Unsupported>The browser refused a storage estimate ({error}).</Unsupported>
      ) : (
        <>
          <Rows>
            <Row label="Used by this site" big unit={usage !== null ? formatBytes(usage).split(' ')[1] : null}>
              {usage !== null ? formatBytes(usage).split(' ')[0] : 'Unknown'}
            </Row>
            <Row label="Quota" note="The most the browser will let this site store. Browsers often report a generous figure.">{quota !== null ? formatBytes(quota) : 'Unknown'}</Row>
            {details.map(([k, v]) => <Row key={k} label={DETAIL_NAMES[k] || k}>{formatBytes(v)}</Row>)}
            <Row label="Persistent" note={persisted ? 'The browser will not clear it under storage pressure.' : 'The browser may clear it if the device runs short of space.'}>
              {persisted === null ? 'Not reported' : persisted ? 'Yes' : 'No'}
            </Row>
          </Rows>
          {share !== null && (
            <>
              <div className="sys-bar" role="meter" aria-label="Share of quota used" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Number((share * 100).toFixed(3))}>
                <i style={{ width: `${Math.max(share * 100, share > 0 ? 0.5 : 0)}%` }} />
              </div>
              <p className="sys-chart-cap">{share < 0.0001 && share > 0 ? 'Under 0.01%' : `${(share * 100).toFixed(2)}%`} of quota</p>
            </>
          )}
        </>
      )}

      <Section title={`localStorage, ${local.list.length} key${local.list.length === 1 ? '' : 's'}, ${formatBytes(localTotal)}`}
        aside={<button type="button" className="btn btn--quiet" onClick={reload}>Refresh</button>}>
        {local.blocked ? <Unsupported>This browser blocks localStorage for this site.</Unsupported> : local.list.length ? (
          <ul className="sys-kv" aria-label="localStorage keys">
            {local.list.map(e => <li key={e.key}><span>{e.key}</span><span>{formatBytes(e.bytes)}</span></li>)}
          </ul>
        ) : <Note>Nothing is stored in localStorage.</Note>}
        <Note>Sizes count two bytes per character, the way browsers store these strings.</Note>
        <div className="sys-actions sys-gap-top">
          <button type="button" className="btn" disabled={!local.list.length} onClick={() => setConfirming(true)}>Clear this site's saved settings</button>
        </div>
      </Section>

      {confirming && (
        <div className="sys-scrim">
          <ConfirmDialog title="Clear saved settings?"
            body="This removes every localStorage key for this site, including the colour scheme and window layout, then reloads the page."
            confirmLabel="Clear and reload" onConfirm={clearAll} onCancel={() => setConfirming(false)} />
        </div>
      )}
    </>
  );
};

export default StorageTool;
