import {
  CanvasTexture, Color, DepthTexture, LessEqualCompare, LinearFilter, LineBasicMaterial, LineDashedMaterial, LineSegments, BufferGeometry, Mesh, MeshBasicMaterial,
  OrthographicCamera, PerspectiveCamera, PlaneGeometry, Scene, SRGBColorSpace, Vector3, WebGLRenderTarget,
} from 'three';
import { CHAPTERS } from '../content.js';
import { HUE, INK, TEXT, WHITE, css, deep, lift } from '../palette.js';
import { createEnv, solid, solidMaterial } from '../look/solid.js';
import { at, extrude, roundRect } from '../look/forms.js';
import { FONT, fontReady } from '../look/names.js';

// What every pocket world is built from. A pocket world is a room in its
// stop's colour, the way that work's panel is on the site: ink words straight
// on the colour, white and ink objects, and a dark pill for anything you can
// press. Nothing here is shared with the open world's scene, so either can be
// released without the other.

// Every label drawn since load, { text, textWidth, room } in canvas pixels.
// The check in docs/GAME_EXPANSION_PLAN.md fails if any text is wider than its room.
const labelLog = [];
export const labelReport = () => labelLog.slice();

const CASTS = 4;           // the layer the shadow map is drawn from
const PX = 96;             // canvas pixels per metre of label

