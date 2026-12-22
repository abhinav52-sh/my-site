import { THEMES, DEFAULT_THEME } from './themes';

// Every scheme key that ever shipped, plus the names shown on screen, mapped
// onto the five keys in themes.js. Old keys live in browsers and in shared
// links (?theme=), so none of these may be removed.
const ALIAS = {
  signal: 'paper', field: 'paper', siren: 'paper', kiln: 'paper', light: 'paper',
  nightpress: 'carrier', carbon: 'carrier', default: 'carrier', tokyonight: 'carrier', dracula: 'carrier',
  catppuccin: 'carrier', nord: 'carrier', rosepine: 'carrier', oceanic: 'carrier', gruvbox: 'carrier',
  cyberpunk: 'carrier', sunset: 'carrier', petrol: 'carrier', dark: 'carrier',
  synthwave: 'blueprint', terminal: 'phosphor', forest: 'phosphor', clay: 'amber',
};

// A current key for any key or name, or null when it is unknown.
export const matchThemeKey = (key) => {
  if (typeof key !== 'string') return null;
  const k = key.trim().toLowerCase();
  if (Object.hasOwn(THEMES, k)) return k;
  return Object.hasOwn(ALIAS, k) ? ALIAS[k] : null;
};

export const resolveThemeKey = (saved) => matchThemeKey(saved) || DEFAULT_THEME;
