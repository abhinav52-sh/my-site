import React, { useEffect, useRef } from 'react';

// Small modal confirmation (restart, shut down). Focus starts on Cancel and
// is trapped between the two buttons; Escape cancels.
const ConfirmDialog = ({ title, body, confirmLabel, onConfirm, onCancel }) => {
  const ref = useRef(null);
  useEffect(() => { ref.current?.querySelector('button')?.focus(); }, []);

  const onKeyDown = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onCancel(); return; }
    if (e.key !== 'Tab') return;
    const buttons = [...ref.current.querySelectorAll('button')];
    const first = buttons[0];
    const last = buttons[buttons.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };

  return (
    <div className="confirm" ref={ref} role="alertdialog" aria-modal="true"
      aria-labelledby="confirm-title" aria-describedby="confirm-body" onKeyDown={onKeyDown}>
      <h2 id="confirm-title" className="h2">{title}</h2>
      <p id="confirm-body" className="muted">{body}</p>
      <div className="confirm-actions">
        <button type="button" className="btn" onClick={onCancel}>Cancel</button>
        <button type="button" className="btn btn--primary" onClick={onConfirm}>{confirmLabel}</button>
      </div>
    </div>
  );
};

export default ConfirmDialog;
