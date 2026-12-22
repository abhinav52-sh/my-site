import { BufferAttribute, BufferGeometry, Color, Mesh, ShaderMaterial, Vector3 } from 'three';
import { INK } from './palette.js';

// Ring-buffer tire mark decals: a single BufferGeometry with 64 fixed quad
// slots (position + per-vertex alpha attribute), reused indefinitely — drop()
// overwrites the next slot and resets its alpha to 1, update() decays every
// live slot's alpha over FADE_S seconds. One draw call, no per-mark objects.

const MAX_MARKS = 64;
const MARK_W = 0.3;
const MARK_L = 0.5;
const FADE_S = 4;

const VERT = /* glsl */`
  attribute float aAlpha;
  varying float vAlpha;
  void main() {
    vAlpha = aAlpha;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const FRAG = /* glsl */`
  precision mediump float;
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vAlpha;
  void main() { gl_FragColor = vec4(uColor, vAlpha * uOpacity);
#include <colorspace_fragment>
}
`;

export function createTireMarks(scene) {
  const positions = new Float32Array(MAX_MARKS * 4 * 3);
  const alphas = new Float32Array(MAX_MARKS * 4);
  const life = new Float32Array(MAX_MARKS); // seconds remaining; 0 = unused/fully faded

  const index = [];
  for (let i = 0; i < MAX_MARKS; i++) {
    const b = i * 4;
    index.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }

  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(positions, 3));
  geo.setAttribute('aAlpha', new BufferAttribute(alphas, 1));
  geo.setIndex(index);
  geo.setDrawRange(0, 0);
  let placed = 0;

  const mat = new ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: { uColor: { value: new Color(INK) }, uOpacity: { value: 0.4 } },
    transparent: true,
    depthWrite: false,
    // Nudges the decal in front of the coincident ground surface in the
    // depth buffer without needing a real Y offset (which would fight the
    // heightfield's local slope).
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const mesh = new Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  scene.add(mesh);

  let cursor = 0;
  const fwd = new Vector3();
  const right = new Vector3();

  return {
    // Drops a quad centered at (x,y,z), long axis along (dirX,dirZ), with a
    // little random yaw jitter so a drift trail doesn't look ruler-straight.
    drop(x, y, z, dirX, dirZ) {
      const i = cursor;
      cursor = (cursor + 1) % MAX_MARKS;
      if (placed < MAX_MARKS) { placed++; geo.setDrawRange(0, placed * 6); }

      const yaw = Math.atan2(dirX, dirZ) + (Math.random() - 0.5) * 0.35;
      fwd.set(Math.sin(yaw), 0, Math.cos(yaw));
      right.set(fwd.z, 0, -fwd.x);

      const hw = MARK_W / 2, hl = MARK_L / 2;
      const corners = [[-hw, -hl], [hw, -hl], [hw, hl], [-hw, hl]];
      const b = i * 4;
      for (let c = 0; c < 4; c++) {
        const [rx, rz] = corners[c];
        positions[(b + c) * 3] = x + right.x * rx + fwd.x * rz;
        positions[(b + c) * 3 + 1] = y;
        positions[(b + c) * 3 + 2] = z + right.z * rx + fwd.z * rz;
        alphas[b + c] = 1;
      }
      life[i] = FADE_S;
      geo.attributes.position.needsUpdate = true;
      geo.attributes.aAlpha.needsUpdate = true;
    },
    update(dt) {
      if (placed === 0) return;
      let dirty = false;
      for (let i = 0; i < placed; i++) {
        if (life[i] <= 0) continue;
        life[i] = Math.max(0, life[i] - dt);
        const a = life[i] / FADE_S;
        const b = i * 4;
        alphas[b] = alphas[b + 1] = alphas[b + 2] = alphas[b + 3] = a;
        dirty = true;
      }
      if (dirty) geo.attributes.aAlpha.needsUpdate = true;
    },
    dispose() {
      scene.remove(mesh);
      geo.dispose();
      mat.dispose();
    },
  };
}
