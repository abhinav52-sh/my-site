import React, { useEffect, useState } from 'react';
import { useOS } from '../context/OSContext';
import { THEMES } from '../data/themes';
import { stopListening, useListen } from '../utils/tools/listenStore';
import Icon from './Icon';

const Clock = () => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    // Wake once a minute, on the minute.
    let t = 0;
    const next = () => { t = setTimeout(() => { setNow(new Date()); next(); }, 60050 - (Date.now() % 60000)); };
    next();
    return () => clearTimeout(t);
  }, []);
  return <time className="bar-clock">{now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time>;
};

const TopBar = () => {
  const { toggleLauncher, launcherOpen, osTheme, toggleLight, windowMode, toggleWindowMode, isMobile, openSettings } = useOS();
  const listening = useListen().status === 'on';
  const tiling = windowMode === 'tile';
  const light = THEMES[osTheme].mode === 'light';

  return (
    <header className="topbar" data-context="bar">
      <a className="bar-back" href="/"><Icon name="arrow-left" size={18} />Back to the site</a>
      <div className="bar-end">
        {/* A live microphone is always visible, and one click stops it. */}
        {listening && (
          <button type="button" className="bar-listen" onClick={() => stopListening('stopped')}><Icon name="mic" size={18} />Stop listening</button>
        )}
        <button type="button" className="bar-search" onClick={toggleLauncher} aria-expanded={launcherOpen} aria-label="Search" title="Search (Ctrl K)">
          <Icon name="search" size={18} /><span className="bar-search-text">Search</span><kbd className="kbd">Ctrl K</kbd>
        </button>
        {!isMobile && (
          <button type="button" className="bar-icon" aria-label="Tile windows" aria-pressed={tiling}
            title={tiling ? 'Let windows float' : 'Put windows side by side'} onClick={toggleWindowMode}><Icon name="tile" size={20} /></button>
        )}
        <button type="button" className="bar-icon" aria-label={light ? 'Switch to dark colours' : 'Switch to light colours'}
          title={light ? 'Dark colours' : 'Light colours'} onClick={toggleLight}><Icon name="contrast" size={20} /></button>
        <button type="button" className="bar-icon bar-settings" aria-label="Settings" title="Settings" onClick={() => openSettings()}><Icon name="settings" size={20} /></button>
        <Clock />
      </div>
    </header>
  );
};

export default TopBar;