export function pocketKit(id, ctx) {
  const chapter = CHAPTERS.find((c) => c.id === id);
  const hue = HUE[id];
  // One soft shadow map per room, drawn from above and in front.
  const sunMap = new WebGLRenderTarget(1024, 1024, { depthTexture: new DepthTexture(1024, 1024) });
  sunMap.depthTexture.compareFunction = LessEqualCompare;
  sunMap.depthTexture.minFilter = sunMap.depthTexture.magFilter = LinearFilter;
  const sun = new Vector3(0.42, 0.9, 0.62).normalize(), sunCamera = new OrthographicCamera(-14, 14, 14, -14, 1, 90);
  sunCamera.layers.set(CASTS);
  const depthOnly = new MeshBasicMaterial({ colorWrite: false });
  const env = createEnv({ fog: hue, fogNear: 300, fogFar: 900, sun, sunMap });
  const scene = new Scene();
  scene.background = new Color(hue);
  const disposables = [sunMap, sunMap.depthTexture, depthOnly];
  const track = (d) => { disposables.push(d); return d; };
  let alive = true;
  const whenFont = (fn) => { fontReady().then(() => { if (alive) fn(); }); };

  const kit = {
    chapter,
    scene,
    track,
    c: { hue, lift: lift(hue, 0.42), deep: deep(hue, 0.2), deeper: deep(hue, 0.42), ink: INK, white: WHITE, text: TEXT },
    mat: (color, opts) => track(solidMaterial(env, { color, ...opts })),
    geo: (geometry) => track(solid([geometry, WHITE])),
    // A solid object, added to the scene.
    add(geometry, color, opts) {
      const m = new Mesh(kit.geo(geometry), kit.mat(color, opts));
      scene.add(m);
      return m;
    },
    basic: (color, opacity = 1) => track(new MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1, toneMapped: false })),
    // Pairs of points, as solid or dashed lines.
    lines(points, color, { dash = 0, opacity = 1 } = {}) {
      const opts = { color, transparent: opacity < 1, opacity, toneMapped: false };
      const geo = track(new BufferGeometry().setFromPoints(points));
      const l = new LineSegments(geo, track(dash ? new LineDashedMaterial({ ...opts, dashSize: dash, gapSize: dash * 0.8 }) : new LineBasicMaterial(opts)));
      if (dash) l.computeLineDistances();
      scene.add(l);
      return l;
    },
    // Words in the scene. `size` is the letter height in metres. A plain label
    // is ink on the room's colour; `button` makes it a dark pill you can press.
    label(text, x, y, z, { size = 0.42, button = false, color = INK, wrap = Infinity } = {}) {
      const canvas = document.createElement('canvas');
      const texture = track(new CanvasTexture(canvas));
      texture.colorSpace = SRGBColorSpace;
      const mat = track(new MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, depthTest: false, toneMapped: false }));
      const mesh = new Mesh(track(new PlaneGeometry(1, 1)), mat);
      const draw = () => {
        const g = canvas.getContext('2d');
        const px = Math.round(size * PX), font = `${button ? 750 : 650} ${px}px ${FONT}`;
        g.font = font;
        const lines = [];
        for (const word of text.split(' ')) {
          const joined = lines.length ? `${lines[lines.length - 1]} ${word}` : word;
          if (lines.length && g.measureText(joined).width <= wrap * PX) lines[lines.length - 1] = joined;
          else lines.push(word);
        }
        const widest = Math.max(...lines.map((l) => g.measureText(l).width));
        const padX = Math.round(px * (button ? 0.85 : 0.2)), padY = Math.round(px * (button ? 0.5 : 0.15)), step = px * 1.25;
        canvas.width = Math.ceil(widest + padX * 2);
        canvas.height = Math.ceil(lines.length * step + padY * 2);
        g.font = font; // sizing a canvas resets it
        if (button) {
          g.fillStyle = css(INK);
          g.beginPath();
          g.roundRect(0, 0, canvas.width, canvas.height, Math.min(canvas.height / 2, px * 1.1));
          g.fill();
        }
        g.fillStyle = css(button ? WHITE : color);
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        lines.forEach((l, i) => g.fillText(l, canvas.width / 2, padY + step * (i + 0.5) + px * 0.04));
        labelLog.push({ text, textWidth: Math.ceil(widest), room: canvas.width - padX });
        if (labelLog.length > 300) labelLog.shift();
        mesh.scale.set(canvas.width / PX, canvas.height / PX, 1);
        texture.dispose(); // its size may have changed
        texture.needsUpdate = true;
      };
      draw();
      whenFont(draw);
      mesh.position.set(x, y, z);
      mesh.renderOrder = 5;
      scene.add(mesh);
      facing.push(mesh);
      return mesh;
    },
    // A flat screen `w` metres wide, painted by draw(g, cw, ch).
    screen(w, cw, chh, draw) {
      const canvas = document.createElement('canvas');
      canvas.width = cw; canvas.height = chh;
      const g = canvas.getContext('2d');
      const texture = track(new CanvasTexture(canvas));
      texture.colorSpace = SRGBColorSpace;
      texture.anisotropy = 4;
      const mesh = new Mesh(track(new PlaneGeometry(w, (w * chh) / cw)), track(new MeshBasicMaterial({ map: texture, transparent: true, toneMapped: false })));
      const redraw = () => { g.clearRect(0, 0, cw, chh); g.textBaseline = 'middle'; g.textAlign = 'left'; draw(g, cw, chh); texture.needsUpdate = true; };
      redraw();
      whenFont(redraw);
      scene.add(mesh);
      return { mesh, redraw };
    },
    // Shows one of the stop's own sentences.
    tell(i) { ctx.showCard({ lines: [chapter.lines[i]] }); },
    // The buttons of this room, from content.js. `run` maps each id to what it
    // does; one that returns false is ticked later, with done(id). Tapping the
    // thing itself should pick() its part too.
    parts(run) {
      const list = chapter.parts.map(({ id: key, name }) => ({ id: key, name, done: false, on: false }));
      const one = (key) => list.find((p) => p.id === key), show = () => ctx.setParts(list.map((p) => ({ ...p })));
      const parts = {
        list: () => list.map((p) => ({ ...p })),
        has: (key) => one(key).done,
        get active() { return list.find((p) => p.on)?.id || null; },
        get all() { return list.every((p) => p.done); },
        done(key) { if (one(key).done) return; one(key).done = true; show(); },
        pick(key) {
          list.forEach((p) => { p.on = p.id === key; });
          const { name, text } = chapter.parts.find((p) => p.id === key);
          ctx.showCard({ title: name, lines: [text] }, 16000);
          if (run[key]?.() !== false) one(key).done = true;
          show();
        },
      };
      return parts;
    },
    // The things to find in this room: done(name) ticks one off, once.
    steps(...names) {
      const seen = new Set();
      return {
        has: (n) => seen.has(n),
        get count() { return seen.size; },
        progress: () => ({ found: seen.size, total: names.length }),
        done(n) { if (seen.has(n)) return false; seen.add(n); ctx.setProgress({ found: seen.size, total: names.length }); return true; },
      };
    },
    // Several parts from look/models.js as one object.
    model(parts, x = 0, y = 0, z = 0, turn = 0, scale = 1) {
      const m = new Mesh(track(solid(...parts)), plain ||= track(solidMaterial(env)));
      m.position.set(x, y, z); m.rotation.y = turn; m.scale.setScalar(scale);
      scene.add(m);
      return m;
    },
    // The thick round-cornered board every room stands on.
    slab(w, d, r = 1) {
      const lay = [-Math.PI / 2, 0, 0];
      return kit.model([[at(extrude(roundRect(w - 0.2, d - 0.2, r, 8), 0.62), [0, -0.6, 0], lay), INK], [at(extrude(roundRect(w, d, r, 8), 0.34, 0.06), [0, -0.17, 0], lay), kit.c.lift]]);
    },
    // Where the shadows fall: a square 2r wide round this point.
    sunlight(x, y, z, r) {
      Object.assign(sunCamera, { left: -r, right: r, top: r, bottom: -r });
      sunCamera.position.set(x, y, z).addScaledVector(sun, 45);
      sunCamera.lookAt(x, y, z);
      sunCamera.updateProjectionMatrix();
    },
    // Last thing in every update: labels turn to the camera, shadows are drawn.
    finish(camera) {
      for (const m of facing) m.quaternion.copy(camera.quaternion);
      scene.traverse((o) => { if (!o.userData.hidden && o.material?.uniforms?.uSunDepth && o.material.uniforms.uOpacity.value >= 1) o.layers.enable(CASTS); });
      sunCamera.updateMatrixWorld();
      env.uSunMatrix.value.multiplyMatrices(sunCamera.projectionMatrix, sunCamera.matrixWorldInverse);
      const { background } = scene, r = ctx.renderer;
      scene.background = null; scene.overrideMaterial = depthOnly;
      r.setRenderTarget(sunMap); r.clear(); r.render(scene, sunCamera); r.setRenderTarget(null);
      scene.background = background; scene.overrideMaterial = null;
    },
    facing: (mesh) => { facing.push(mesh); },
    dispose() { alive = false; disposables.forEach((d) => d.dispose()); },
  };
  const facing = [];
  let plain = null;
  kit.sunlight(0, 2, 0, 14);
  return kit;
}

