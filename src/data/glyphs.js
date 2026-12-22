// Line glyphs for <Icon>. 24x24 grid, drawn inside 3..21 (about 2px of
// padding), 1.6px stroke, round caps and joins, never filled. A dot is a
// zero-length segment ("h.01") so round caps draw it at stroke width.
// Each glyph is a list of [tag, attributes] children.
const p = (d) => ['path', { d }];
const c = (cx, cy, r) => ['circle', { cx, cy, r }];
const r = (x, y, width, height, rx = 1.5) => ['rect', { x, y, width, height, rx }];

export const GLYPHS = {
  pipeline: [p('M5 7c0-1.7 3.1-3 7-3s7 1.3 7 3-3.1 3-7 3-7-1.3-7-3Z'), p('M5 7v10c0 1.7 3.1 3 7 3s7-1.3 7-3V7'), p('M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3')],
  // brand: two LoRa upchirps as they look on a spectrogram (ramp, drop, ramp)

  terminal: [r(3.5, 4.5, 17, 15), p('M7.5 9.5 10.5 12l-3 2.5'), p('M12.5 15h4')],
  drive: [c(12, 12, 8.5), c(12, 12, 2), p('M12 14v6.5M10.1 11.4 3.7 9.6M13.9 11.4l6.4-1.8')],
  settings: [p('M4 7.5h9M17 7.5h3M4 16.5h3M11 16.5h9'), c(15, 7.5, 2), c(9, 16.5, 2)],
  grid: [r(4.5, 4.5, 6, 6, 1), r(13.5, 4.5, 6, 6, 1), r(4.5, 13.5, 6, 6, 1), r(13.5, 13.5, 6, 6, 1)],
  search: [c(10.5, 10.5, 6), p('m15 15 5 5')],
  'sound-on': [p('M4 9.5h3.5L12 5.5v13l-4.5-4H4z'), p('M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11')],
  'sound-off': [p('M4 9.5h3.5L12 5.5v13l-4.5-4H4z'), p('m15.5 9.5 5 5M20.5 9.5l-5 5')],
  palette: [c(12, 12, 8), p('M12 4v16M12 8h6.4M12 12h7.5M12 16h6.4')],
  download: [p('M12 4v11M7.5 10.5 12 15l4.5-4.5'), p('M5 19.5h14')],
  close: [p('m6.5 6.5 11 11M17.5 6.5l-11 11')],
  minimise: [p('M6.5 12h11')],
  maximise: [r(5.5, 5.5, 13, 13, 1.5)],
  restore: [r(5, 9, 10, 10, 1.5), p('M9 9V6.5A1.5 1.5 0 0 1 10.5 5h7A1.5 1.5 0 0 1 19 6.5v7a1.5 1.5 0 0 1-1.5 1.5H15')],
  main: [r(3.5, 5, 17, 14), p('M10 5v14'), p('M17 12h-4M14.5 10l-2 2 2 2')],
  float: [r(3.5, 9, 11, 10), p('M8.5 9V6.5A1.5 1.5 0 0 1 10 5h8.5A1.5 1.5 0 0 1 20 6.5v7a1.5 1.5 0 0 1-1.5 1.5h-4')],
  tile: [r(3.5, 4.5, 17, 15), p('M12 4.5v15M12 12h8.5')],
  helmet: [p('M5 15.5a7 7 0 0 1 14 0'), p('M3.5 15.5h17v3h-17z'), p('M12 8.5v3')],
  robot: [r(5, 8, 14, 10, 2), p('M12 8V5M12 4.5h.01'), p('M9.5 12.5h.01M14.5 12.5h.01'), p('M9.5 15h5'), p('M3 12v2.5M21 12v2.5')],
  snake: [p('M4.5 17.5h7a3 3 0 0 0 0-6h-1a3 3 0 0 1 0-6H18'), p('M19.5 5.5h.01')],
  maze: [p('M4 4h16v16H4z'), p('M8.5 4v9M12.5 8v12M16.5 4v11')],
  tetris: [p('M3.5 8.5h15v5h-5v5h-5v-5h-5z'), p('M8.5 8.5v5M13.5 8.5v5')],
  link: [p('M10 14a3.5 3.5 0 0 0 5 0l3-3a3.5 3.5 0 0 0-5-5l-1 1'), p('M14 10a3.5 3.5 0 0 0-5 0l-3 3a3.5 3.5 0 0 0 5 5l1-1')],
  copy: [r(8.5, 8.5, 11, 11), p('M15.5 8.5V6A1.5 1.5 0 0 0 14 4.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5')],
  restart: [p('M19.5 12a7.5 7.5 0 1 1-2.2-5.3'), p('M19.5 4.5v4h-4')],
  'arrow-left': [p('M19 12H5M11 6l-6 6 6 6')],
  contrast: [c(12, 12, 8.5), ['path', { d: 'M12 3.500a8.500 8.500 0 0 1 0 17z', fill: 'currentColor' }]],
  'chevron-left': [p('M14.5 6 8.5 12l6 6')],
  'chevron-right': [p('m9.5 6 6 6-6 6')],
  check: [p('m5 12.5 4.5 4.5L19 7.5')],
  github: [p('M9 19.5c-3.4 1-3.9-1.4-5.5-2M15 21v-3.4a2.6 2.6 0 0 0-.8-2.1c2.6-.3 5.3-1.2 5.3-5.6a4.3 4.3 0 0 0-1.2-3 4 4 0 0 0-.1-3s-1-.3-3.2 1.2a11 11 0 0 0-6 0C6.8 3.6 5.8 3.9 5.8 3.9a4 4 0 0 0-.1 3 4.3 4.3 0 0 0-1.2 3c0 4.4 2.7 5.3 5.3 5.6a2.6 2.6 0 0 0-.8 2.1V21')],
  linkedin: [r(4, 4, 16, 16, 2), p('M8 10.5V16M8 7.5h.01'), p('M11.5 16v-5.5M11.5 13a2.5 2.5 0 0 1 5 0v3')],
  plus: [p('M12 5v14M5 12h14')],
  // Notepad and the games (appended by the terminal/notepad/games pass)
  save: [p('M5 4.5h10.5l3.5 3.5v11.5H5z'), p('M8.5 4.5v4h6v-4'), p('M8 19.5v-5.5h8v5.5')],
  trash: [p('M4.5 7h15'), p('M9.5 7V4.5h5V7'), p('M6.5 7l1 12.5h9l1-12.5'), p('M10.5 11v5M13.5 11v5')],
  pause: [p('M9 6v12M15 6v12')],
  play: [p('M8 5.5v13l10-6.5z')],
  rotate: [p('M12 4.5a7.5 7.5 0 1 1-7.5 7.5'), p('M2.5 14.5 4.5 12l2 2.5')],
  'chevron-up': [p('m6 14.5 6-6 6 6')],
  'chevron-down': [p('m6 9.5 6 6 6-6')],
  mic: [r(9, 3.5, 6, 11, 3), p('M5.5 11.5a6.5 6.5 0 0 0 13 0'), p('M12 18v2.5')],
};
