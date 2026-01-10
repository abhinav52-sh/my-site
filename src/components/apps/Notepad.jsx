import React, { useState, useEffect } from 'react';
import { useOS } from '../../context/OSContext';

const Notepad = () => {
  const [content, setContent] = useState('');
  const [lastSaved, setLastSaved] = useState(null);
  const [statusMsg, setStatusMsg] = useState('');

  // Load from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem('notepad_content');
    if (saved) {
      setContent(saved);
    }
  }, []);

  const handleSave = () => {
    localStorage.setItem('notepad_content', content);
    const now = new Date();
    setLastSaved(now);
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
    const element = document.createElement("a");
    const file = new Blob([content], { type: 'text/plain' });
    element.href = URL.createObjectURL(file);
    element.download = "note.txt";
    document.body.appendChild(element); // Required for this to work in FireFox
    element.click();
  };

  return (
    <div style={{
      height: '100%',
      display: 'flex',
      flexDirection: 'column',
      background: 'var(--os-theme-bg)', // Use theme bg but maybe slightly transparent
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
        <button
          onClick={handleSave}
          style={btnStyle}
          className="notepad-btn"
        >
          💾 Save
        </button>
        <button
          onClick={handleDownload}
          style={btnStyle}
          className="notepad-btn"
        >
          ⬇️ Download
        </button>
        <button
          onClick={handleClear}
          style={btnStyle}
          className="notepad-btn"
        >
          🗑️ Clear
        </button>
        <div style={{ flex: 1 }}></div>
        <div style={{ fontSize: '12px', opacity: 0.7, fontStyle: 'italic' }}>
          {statusMsg || (lastSaved ? `Last saved: ${lastSaved.toLocaleTimeString()}` : 'Unsaved')}
        </div>
      </div>

      {/* Editor Area */}
      <textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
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
        placeholder="Start typing your awesome ideas here..."
        spellCheck="false"
      />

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
