import {
  BufferAttribute, BufferGeometry, CanvasTexture, Color, DataTexture, DataUtils, HalfFloatType,
  LinearFilter, LinearMipmapLinearFilter, Mesh, RGBAFormat, ShaderMaterial, Vector2, Vector3, Vector4,
} from 'three';
import { HUB, HUE, FAR, GROUND, TEXT, WATER, WHITE, css, deep, lift } from '../palette.js';
import { CHAPTERS } from '../content.js';
import { HUB_POS, ROAD_SEGMENTS } from '../terrain.js';
import { warpPoint } from '../zones.js';
import { SUN } from './solid.js';

// The land: one mesh, one pass. Every stop's surroundings are painted in that
// stop's colour. Borders, roads, pads, the lake and all shadows are worked out
// in the shader from two small textures, so they stay sharp at any distance:
//   uData    distance to the nearest road, and how far the land's borders
//            wander at this point (see warpPoint in zones.js)
//   uShadow  the shadow of everything that never moves, drawn once at the
//            start by projecting each object's triangles along the sun
// The mesh is the physics grid itself, so what you see is what you drive on.

const N = 256;            // uData texels per side
const SPAN = 512;         // metres covered, centred on the origin
export const MAP_SPAN = 300;     // metres across the round map (every stop is well inside)
export const ROAD_HALF = 3.6;
const PAD_R = 11, HUB_R = 13;

// The colour of each region: the start, then every stop with a colour.
const STOPS = CHAPTERS.filter((c) => c.id !== 'intro');
const REGIONS = [{ id: 'hub', pos: HUB_POS, color: HUB }, ...STOPS.map((c) => ({ id: c.id, pos: c.pos, color: HUE[c.id] }))];

export function regionAt(x, z) {
  const [wx, wz] = warpPoint(x, z);
  let best = REGIONS[0], bd = Infinity;
  for (const r of REGIONS) {
    const d = (wx - r.pos[0]) ** 2 + (wz - r.pos[1]) ** 2;
    if (d < bd) { bd = d; best = r; }
  }
  return best;
}

function bakeData() {
  const half = new Uint16Array(N * N * 4);
  const warp = new Float32Array(N * N * 2); // kept for drawing the map
  const segs = ROAD_SEGMENTS.map(([a, b]) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [a[0], a[1], (b[0] - a[0]) / len, (b[1] - a[1]) / len, len];
  });
  for (let j = 0; j < N; j++) {
    const z = ((j + 0.5) / N - 0.5) * SPAN;
    for (let i = 0; i < N; i++) {
      const x = ((i + 0.5) / N - 0.5) * SPAN;
      let d = 40;
      for (const [ax, az, ux, uz, len] of segs) {
        const px = x - ax, pz = z - az;
        const t = Math.max(0, Math.min(len, px * ux + pz * uz));
        d = Math.min(d, Math.hypot(px - ux * t, pz - uz * t));
      }
      const [wx, wz] = warpPoint(x, z);
      const o = (j * N + i) * 4;
      half[o] = DataUtils.toHalfFloat(d);
      half[o + 1] = DataUtils.toHalfFloat(wx - x);
      half[o + 2] = DataUtils.toHalfFloat(wz - z);
      warp.set([wx - x, wz - z], (j * N + i) * 2);
    }
  }
  const tex = new DataTexture(half, N, N, RGBAFormat, HalfFloatType);
  tex.magFilter = tex.minFilter = LinearFilter;
  tex.needsUpdate = true;
  return { tex, warp };
}

// The land seen from straight above, as a round picture `size` pixels wide.
function paintMap(warp, lake, size) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d');
  const img = g.createImageData(size, size);
  const px = new Uint32Array(img.data.buffer);
  const paint = REGIONS.map(({ color: c }) => 0xff000000 | ((c & 255) << 16) | (c & 0xff00) | (c >> 16));
  for (let j = 0; j < size; j++) {
    const z = ((j + 0.5) / size - 0.5) * MAP_SPAN, fj = (z / SPAN + 0.5) * N - 0.5, j0 = Math.floor(fj), tj = fj - j0;
    for (let i = 0; i < size; i++) {
      const x = ((i + 0.5) / size - 0.5) * MAP_SPAN, fi = (x / SPAN + 0.5) * N - 0.5, i0 = Math.floor(fi), ti = fi - i0;
      const o = (j0 * N + i0) * 2, d = o + N * 2;
      const at = (k) => (warp[o + k] * (1 - ti) + warp[o + 2 + k] * ti) * (1 - tj) + (warp[d + k] * (1 - ti) + warp[d + 2 + k] * ti) * tj;
      const wx = x + at(0), wz = z + at(1);
      let b = 0, bd = Infinity;
      for (let r = 0; r < REGIONS.length; r++) {
        const q = (wx - REGIONS[r].pos[0]) ** 2 + (wz - REGIONS[r].pos[1]) ** 2;
        if (q < bd) { bd = q; b = r; }
      }
      px[j * size + i] = paint[b];
    }
  }
  g.putImageData(img, 0, 0);
  g.translate(size / 2, size / 2);
  g.scale(size / MAP_SPAN, size / MAP_SPAN);
  const dot = (x, z, r, fill) => { g.fillStyle = css(fill); g.beginPath(); g.arc(x, z, r, 0, 7); g.fill(); };
  dot(lake.x, lake.z, lake.r, WATER);
  g.strokeStyle = css(GROUND);
  g.lineWidth = ROAD_HALF * 2;
  g.lineCap = 'round';
  for (const [a, b] of ROAD_SEGMENTS) { g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); }
  dot(...HUB_POS, HUB_R, GROUND);
  for (const s of STOPS) { dot(...s.pos, PAD_R, GROUND); dot(...s.pos, PAD_R - 3.5, WHITE); }
  // round off the corners
  g.globalCompositeOperation = 'destination-in';
  dot(0, 0, MAP_SPAN / 2, WHITE);
  return canvas;
}

