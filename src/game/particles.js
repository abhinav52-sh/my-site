import { BufferAttribute, BufferGeometry, Color, Points, ShaderMaterial } from 'three';

// Small flat dots: puffs behind the wheels and a burst when a coin is picked
// up. One fixed pool, one draw call, nothing allocated while driving.
const POOL = 200;

export function createParticles(scene) {
  const pos = new Float32Array(POOL * 3), life = new Float32Array(POOL), size = new Float32Array(POOL), col = new Float32Array(POOL * 3);
  const vel = new Float32Array(POOL * 3), span = new Float32Array(POOL), pull = new Float32Array(POOL);
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(pos, 3));
  geo.setAttribute('aLife', new BufferAttribute(life, 1));
  geo.setAttribute('aSize', new BufferAttribute(size, 1));
  geo.setAttribute('aColor', new BufferAttribute(col, 3));
  const mat = new ShaderMaterial({
    uniforms: { uScale: { value: 600 } },
    vertexShader: /* glsl */`
      attribute float aLife, aSize;
      attribute vec3 aColor;
      uniform float uScale;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vColor = aColor;
        vAlpha = min(1.0, aLife * 2.5) * 0.85;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = aLife > 0.0 ? aSize * (1.35 - 0.6 * aLife) * uScale / -mv.z : 0.0;
      }
    `,
    fragmentShader: /* glsl */`
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        if (length(gl_PointCoord - 0.5) > 0.5) discard;
        gl_FragColor = vec4(vColor, vAlpha);
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
  });
  const points = new Points(geo, mat);
  points.frustumCulled = false;
  scene.add(points);

  const c = new Color();
  let next = 0, live = 0;
  const spawn = (x, y, z, { color, vx = 0, vy = 1, vz = 0, spread = 0.6, gravity = 1.4, seconds = 0.8, from = 0.3, to = 0.6 }) => {
    const i = next;
    next = (next + 1) % POOL;
    pos.set([x, y, z], i * 3);
    vel.set([vx + (Math.random() - 0.5) * spread, vy + Math.random() * spread * 0.6, vz + (Math.random() - 0.5) * spread], i * 3);
    life[i] = 1; span[i] = seconds; pull[i] = gravity;
    size[i] = from + Math.random() * (to - from);
    c.set(color);
    col.set([c.r, c.g, c.b], i * 3);
    live = Math.max(live, seconds + 0.1);
  };
  return {
    // (dx, dz) is the way the car faces; the puff drifts the other way
    puff: (x, y, z, dx, dz, color) => spawn(x, y, z, { color, vx: -dx * 1.4, vy: 0.7, vz: -dz * 1.4, seconds: 0.7 }),
    burst(x, y, z, color) { for (let i = 0; i < 12; i++) spawn(x, y, z, { color, vy: 3, spread: 6, gravity: 9, seconds: 0.8, from: 0.14, to: 0.3 }); },
    setHeight(px, fov) { mat.uniforms.uScale.value = px / (2 * Math.tan((fov * Math.PI) / 360)); },
    update(dt) {
      if (live <= 0) return;
      live -= dt;
      for (let i = 0; i < POOL; i++) {
        if (life[i] <= 0) continue;
        life[i] = live <= 0 ? 0 : Math.max(0, life[i] - dt / span[i]);
        for (let k = 0; k < 3; k++) pos[i * 3 + k] += vel[i * 3 + k] * dt;
        vel[i * 3 + 1] -= pull[i] * dt;
      }
      for (const a of Object.values(geo.attributes)) a.needsUpdate = true;
    },
    dispose() { scene.remove(points); geo.dispose(); mat.dispose(); },
  };
}
