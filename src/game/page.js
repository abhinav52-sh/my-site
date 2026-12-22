// What the game asks of the page. Kept here and not imported from src/utils,
// whose shared chunk brings React with it, which the game does not use.
export const isCoarsePointer = window.matchMedia('(pointer: coarse)').matches;
export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Same event names and fields as src/utils/analytics.js.
const track = (name, fields) => window.gtag?.('event', name, fields);
export const trackGameStart = (game) => track('game_start', { game_name: game, event_category: 'engagement' });
export const trackLinkClick = (type, to) => track('link_click', { link_type: type, destination: to, event_category: 'navigation' });
