import React from 'react';
import Icon from '../../Icon';
import { useFlag } from './hooks';

export { Segmented } from '../Segmented';

export const ToolHead = ({ title, children }) => (
  <header className="sys-head">
    <h1 className="display sys-title">{title}</h1>
    <p className="sys-lede">{children}</p>
  </header>
);

export const CopyButton = ({ value, label = 'Copy', disabled }) => {
  const [copied, flash] = useFlag();
  const [failed, flashFail] = useFlag(2500);
  const copy = async () => {
    try { await navigator.clipboard.writeText(String(value)); flash(); } catch { flashFail(); }
  };
  return (
    <button type="button" className="btn btn--quiet sys-copy" onClick={copy}
      disabled={disabled || value === null || value === undefined || value === ''}
      aria-label={`${label}${copied ? ', copied' : ''}`} title={label}>
      <Icon name={copied ? 'check' : 'copy'} size={14} />
      <span className="sys-copy-text" aria-live="polite">{copied ? 'Copied' : failed ? 'Clipboard blocked' : ''}</span>
    </button>
  );
};

// One readout: a mono field name, a value, an optional unit and copy button.
export const Row = ({ label, children, unit, copy, note, big }) => (
  <div className={big ? 'sys-row sys-row--big' : 'sys-row'}>
    <dt className="label">{label}</dt>
    <dd>
      <span className="sys-line">
        <span className={big ? 'sys-fig' : 'sys-val'}>{children}</span>
        {unit && <span className="sys-unit">{unit}</span>}
        {copy !== undefined && <CopyButton value={copy} label={`Copy ${label}`} />}
      </span>
      {note && <span className="sys-rownote">{note}</span>}
    </dd>
  </div>
);

export const Rows = ({ children, className = '' }) => <dl className={`sys-rows ${className}`}>{children}</dl>;

export const Section = ({ title, children, aside }) => (
  <section className="sys-sec">
    <div className="sys-sec-head">
      <h2 className="label">{title}</h2>
      {aside}
    </div>
    {children}
  </section>
);

export const Note = ({ children, tone }) => (
  <p className={tone ? `sys-note sys-note--${tone}` : 'sys-note'}>{children}</p>
);

export const Field = ({ id, label, children, hint, error }) => (
  <div className="sys-field">
    <label className="label" htmlFor={id}>{label}</label>
    {children}
    {error ? <p className="sys-err" role="alert">{error}</p> : hint ? <p className="sys-hint">{hint}</p> : null}
  </div>
);

export const Unsupported = ({ children }) => <p className="sys-unsupported">{children}</p>;
