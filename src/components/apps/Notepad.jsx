import React, { useState } from 'react';

const Notepad = () => {
  const [content, setContent] = useState(() => localStorage.getItem('notepad_content') || '');
  const [lastSaved, setLastSaved] = useState(null);
  const [statusMsg, setStatusMsg] = useState('');

  const handleSave = () => {
    localStorage.setItem('notepad_content', content);
    setLastSaved(new Date());
    setStatusMsg('Saved!');
    setTimeout(() => setStatusMsg(''), 2000);
  };

  const handleClear = () => {
    if (window.confirm('Are you sure you want to clear your notes?')) {
      setContent('');
      localStorage.removeItem('notepad_content');
      setStatusMsg('Cleared');
      setTimeout(() => setStatusMsg(''), 2000);
    }
  };

  const handleDownload = () => {
    const element = document.createElement('a');
    const file = new Blob([content], { type: 'text/plain' });
    element.href = URL.createObjectURL(file);
    element.download = 'note.txt';
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  const handleKeyDown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 's') {
      e.preventDefault();
      handleSave();
    }
  };

  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;
  const charCount = content.length;
  const lineCount = content ? content.split('\n').length : 1;

  return (
    <div style={{
      height: '100%',
      display: 'flex',
      flexDirection: 'column',
      background: 'var(--os-theme-bg)',
      color: 'var(--os-theme-text)',
    }}>
      {/* Toolbar */}
      <div style={{
        padding: '8px 12px',
        display: 'flex',
        gap: '8px',
        borderBottom: '1px solid rgba(255,255,255,0.1)',
        background: 'rgba(0,0,0,0.2)',
        alignItems: 'center'
      }}>
        <button onClick={handleSave} style={btnStyle} className="notepad-btn" title="Ctrl+S">
          💾 Save
        </button>
        <button onClick={handleDownload} style={btnStyle} className="notepad-btn">
          ⬇️ Download
        </button>
        <button onClick={handleClear} style={btnStyle} className="notepad-btn">
          🗑️ Clear
        </button>
        <div style={{ flex: 1 }} />
        <div style={{ fontSize: '12px', opacity: 0.6, fontStyle: 'italic' }}>
          {statusMsg || (lastSaved ? `Saved ${lastSaved.toLocaleTimeString()}` : 'Unsaved')}
        </div>
      </div>

      {/* Editor Area */}
      <textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        onKeyDown={handleKeyDown}
        style={{
          flex: 1,
          width: '100%',
          resize: 'none',
          border: 'none',
          background: 'transparent',
          color: 'inherit',
          padding: '15px',
          fontSize: '14px',
          fontFamily: "'Consolas', 'Monaco', 'Courier New', monospace",
          lineHeight: '1.6',
          outline: 'none',
        }}
        placeholder="Start typing your awesome ideas here... (Ctrl+S to save)"
        spellCheck="false"
      />

      {/* Status Bar */}
      <div style={{
        padding: '4px 12px',
        display: 'flex',
        justifyContent: 'space-between',
        borderTop: '1px solid rgba(255,255,255,0.08)',
        background: 'rgba(0,0,0,0.15)',
        fontSize: '11px',
        color: 'var(--os-theme-text-secondary, #888)',
      }}>
        <span>Ln {lineCount}</span>
        <span>{wordCount} words · {charCount} chars</span>
      </div>

      <style>{`
        .notepad-btn:hover {
          background: rgba(255,255,255,0.1) !important;
        }
      `}</style>
    </div>
  );
};

const btnStyle = {
  background: 'transparent',
  border: '1px solid rgba(255,255,255,0.1)',
  color: 'inherit',
  padding: '4px 10px',
  borderRadius: '4px',
  cursor: 'pointer',
  fontSize: '12px',
  transition: 'background 0.2s'
};

export default Notepad;
