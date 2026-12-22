import React, { useEffect, useRef, useState } from 'react';
import { APPS } from '../../data/apps';
import { useReducedMotion } from '../../utils/useReducedMotion';
import './recreation.css';

// The same working recreations as on the home page (src/site/demos), each in
// a window. A demo is plain JavaScript: mount(element, { reduced }) -> { destroy }.
const DEMO = {
  proj_tickets: 'tickets', proj_capstone: 'discountmate', proj_pipeline: 'iot',
  proj_apt: 'thesis', proj_helmet: 'helmet', proj_robot: 'robot',
};
const code = import.meta.glob('../../site/demos/*.js');
const styles = import.meta.glob('../../site/demos/demos.css');

const load = async (name) => {
  const [mod] = await Promise.all([code[`../../site/demos/${name}.js`](), ...Object.values(styles).map((get) => get())]);
  return mod.default;
};

const Recreation = ({ win }) => {
  const host = useRef(null);
  const reduced = useReducedMotion();
  const [error, setError] = useState(null);
  const { more, title } = APPS[win.id];

  useEffect(() => {
    // Every mount gets an element of its own, so a late one cannot touch the next.
    const el = document.createElement('div');
    el.className = 'rec-stage';
    host.current.append(el);
    let demo = null, gone = false;
    load(DEMO[win.id]).then((mount) => { if (!gone) demo = mount(el, { reduced }); }).catch((e) => { if (!gone) setError(e); });
    return () => { gone = true; demo?.destroy?.(); el.remove(); };
  }, [win.id, reduced]);

  if (error) throw error; // the window says it did not load
  return (
    <div className="app rec" data-demo={DEMO[win.id]}>
      <div ref={host} className="rec-host" />
      {more && <p className="rec-more"><a className="link" href={more}>Read about it</a><span className="sr-only">: {title}</span></p>}
    </div>
  );
};

export default Recreation;
