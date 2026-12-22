import React from 'react';
import { useOS } from '../context/OSContext';
import { APPS, appVars } from '../data/apps';
import { pointing, unpoint } from './stage/point';
import { warm } from './views';
import AppArt from './AppArt';

// One icon that opens something: in the dock, on a phone's home screen.
// `icon` is an entry of DOCK or SHELVES (data/apps.js).
const AppButton = ({ icon, className, children, onOpen, ...rest }) => {
  const { openApp } = useOS();
  const { href } = APPS[icon.id];
  const { onPointerEnter, onFocus, ...away } = pointing(icon);
  const props = {
    className, style: appVars(icon.color), 'data-launch': icon.id, ...away, ...rest,
    onPointerEnter: (e) => { warm(icon.id); onPointerEnter(e); },
    onFocus: () => { warm(icon.id); onFocus(); },
  };
  const inside = <><span className="app-icon"><AppArt name={icon.key} /></span>{children}</>;
  if (href) return <a {...props} href={href}>{inside}</a>;
  return (
    <button type="button" {...props} onClick={() => {
      unpoint(true);
      if (onOpen) onOpen(); else openApp(icon.id, { ...icon.params, toolRequest: {} });
    }}>{inside}</button>
  );
};

export default AppButton;
