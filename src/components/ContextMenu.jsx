import { createPortal } from 'react-dom';
import React, { useEffect, useLayoutEffect, useRef } from 'react';
import Icon from './Icon';

// options: { label, action, icon?, hint? } | { separator: true } | { label, heading: true }
const ContextMenu = ({ x, y, options, onClose }) => {
  const menuRef = useRef(null);
  // Measure after layout and move the menu away from the viewport edges
  // before it becomes visible (written straight to the DOM node).
  useLayoutEffect(() => {
    const el = menuRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.left = `${Math.max(8, Math.min(x, window.innerWidth - rect.width - 8))}px`;
    el.style.top = `${Math.max(8, Math.min(y, window.innerHeight - rect.height - 8))}px`;
    el.classList.add('is-ready');
  }, [x, y]);

  useEffect(() => {
    const close = () => onClose();
    window.addEventListener('click', close);
    window.addEventListener('blur', close);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('click', close);
      window.removeEventListener('blur', close);
      window.removeEventListener('resize', close);
    };
  }, [onClose]);

  useEffect(() => {
    const previous = document.activeElement;
    const menu = menuRef.current;
    menu?.querySelector('[role="menuitem"]')?.focus();
    return () => {
      if (previous?.isConnected && (menu?.contains(document.activeElement) || document.activeElement === document.body)) previous.focus();
    };
  }, []);

  const onKeyDown = (e) => {
    if (e.key === 'Escape' || e.key === 'Tab') {
      if (e.key === 'Escape') e.preventDefault();
      e.stopPropagation();
      onClose();
    } else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) {
      e.preventDefault();
      const items = [...menuRef.current.querySelectorAll('[role="menuitem"]')];
      const i = items.indexOf(document.activeElement);
      const next = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1
        : (i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      items[next]?.focus();
    }
  };

  if (!options?.length) return null;

  return createPortal(
    <div ref={menuRef} className="ctx-menu"
      role="menu" aria-label="Context actions" onKeyDown={onKeyDown}
      style={{ top: y, left: x }}
      onContextMenu={(e) => e.preventDefault()}>
      {options.map((opt, i) => {
        if (opt.separator) return <div key={i} role="separator" className="ctx-sep" />;
        if (opt.heading) return <div key={i} className="ctx-heading">{opt.label}</div>;
        return (
          <button type="button" key={i} role="menuitem" tabIndex={-1}
            className="ctx-item"
            onClick={(e) => { e.stopPropagation(); opt.action(); onClose(); }}
            onMouseEnter={(e) => e.currentTarget.focus({ preventScroll: true })}>
            {opt.icon && <Icon name={opt.icon} size={18} />}
            <span className="ctx-label">{opt.label}</span>
            {opt.hint && <span className="ctx-hint">{opt.hint}</span>}
          </button>
        );
      })}
    </div>,
    document.body,
  );
};

export default ContextMenu;
