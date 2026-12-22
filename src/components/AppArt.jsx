import React from 'react';
import { appVars } from '../data/apps';

// Icons on a 48x48 grid, drawn the way the dots draw: ink, with one part in
// the app's colour (--p). The paper behind them shows through as --icon-bg.
const ink = { fill: 'none', stroke: 'currentColor', strokeWidth: 3.4, strokeLinecap: 'round', strokeLinejoin: 'round' };
const hue = { ...ink, stroke: 'var(--p)' };
const tint = { fill: 'var(--p)' };
const gap = { fill: 'var(--icon-bg)' };

// One dot in the middle and rings around it, like the map of devices.
const SEEDS = [[1, 0], [7, 8], [12, 15.4]].flatMap(([n, r]) => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * Math.PI * 2 - Math.PI / 2;
  return [24 + Math.cos(a) * r, 24 + Math.sin(a) * r, r];
}));

const ART = {
  proj_tickets: <><rect x="10" y="5" width="21" height="38" rx="5" {...ink} /><path d="M17.500 11.500h6" {...ink} strokeWidth="2.600" /><path d="M18.500 20.500h23a2 2 0 0 1 2 2v2.200a3.300 3.300 0 0 0 0 6.600v2.200a2 2 0 0 1-2 2h-23a2 2 0 0 1-2-2v-2.200a3.300 3.300 0 0 0 0-6.600v-2.200a2 2 0 0 1 2-2z" style={tint} stroke="var(--icon-bg)" strokeWidth="2.400" /><path d="M33.500 24.500v7" {...ink} stroke="var(--icon-bg)" strokeWidth="2.200" /></>,
  proj_capstone: <><path d="M9 40V11M17.500 40V16M26 40V21" {...ink} strokeWidth="5" /><path d="M34.500 40V26.500M43 40v-8" {...hue} strokeWidth="5" transform="translate(-1 0)" /></>,
  proj_pipeline: <>{SEEDS.map(([x, y, r]) => <circle key={`${x}${y}`} cx={x.toFixed(2)} cy={y.toFixed(2)} r={r ? 2.7 : 3.6} style={r > 10 ? undefined : tint} />)}</>,
  proj_apt: <><circle cx="16" cy="24" r="11.500" {...ink} /><circle cx="32" cy="24" r="11.500" {...ink} /><path d="M24 15.750a11.500 11.500 0 0 1 0 16.500 11.500 11.500 0 0 1 0-16.500z" style={tint} stroke="var(--icon-bg)" strokeWidth="1" /></>,
  proj_helmet: <><path d="M7 34a16 16 0 0 1 32 0z" /><path d="M5 38.500h40" {...ink} strokeWidth="4" /><path d="M18 33V21M28 33V21" {...ink} stroke="var(--icon-bg)" strokeWidth="2.400" /><path d="M32 13.500a8 8 0 0 1 4.500 4.500M34 6a15.500 15.500 0 0 1 9.500 9.500" {...hue} strokeWidth="3.600" /></>,
  proj_robot: <><rect x="8" y="22" width="32" height="12" rx="3" /><circle cx="14" cy="37" r="6" stroke="var(--icon-bg)" strokeWidth="2.400" /><circle cx="34" cy="37" r="6" stroke="var(--icon-bg)" strokeWidth="2.400" /><path d="M20 22v-5" {...ink} /><rect x="12" y="6" width="19" height="12" rx="3.500" /><circle cx="25" cy="12" r="3.700" style={tint} /></>,

  terminal: <><rect x="4" y="7" width="40" height="34" rx="6.500" /><path d="m13 17.500 7 6.500-7 6.500" {...ink} stroke="var(--icon-bg)" strokeWidth="3.800" /><path d="M25 31h9.500" {...hue} strokeWidth="3.800" className="art-bright" /></>,
  skills: <><path d="M16.500 14.500V11A4 4 0 0 1 20.500 7h7a4 4 0 0 1 4 4v3.500" {...ink} /><path d="M9 14.500h30a5 5 0 0 1 5 5V25H4v-5.500a5 5 0 0 1 5-5zM4 28h40v8a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z" /><rect x="18.500" y="21" width="11" height="12" rx="3" style={tint} stroke="var(--icon-bg)" strokeWidth="2.400" /></>,
  notepad: <><path d="M36 25v13a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4V10a4 4 0 0 1 4-4h14" {...ink} /><path d="M15.500 18h9M15.500 25.500h5" {...ink} strokeWidth="3" /><path d="M39 7.500 24.500 28.500l-1 5.500 5-2.700L43 10.300z" style={tint} /></>,
  settings: <><path d="M6 15h19M39 15h3M6 33h3M23 33h19" {...ink} strokeWidth="4" /><circle cx="32" cy="15" r="6" {...ink} strokeWidth="4" /><circle cx="16" cy="33" r="7.500" style={tint} /></>,
  speed: <><path d="M9.300 36.500a18 18 0 1 1 29.400 0" {...ink} strokeWidth="4.600" /><path d="m21.500 24.500 13-8.500-8.500 13a3.200 3.200 0 1 1-4.500-4.500z" style={tint} /></>,
  chirp: <><path d="M4 28c4 0 4.500-12 8.500-12s4 16 7.500 16 3-16 5.700-16 2.300 16 4.500 16" {...ink} strokeWidth="3.800" /><path d="M30.200 32c2 0 1.800-16 3.700-16s1.700 16 3.400 16 1.700-12 3.200-12 1.500 5 3.500 5" {...hue} strokeWidth="3.800" /></>,
  listen: <><rect x="16.500" y="4" width="15" height="25" rx="7.500" style={tint} /><path d="M9.500 21.500a14.500 14.500 0 0 0 29 0M24 36.500V43M17 43h14" {...ink} strokeWidth="3.800" /></>,

  game_snake: <><path d="M8 39h19a7 7 0 0 0 7-7 7 7 0 0 0-7-7H17a7 7 0 0 1-7-7 7 7 0 0 1 7-7h14" {...ink} strokeWidth="7.600" /><circle cx="31" cy="9.800" r="1.500" style={gap} /><circle cx="41.500" cy="12" r="4.400" style={tint} /></>,
  game_2048: <><rect x="5" y="5" width="17.500" height="17.500" rx="4" /><rect x="25.500" y="5" width="17.500" height="17.500" rx="4" {...ink} strokeWidth="3" transform="translate(1.500 1.500) scale(.94)" /><rect x="5" y="25.500" width="17.500" height="17.500" rx="4" {...ink} strokeWidth="3" transform="translate(.8 2.200) scale(.94)" /><rect x="25.500" y="25.500" width="17.500" height="17.500" rx="4" style={tint} /><path d="M11 11.700a2.900 2.900 0 1 1 5 2L11 18.300h5.800" {...ink} stroke="var(--icon-bg)" strokeWidth="2.300" /></>,
  game_tetris: <>{[[5, 33], [5, 23], [15, 33], [35, 33], [35, 23], [25, 33]].map(([x, y]) => <rect key={`${x}${y}`} x={x} y={y} width="8.800" height="8.800" rx="2" />)}{[[15, 5], [25, 5], [35, 5], [25, 15]].map(([x, y]) => <rect key={`${x}${y}`} x={x} y={y} width="8.800" height="8.800" rx="2" style={tint} />)}</>,
  game_maze: <><path d="M17 6h20a5 5 0 0 1 5 5v26a5 5 0 0 1-5 5H11a5 5 0 0 1-5-5V11M17 6v11M31 42V31M42 20H29" {...ink} strokeWidth="3.800" /><path d="M11.500 6.500V24a4 4 0 0 0 4 4H20a3 3 0 0 1 3 3v4" {...hue} strokeWidth="3.800" /></>,
  game_tictactoe: <><path d="M17.500 6v36M30.500 6v36M6 17.500h36M6 30.500h36" {...ink} strokeWidth="2.800" /><path d="m8 8 5.500 5.500m0-5.500L8 13.500M34.500 34.500 40 40m0-5.500L34.500 40" {...ink} strokeWidth="3.200" /><circle cx="24" cy="24" r="3.500" {...hue} strokeWidth="3.400" /></>,
  signal_courier: <><path d="M4 33v-6.500c0-2.200 1.300-3.700 3.500-4.200l5.700-1.300 4.600-7.300c.9-1.500 2.300-2.200 4-2.200h8.600c1.800 0 3.200.8 4.100 2.400l3.800 7 2.600.8c2 .6 3.100 2 3.100 4.100V33z" style={tint} /><path d="M17.800 20.700 21 15.500c.3-.5.7-.7 1.300-.7H25v5.900zM28 14.800h2.600c.7 0 1.100.3 1.400.8l2.700 5.100H28z" style={gap} /><circle cx="13.500" cy="33.500" r="5.600" stroke="var(--icon-bg)" strokeWidth="2.600" /><circle cx="35" cy="33.500" r="5.600" stroke="var(--icon-bg)" strokeWidth="2.600" /></>,

  all: <>{[8.500, 24, 39.500].flatMap((y) => [8.500, 24, 39.500].map((x) => <circle key={`${x}${y}`} cx={x} cy={y} r="4.600" style={x === 24 && y === 24 ? tint : undefined} />))}</>,
  about: <><path d="M6 23 24 8l18 15M11 20v19h26V20" {...ink} strokeWidth="3.800" /><path d="M24 39V29" {...hue} strokeWidth="7" strokeLinecap="butt" /></>,
  projects: <><rect x="5" y="6" width="17" height="17" rx="4" /><rect x="26" y="6" width="17" height="17" rx="4" style={tint} /><rect x="5" y="27" width="17" height="15" rx="4" /><rect x="26" y="27" width="17" height="15" rx="4" /></>,
  contact: <><rect x="5" y="9" width="38" height="30" rx="5.500" {...ink} strokeWidth="3.800" /><path d="m11.500 17 12.500 9.500L36.500 17" {...hue} strokeWidth="3.800" /></>,
  page: <><path d="M11 6h17l10 10v23a3 3 0 0 1-3 3H11a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3z" {...ink} transform="translate(1 0)" /><path d="M24 18v15M18 27.500l6 6 6-6" {...hue} strokeWidth="3.800" /></>,
};

const AppArt = ({ name, className = 'art' }) => (
  <svg className={className} viewBox="0 0 48 48" fill="currentColor" aria-hidden="true" focusable="false">{ART[name] || ART.page}</svg>
);

// The same drawing on its own square of paper.
export const AppIcon = ({ name, color }) => (
  <span className="app-icon" style={appVars(color)}><AppArt name={name} /></span>
);

export default AppArt;
