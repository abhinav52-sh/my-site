import { CanvasTexture, SRGBColorSpace } from 'three';
import { INK, WHITE, css } from '../palette.js';

// Short names, in the order the map lists them, with where each one's button
// leads on the site.
export const STOPS = [
  { id: 'apt', name: 'Threat detector', href: '/work/thesis/', link: 'Read about the thesis' },
  { id: 'pipeline', name: 'IoT devices', href: '/work/iot-devices/', link: 'Read about this work' },
  { id: 'helmet', name: 'Mining helmet', href: '/work/mining-helmet/', link: 'Read about the helmet' },
  { id: 'capstone', name: 'DiscountMate', href: '/work/discountmate/', link: 'Read about DiscountMate' },
  { id: 'robot', name: 'Robot', href: '/work/patrol-robot/', link: 'Read about the robot' },
  { id: 'tickets', name: 'Ticket app', href: '/work/ticket-app/', link: 'Read about the app' },
  { id: 'contact', name: 'Say hello', href: 'mailto:contact@abhinavsharma.cc', link: 'Write me an email' },
];

export const FONT = "'Site Sans', system-ui, sans-serif";

// Resolves once the site's typeface can be drawn on a canvas (or it is clear
// that it is not coming, after which the fallback is used).
let ready = null;
export const fontReady = () => (ready ||= Promise.race([
  Promise.all([document.fonts?.load(`800 32px ${FONT}`), document.fonts?.load(`600 32px ${FONT}`)]).catch(() => {}),
  new Promise((r) => setTimeout(r, 4000)),
]));

// The stops' names on one texture, one row each: dark words on white. Used by
// the plates over the stops and by the signpost.
export const ROW = 1 / STOPS.length;
export function nameSheet() {
  const w = 512, h = 72;
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h * STOPS.length;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  const widths = [];           // how much of its row each name needs, 0..1
  const draw = () => {
    const g = canvas.getContext('2d');
    g.fillStyle = css(WHITE);
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.fillStyle = css(INK);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    STOPS.forEach((s, i) => {
      let size = 50;
      do { g.font = `800 ${size}px ${FONT}`; size -= 2; } while (g.measureText(s.name).width > w - 40);
      g.fillText(s.name, w / 2, h * i + h / 2 + 3);
      widths[i] = (g.measureText(s.name).width + 44) / w;
    });
    texture.needsUpdate = true;
  };
  draw();
  return { texture, draw, widths };
}