// A phone held upright gets its own arrangement in the wider rooms.
export const isUpright = () => window.innerHeight > window.innerWidth;

export const font = (weight, px) => `${weight} ${px}px ${FONT}`;
// The white rounded card behind every painted screen.
export function card(g, w, h, r = 28, color = WHITE) {
  g.fillStyle = css(color);
  g.beginPath();
  g.roundRect(0, 0, w, h, r);
  g.fill();
}

// A fixed camera you can nudge by dragging. `portrait` is a second
// { pos, look } for a view taller than it is wide, so a scene laid out for a
// wide screen can be seen along its long side on a phone. Either way it backs
// off as the view gets narrower than the shape the scene was framed for.
export function makeStageCamera({ pos, look, fov = 45, yaw = 0.5, pitch = 0.25, portrait = null, aspect0 = 16 / 9, portraitAspect0 = 0.5 }) {
  const camera = new PerspectiveCamera(fov, 1, 0.1, 400);
  const frame = (p, l, a0) => {
    const target = new Vector3(...l), off = new Vector3(...p).sub(target), r = off.length();
    return { target, r, yaw: Math.atan2(off.x, off.z), pitch: Math.asin(off.y / r), a0 };
  };
  const wide = frame(pos, look, aspect0);
  const tall = portrait ? frame(portrait.pos, portrait.look, portraitAspect0) : null;
  let uy = 0, up = 0, lifted = null, goal = null, near = 1;
  const eased = new Vector3(), shift = new Vector3();
  return {
    camera,
    // Move in on [x, y, z], `zoom` times as far away as usual. No arguments: back out.
    focus(at = null, zoom = 1) { goal = at && { at: new Vector3(...at), zoom }; },
    update(io, dt = 1 / 60) {
      const upright = camera.aspect < 1;
      const f = tall && upright ? tall : wide;
      // On an upright phone the words take the bottom: lift the picture.
      if (upright !== lifted) {
        lifted = upright;
        // (not setViewOffset(), which would overwrite the aspect)
        camera.view = upright ? { enabled: true, fullWidth: 1, fullHeight: 1, offsetX: 0, offsetY: 0.09, width: 1, height: 1 } : null;
        camera.updateProjectionMatrix();
      }
      uy += ((io?.steer || 0) * yaw - uy) * 0.1;
      up += ((io?.throttle || 0) * pitch - up) * 0.1;
      const a = f.yaw + uy, e = f.pitch + up;
      const ease = 1 - Math.exp(-dt * 3.2);
      shift.lerp(goal ? eased.copy(goal.at).sub(f.target) : eased.setScalar(0), ease);
      near += ((goal ? goal.zoom : 1) - near) * ease;
      const r = f.r * Math.max(1, f.a0 / camera.aspect) * (upright ? 1.12 : 1) * near;
      eased.copy(f.target).add(shift);
      camera.position.set(eased.x + Math.sin(a) * Math.cos(e) * r, eased.y + Math.sin(e) * r, eased.z + Math.cos(a) * Math.cos(e) * r);
      camera.lookAt(eased);
    },
  };
}