// casters: [{ geometry, matrices, base }]. Every triangle is laid onto the
// ground along the sun. The ground's height there is `base`, or else the
// height the object itself stands at.
function bakeShadows(casters, size) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, size, size);
  g.fillStyle = '#fff';
  const k = size / SPAN, sx = -SUN.x / SUN.y, sz = -SUN.z / SUN.y;
  const v = new Vector3();
  for (const { geometry, matrices, base: fixed } of casters) {
    const p = geometry.attributes.position;
    for (const m of matrices) {
      const base = fixed ?? m.elements[13];
      g.beginPath();
      for (let i = 0; i < p.count; i += 3) {
        const q = [];
        for (let c = 0; c < 3; c++) {
          v.fromBufferAttribute(p, i + c).applyMatrix4(m);
          const h = Math.max(0, v.y - base);
          q.push((v.x + sx * h + SPAN / 2) * k, (v.z + sz * h + SPAN / 2) * k);
        }
        // one winding for all, so overlapping triangles add up
        const flip = (q[2] - q[0]) * (q[5] - q[1]) - (q[4] - q[0]) * (q[3] - q[1]) < 0;
        g.moveTo(q[0], q[1]);
        g.lineTo(q[flip ? 4 : 2], q[flip ? 5 : 3]);
        g.lineTo(q[flip ? 2 : 4], q[flip ? 3 : 5]);
      }
      g.fill();
    }
  }
  const tex = new CanvasTexture(canvas);
  tex.flipY = false;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.anisotropy = 4;
  return tex;
}

const VERT = /* glsl */`
varying vec3 vWorld;
varying float vFog;
uniform vec2 uFogRange;
void main() {
  vWorld = position;
  vFog = smoothstep(uFogRange.x, uFogRange.y, distance(position, cameraPosition)) * 0.9;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}
`;
const FRAG = /* glsl */`
#define N_REGIONS ${REGIONS.length}
uniform sampler2D uData, uShadow;
uniform vec3 uRegion[N_REGIONS];     // the base colour of each region
uniform vec3 uLift[N_REGIONS];
uniform vec2 uCentre[N_REGIONS];
uniform float uActive[N_REGIONS];    // 0..1: the car is on this stop's pad
uniform vec3 uRoad, uWater, uFoam, uFar, uInk, uFog, uSun, uCar;
uniform vec2 uCarDir;
uniform vec4 uRing;                  // the horn: x, z, radius, strength
uniform vec3 uLake;
uniform float uTime;
varying vec3 vWorld;
varying float vFog;

float inside(float d, float aa) { return 1.0 - smoothstep(-aa, aa, d); }

void main() {
  vec2 p = vWorld.xz;
  float px = max(length(dFdx(p)), length(dFdy(p)));
  vec2 uv = p / ${SPAN.toFixed(1)} + 0.5;
  vec3 D = texture2D(uData, uv).rgb;

  // Which region is this, and how far is its border with the next one?
  vec2 q = p + D.gb;
  float a = 1e9, b = 1e9;
  vec3 col = vec3(0.0), next = vec3(0.0), up = vec3(0.0);
  vec3 pad = vec3(0.0);
  float padMask = 0.0, padRing = 0.0;
  float aa = px * 0.75 + 0.02;
  for (int i = 0; i < N_REGIONS; i++) {
    float d = distance(q, uCentre[i]);
    if (d < a) { b = a; next = col; a = d; col = uRegion[i]; up = uLift[i]; }
    else if (d < b) { b = d; next = uRegion[i]; }
    float e = distance(p, uCentre[i]);
    float r = i == 0 ? ${HUB_R.toFixed(1)} : ${PAD_R.toFixed(1)};
    float m = inside(e - r, aa);
    if (m > 0.0) {
      padMask = m; pad = uLift[i];
      if (i > 0) padRing = inside(abs(e - r + 0.55 + uActive[i] * 0.6) - 0.16 - uActive[i] * 0.22, aa);
    }
  }
  col = mix(col, next, 0.5 * (1.0 - smoothstep(0.0, aa * 1.6, b - a)));

  // Faces that lean toward the sun are lighter, faces that lean away deeper.
  vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
  if (n.y < 0.0) n = -n;
  float l = dot(n, uSun) - uSun.y;
  col = l > 0.0 ? mix(col, up, min(1.0, l * 2.6)) : mix(col, uInk, min(0.5, -l * 1.5));

  // The rim, past where the car can go.
  float r0 = length(p);
  col = mix(col, uFar, smoothstep(232.0, 236.0, r0));

  // Lake: flat water with a pale edge and a few slow ripples.
  vec2 lp = p - uLake.xy;
  float ang = atan(lp.y, lp.x);
  float ld = length(lp) - uLake.z - 1.1 * sin(ang * 3.0 + 1.0) - 0.6 * sin(ang * 5.0);
  if (ld < 3.0) {
    col = mix(col, uFoam, inside(ld - 0.9, aa));
    col = mix(col, uWater, inside(ld, aa));
    float w = p.y + sin(p.x * 0.22 + uTime * 0.5) * 0.7;
    float dash = step(0.62, sin(p.x * 0.35 + floor(w / 3.2) * 2.4 + uTime * 0.25));
    col = mix(col, uFoam, inside(abs(fract(w / 3.2) - 0.5) * 3.2 - 0.09, aa) * dash * inside(ld + 2.0, aa) * 0.55);
  }

  // Roads, then the pads they lead to.
  float rd = D.r;
  col = mix(col, uRoad, inside(rd - ${ROAD_HALF.toFixed(1)}, aa) * smoothstep(236.0, 230.0, r0));
  col = mix(col, pad, padMask);
  col = mix(col, uInk, padRing);

  // Shadows: everything fixed, plus the car (its box, slid along the sun).
  float s = smoothstep(0.32, 0.68, texture2D(uShadow, uv).g);
  float lifted = max(0.0, uCar.y - vWorld.y - 0.1);
  vec2 c = p - uCar.xz + uSun.xz / uSun.y * lifted;
  vec2 k = abs(vec2(dot(c, vec2(-uCarDir.y, uCarDir.x)), dot(c, uCarDir))) - vec2(0.72, 1.5);
  float box = length(max(k, 0.0)) - 0.32;
  s = max(s, inside(box, aa + lifted * 0.04) * step(lifted, 9.0));
  col = mix(col, uInk, s * 0.34);

  // The horn: one flat ring, going outward.
  if (uRing.w > 0.0) col = mix(col, uFoam, inside(abs(distance(p, uRing.xy) - uRing.z) - 0.35, aa) * uRing.w);

  gl_FragColor = vec4(mix(col, uFog, vFog), 1.0);
  #include <colorspace_fragment>
}
`;

