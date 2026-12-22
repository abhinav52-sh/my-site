import React from 'react';
import { SHELVES } from '../data/apps';
import AppButton from './AppButton';

// A phone's home screen: the clock on top (drawn by the stage), icons below.
const PhoneHome = ({ covered, onScroll }) => (
  <div className={`phone${covered ? ' is-covered' : ''}`} onScroll={(e) => onScroll(e.currentTarget.scrollTop)}>
    {SHELVES.map((shelf) => (
      <section key={shelf.label} className="phone-shelf" aria-label={shelf.label}>
        <h2 className="phone-label">{shelf.label}</h2>
        <div className="phone-grid">
          {shelf.icons.map((icon) => (
            <AppButton key={icon.key} icon={icon} className="phone-item"><span>{icon.short || icon.title}</span></AppButton>
          ))}
        </div>
      </section>
    ))}
  </div>
);

export default PhoneHome;
