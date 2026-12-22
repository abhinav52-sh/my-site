import React, { useState, useRef, useEffect } from 'react';
import Icon from '../Icon';
import { isCoarsePointer } from '../../utils/swipe';
import './notepad.css';

const KEY = 'notepad_content';
const read = () => { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } };

const Notepad = () => {
  const [content, setContent] = useState(read);
  const [saved, setSaved] = useState(content);
  const [failed, setFailed] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [pos, setPos] = useState(0);
  const textRef = useRef(null);
  const keepRef = useRef(null);

  // The Clear confirmation takes focus so Enter/Escape answer it.
  useEffect(() => { if (confirmClear) keepRef.current?.focus(); }, [confirmClear]);

  const save = () => {
    try {
      localStorage.setItem(KEY, content);
      setSaved(content);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob([content], { type: 'text/plain' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'note.txt';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  const clear = () => {
    setConfirmClear(false);
    setContent('');
    setSaved('');
    setPos(0);
    try { localStorage.removeItem(KEY); } catch { /* nothing stored */ }
    textRef.current?.focus();
  };

  const onKeyDown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      save();
    }
  };

  const syncPos = (e) => setPos(e.currentTarget.selectionStart);

  const before = content.slice(0, pos);
  const line = before.split('\n').length;
  const col = pos - before.lastIndexOf('\n');
  const words = content.trim() ? content.trim().split(/\s+/).length : 0;
  const dirty = content !== saved;
  const state = failed ? 'Not saved: storage is blocked' : dirty ? 'Edited' : 'Saved';

  return (
    <div className="app np">
      <div className="np-bar">
        <span className="np-file">note.txt</span>
        <span className={`np-state ${dirty || failed ? ' is-dirty' : ''}`} role="status">{state}</span>
        <span className="np-actions">
          {confirmClear ? (
            <span className="np-confirm" role="group" aria-label="Clear the note?">
              <span className="np-ask">Clear all?</span>
              <button type="button" className="btn btn--quiet np-danger" onClick={clear}>Clear</button>
              <button type="button" className="btn btn--quiet" ref={keepRef} onClick={() => { setConfirmClear(false); textRef.current?.focus(); }}
                onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); setConfirmClear(false); textRef.current?.focus(); } }}>Keep</button>
            </span>
          ) : (
            <>
              <button type="button" className="btn btn--quiet" onClick={save} title="Save (Ctrl+S)" aria-label="Save"><Icon name="save" size={16} /><span className="np-lbl">Save</span></button>
              <button type="button" className="btn btn--quiet" onClick={download} title="Download note.txt" aria-label="Download"><Icon name="download" size={16} /><span className="np-lbl">Download</span></button>
              <button type="button" className="btn btn--quiet" onClick={() => (content || saved ? setConfirmClear(true) : null)} disabled={!content && !saved}
                title="Clear" aria-label="Clear">
                <Icon name="trash" size={16} /><span className="np-lbl">Clear</span>
              </button>
            </>
          )}
        </span>
      </div>

      <textarea
        ref={textRef}
        className="np-text"
        value={content}
        aria-label="Note"
        placeholder={isCoarsePointer ? 'Write something. Save keeps it in this browser.' : 'Write something. Ctrl+S saves it in this browser.'}
        spellCheck="true"
        onChange={(e) => { setContent(e.target.value); setPos(e.target.selectionStart); }}
        onSelect={syncPos}
        onKeyDown={onKeyDown}
      />

      <div className="np-status" aria-label="Position and counts">
        <span>Ln {line}, Col {col}</span>
        <span>{words} {words === 1 ? 'word' : 'words'}</span>
        <span>{content.length} {content.length === 1 ? 'character' : 'characters'}</span>
      </div>
    </div>
  );
};

export default Notepad;
