import { useEffect, useState } from 'react';

const QUERY = '(prefers-reduced-motion: reduce)';

/**
 * Imperative / non-React read of the current prefers-reduced-motion state.
 * SSR/undefined-safe. Use this for construction-time flags (e.g. passed once
 * into an imperative engine) where a live subscription isn't wanted or can't
 * be handled — see SignalCourier.jsx.
 */
export function prefersReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia(QUERY).matches;
}

/**
 * React hook that tracks prefers-reduced-motion live, updating if the user
 * flips the OS setting while the app is open.
 */
export function useReducedMotion() {
  const [reducedMotion, setReducedMotion] = useState(prefersReducedMotion);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mql = window.matchMedia(QUERY);
    const handleChange = () => setReducedMotion(mql.matches);
    handleChange();
    mql.addEventListener('change', handleChange);
    return () => mql.removeEventListener('change', handleChange);
  }, []);

  return reducedMotion;
}
