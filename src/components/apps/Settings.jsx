import React, { useState } from 'react';
import { useOS } from '../../context/OSContext';
import { THEMES, THEME_ORDER } from '../../data/themes';
import { Segmented } from './Segmented';
import './settings.css';

const SECTIONS = [['look', 'Look'], ['about', 'About']];
const SIZES = [['small', 'Small'], ['medium', 'Medium'], ['large', 'Large'], ['xlarge', 'Largest']];

const Switch = ({ label, note, checked, onChange }) => (
  <label className="set-switch">
    <span><span className="set-switch-label">{label}</span><span className="set-note">{note}</span></span>
    <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
  </label>
);

const Look = () => {
  const {
    osTheme, updateOSTheme, fontSize, setFontSize, dotsOn, setDotsOn,
    soundEnabled, toggleSound, windowMode, setWindowMode, isMobile,
  } = useOS();
  return (
    <>
      <section aria-labelledby="set-scheme">
        <h2 id="set-scheme" className="h2">Colours</h2>
        <div className="set-schemes" role="radiogroup" aria-labelledby="set-scheme">
          {THEME_ORDER.map(key => {
            const s = THEMES[key];
            return (
              <button key={key} type="button" role="radio" className="set-scheme" aria-checked={key === osTheme} onClick={() => updateOSTheme(key)}>
                <span className="set-swatch" aria-hidden="true" style={{ background: s.bg }}>
                  <i style={{ background: s.panel }}><b style={{ background: s.accent }} /><b style={{ background: s.text }} /></i>
                </span>
                {s.name}
              </button>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="set-size">
        <h2 id="set-size" className="h2">Text size</h2>
        <Segmented label="Text size" value={fontSize} options={SIZES} onChange={setFontSize} />
      </section>

      {!isMobile && (
        <section aria-labelledby="set-layout">
          <h2 id="set-layout" className="h2">Windows</h2>
          <Segmented label="Windows" value={windowMode} options={[['float', 'Float freely'], ['tile', 'Side by side']]} onChange={setWindowMode} />
        </section>
      )}

      <section aria-label="Extras">
        <Switch label="Dots" note="The moving dots behind the windows." checked={dotsOn} onChange={setDotsOn} />
        <Switch label="Sounds" note="Short tones when windows open and close." checked={soundEnabled} onChange={toggleSound} />
      </section>
    </>
  );
};

const About = () => (
  <section className="prose">
    <h2 className="h2">AbhinavOS</h2>
    <p>This is a pretend desktop with working parts. I made it for fun, with React.</p>
    <p>The network and device tools measure your real connection and device, and they run in your browser.</p>
    <p>My work is on <a className="link" href="/">the main site</a>.</p>
  </section>
);

const Settings = ({ win }) => {
  const { initialTab, tabRequest } = win;
  const wanted = initialTab === 'about' ? 'about' : 'look';
  // A new openSettings() call (a new tabRequest object) re-selects its tab.
  const [state, setState] = useState({ section: wanted, request: tabRequest });
  if (state.request !== tabRequest) setState({ section: wanted, request: tabRequest });

  return (
    <div className="app">
      <div className="app-pad set">
        <Segmented label="Settings" value={state.section} options={SECTIONS} onChange={(section) => setState(s => ({ ...s, section }))} />
        {state.section === 'about' ? <About /> : <Look />}
      </div>
    </div>
  );
};

export default Settings;
