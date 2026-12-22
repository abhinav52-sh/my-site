import { Color } from 'three';

// The site's colours (src/site/site.css), as numbers. Each stop owns one flat
// colour, the same one its panel has on the home page.
export const INK = 0x0b2027;
export const GROUND = 0x0e2830;
export const GROUND_2 = 0x16363f;
export const TEXT = 0xeaf2ef;
export const WHITE = 0xffffff;
export const SUNNY = 0xffcd42;

export const HUB = 0x2f6f7a;      // the land around the start
export const FAR = 0x1f525d;      // far hills, and what distance fades to
export const WATER = 0x2b8596;

export const HUE = {
  intro: TEXT,
  apt: 0xbba8ff,
  helmet: 0xffcd42,
  capstone: 0x74c6f8,
  robot: 0x8bdb90,
  tickets: 0xff9fc6,
  pipeline: 0xff8a5c,
  contact: 0xe4eeec,
};

export const css = (n) => `#${n.toString(16).padStart(6, '0')}`;

const ch = (n, s) => (n >> s) & 255;
// Plain sRGB mix, returned as a number. lift() and deep() are the site's
// --lift and --deep: the lighter and darker shapes that sit on a colour.
export const mix = (a, b, t) => {
  const m = (s) => Math.round(ch(a, s) + (ch(b, s) - ch(a, s)) * t);
  return (m(16) << 16) | (m(8) << 8) | m(0);
};
export const lift = (c, t = 0.36) => mix(c, WHITE, t);
export const deep = (c, t = 0.26) => mix(c, INK, t);
export const color = (n) => new Color(n);
