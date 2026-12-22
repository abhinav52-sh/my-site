import React from 'react';
import { GLYPHS } from '../data/glyphs';

// Inline line icon. Decorative by default (aria-hidden); pass `label` when the
// icon is the only content of something a screen reader needs to name.
const Icon = ({ name, size = 18, className, label }) => {
  const glyph = GLYPHS[name] || GLYPHS.info;
  return (
    <svg
      className={className ? `icon ${className}` : 'icon'}
      width={size} height={size} viewBox="0 0 24 24"
      fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : 'true'}
      focusable="false"
    >
      {glyph.map(([tag, attrs], i) => React.createElement(tag, { key: i, ...attrs }))}
    </svg>
  );
};

export default Icon;
