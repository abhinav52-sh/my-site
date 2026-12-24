// Colour schemes. `carrier` and `paper` are the dark and light looks of the
// main site; the other three are the same design on a different ground.
//
// Contrast, checked on every scheme: text on bg and panel >= 7, muted >= 4.5,
// accent on panel >= 4.5, onAccent on accent >= 4.5.
//
// Keys are saved in browsers and appear in shared ?theme= links. Change names
// and values freely, never a key; older keys resolve through themeMigration.js.
export const THEMES = {
  carrier: {
    name: 'Petrol', mode: 'dark',
    bg: '#0e2830', panel: '#16363f', panel2: '#214750', line: '#2b4a53', lineStrong: '#587982',
    text: '#eaf2ef', muted: '#a9bfc0', faint: '#6d8a90',
    accent: '#ffcd42', onAccent: '#0b2027', ok: '#8bdb90', warn: '#ffcd42', err: '#ffa196',
  },
  phosphor: {
    name: 'Forest', mode: 'dark',
    bg: '#112b20', panel: '#1a3a2c', panel2: '#264b3a', line: '#2f5241', lineStrong: '#5c8370',
    text: '#ebf4ec', muted: '#a9c3b3', faint: '#6e8f7e',
    accent: '#8bdb90', onAccent: '#0c2016', ok: '#8bdb90', warn: '#ffcd42', err: '#ffa196',
  },
  amber: {
    name: 'Clay', mode: 'dark',
    bg: '#33201c', panel: '#442c26', panel2: '#573a32', line: '#5f4138', lineStrong: '#94705f',
    text: '#f8eee8', muted: '#d2b7aa', faint: '#a08274',
    accent: '#ffb27f', onAccent: '#2a1713', ok: '#8bdb90', warn: '#ffcd42', err: '#ffa196',
  },
  blueprint: {
    name: 'Blueprint', mode: 'dark',
    bg: '#142550', panel: '#1f3365', panel2: '#2c4379', line: '#354b82', lineStrong: '#667fb8',
    text: '#edf2fc', muted: '#b1c0e2', faint: '#7a8ebd',
    accent: '#74c6f8', onAccent: '#0c1938', ok: '#8bdb90', warn: '#ffcd42', err: '#ffa196',
  },
  paper: {
    name: 'Light', mode: 'light',
    bg: '#e4eeec', panel: '#fafdfc', panel2: '#e6efed', line: '#cfdedb', lineStrong: '#7d9698',
    text: '#0b2027', muted: '#45616a', faint: '#8fa5a7',
    accent: '#0d5c6b', onAccent: '#ffffff', ok: '#1b6b33', warn: '#765700', err: '#b3261e',
  },
};

export const THEME_ORDER = ['carrier', 'paper', 'phosphor', 'amber', 'blueprint'];
export const DEFAULT_THEME = 'carrier'; // os/index.html repeats the five grounds
export const LIGHT_THEME = 'paper';
