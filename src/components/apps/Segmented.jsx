import React from 'react';

// A row of choices with one selected. Arrow keys move between them.
export const Segmented = ({ label, value, options, onChange, id }) => {
  const onKeyDown = (e) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const i = options.findIndex(([key]) => key === value);
    const next = (i + step + options.length) % options.length;
    onChange(options[next][0]);
    e.currentTarget.children[next]?.focus();
  };
  return (
    <div className="seg" role="radiogroup" aria-label={label} id={id} onKeyDown={onKeyDown}>
      {options.map(([key, name]) => (
        <button key={key} type="button" role="radio" aria-checked={value === key} tabIndex={value === key ? 0 : -1}
          className="seg-btn" onClick={() => onChange(key)}>{name}</button>
      ))}
    </div>
  );
};