// hf is the physics heightfield: { matrix, half, step, n } (groundPhysics.js).
export function buildGround(hf, env, { lake, casters, shadowSize }) {
  const { matrix, half, step, n } = hf;
  const pos = new Float32Array(n * n * 3);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) pos.set([-half + i * step, matrix[i][j], half - j * step], (j * n + i) * 3);
  const index = new Uint16Array((n - 1) * (n - 1) * 6);
  let k = 0;
  for (let j = 0; j < n - 1; j++) {
    for (let i = 0; i < n - 1; i++) {
      const a = j * n + i;
      index.set([a, a + 1, a + n, a + 1, a + n + 1, a + n], k);
      k += 6;
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(pos, 3));
  geo.setIndex(new BufferAttribute(index, 1));

  const { tex, warp } = bakeData();
  const shadow = bakeShadows(casters, shadowSize);
  const active = new Float32Array(REGIONS.length);
  const u = {
    ...env,
    uData: { value: tex }, uShadow: { value: shadow },
    uRegion: { value: REGIONS.map((r) => new Color(r.color)) },
    uLift: { value: REGIONS.map((r) => new Color(r.id === 'hub' ? deep(r.color, 0.3) : lift(r.color))) },
    uCentre: { value: REGIONS.map((r) => new Vector2(...r.pos)) },
    uActive: { value: active },
    uRoad: { value: new Color(GROUND) }, uWater: { value: new Color(WATER) },
    uFoam: { value: new Color(TEXT) }, uFar: { value: new Color(FAR) },
    uCarDir: { value: new Vector2(0, -1) },
    uRing: { value: new Vector4() }, uLake: { value: new Vector3(lake.x, lake.z, lake.r) }, uTime: { value: 0 },
  };
  const mat = new ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG });
  const mesh = new Mesh(geo, mat);
  mesh.frustumCulled = false;
  let ringAge = Infinity;
  return {
    mesh,
    map: (size) => paintMap(warp, lake, size),
    carDir: u.uCarDir.value,
    ring(x, z) { ringAge = 0; u.uRing.value.set(x, z, 0, 1); },
    setActive(id, dt) {
      REGIONS.forEach((r, i) => { active[i] += ((r.id === id ? 1 : 0) - active[i]) * Math.min(1, dt * 6); });
    },
    update(dt) {
      u.uTime.value += dt;
      ringAge += dt;
      u.uRing.value.z = 2 + ringAge * 30;
      u.uRing.value.w = Math.max(0, 1 - ringAge / 0.9);
    },
    dispose() { geo.dispose(); mat.dispose(); tex.dispose(); shadow.dispose(); },
  };
}

