import {
  BufferAttribute, BufferGeometry, Color, DoubleSide, FrontSide, Matrix4, ShaderMaterial, Vector2, Vector3,
} from 'three';
import { FAR, INK, WHITE } from '../palette.js';

// Flat solid colour with simple shading: every object in the game, in the
// open world and in the pocket worlds, is drawn by this one material. A face
// turned to the sun shows its own colour, a face turned away a cooler, darker
// one. No lights and no textures; all of it is worked out per vertex, so a
// pixel costs almost nothing. A scene whose env has a sun map (the pocket
// worlds, worlds/common.js) also gets soft moving shadows.

export const SUN = new Vector3(-0.62, 0.66, 0.42).normalize();

// Uniforms shared by everything in one scene. A pocket world makes its own
// set, so scenes never depend on each other when they are released.
export function createEnv({ fog = FAR, fogNear = 150, fogFar = 640, sun = SUN, sunMap = null } = {}) {
  return {
    ...(sunMap && { uSunDepth: { value: sunMap.depthTexture }, uSunMatrix: { value: new Matrix4() } }),
    uSun: { value: sun },
    uInk: { value: new Color(INK) },
    uFog: { value: new Color(fog) },
    uFogRange: { value: new Vector2(fogNear, fogFar) },
    uCar: { value: new Vector3(0, -9999, 0) },
  };
}

const VERT = /* glsl */`
attribute vec4 aColor;          // rgb, and how much of the instance colour to take
uniform vec3 uSun, uInk, uFog, uCar, uColor;
uniform vec2 uFogRange;
varying vec3 vColor;
#ifdef SHADOWS
  uniform mat4 uSunMatrix;
  varying vec3 vShade;
  varying vec4 vSunMap;
#endif
void main() {
  mat4 M = modelMatrix;
  #ifdef USE_INSTANCING
    M = M * instanceMatrix;
  #endif
  vec4 wp = M * vec4(position, 1.0);
  #ifdef BEND
    // Plants and signs have no body: they lean out of the car's way instead.
    vec3 root = M[3].xyz;
    vec2 away = root.xz - uCar.xz;
    float d = length(away);
    float push = smoothstep(3.4, 0.9, d) * step(abs(root.y - uCar.y), 5.0);
    float up = wp.y - root.y;
    wp.xz += away / max(d, 0.05) * push * up * 1.1;
    wp.y -= push * up * 0.55;
  #endif
  mat3 R = mat3(M);
  vec3 n = normal / vec3(dot(R[0], R[0]), dot(R[1], R[1]), dot(R[2], R[2]));
  n = normalize(R * n);
  vec3 c = aColor.rgb * uColor;
  #ifdef USE_INSTANCING_COLOR
    c = mix(c, c * instanceColor, aColor.a);
  #endif
  // The side in shade keeps its colour, cooled a little; tops catch the sky.
  float sky = n.y * 0.5 + 0.5;
  vec3 shade = mix(c, uInk, 0.07) * (0.66 + 0.14 * sky);
  vec3 sunny = shade + c * 0.42 * max(dot(n, uSun), 0.0);
  float haze = smoothstep(uFogRange.x, uFogRange.y, distance(wp.xyz, cameraPosition)) * 0.9;
  #ifdef SHADOWS
    vShade = mix(shade, uFog, haze);
    vSunMap = uSunMatrix * vec4(wp.xyz + n * 0.05, 1.0);
  #endif
  vColor = mix(min(sunny, c * 1.06), uFog, haze);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;
const FRAG = /* glsl */`
varying vec3 vColor;
uniform float uOpacity;
#ifdef SHADOWS
  uniform highp sampler2DShadow uSunDepth;
  varying vec3 vShade;
  varying vec4 vSunMap;
#endif
void main() {
  vec3 c = vColor;
  #ifdef SHADOWS
    vec3 q = vSunMap.xyz * 0.5 + 0.5;
    float lit = 0.0;
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) lit += texture(uSunDepth, vec3(q.xy + vec2(x, y) / 1024.0 * 1.3, q.z - 0.0015));
    c = mix(vShade, vColor, lit / 9.0);
  #endif
  gl_FragColor = vec4(c, uOpacity);
  #include <colorspace_fragment>
}
`;

export function solidMaterial(env, { color = WHITE, bend = false, opacity = 1, twoSided = false } = {}) {
  return new ShaderMaterial({
    uniforms: { ...env, uColor: { value: new Color(color) }, uOpacity: { value: opacity } },
    defines: { ...(bend && { BEND: '' }), ...(env.uSunDepth && { SHADOWS: '' }) },
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: opacity < 1,
    depthWrite: opacity >= 1,
    side: twoSided ? DoubleSide : FrontSide,
  });
}

const _c = new Color();
// Joins [geometry, colour, takesInstanceColour] parts into one geometry. Three's
// own shapes come out with flat faces; the ones from forms.js keep their
// normals. The parts are released.
export function solid(...parts) {
  const flat = parts.map(([geo]) => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (g !== geo) geo.dispose();
    return g;
  });
  const total = flat.reduce((n, g) => n + g.attributes.position.count, 0);
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 4);
  let o = 0;
  flat.forEach((g, i) => {
    const src = g.attributes.position;
    pos.set(src.array.subarray(0, src.count * 3), o * 3);
    if (!g.userData.smooth) g.computeVertexNormals(); // no index: one normal per face
    nor.set(g.attributes.normal.array.subarray(0, src.count * 3), o * 3);
    _c.set(parts[i][1] ?? WHITE);
    const tint = parts[i][2] ? 1 : 0;
    for (let k = 0; k < src.count; k++) col.set([_c.r, _c.g, _c.b, tint], (o + k) * 4);
    o += src.count;
    g.dispose();
  });
  const out = new BufferGeometry();
  out.setAttribute('position', new BufferAttribute(pos, 3));
  out.setAttribute('normal', new BufferAttribute(nor, 3));
  out.setAttribute('aColor', new BufferAttribute(col, 4));
  out.computeBoundingSphere();
  return out;
}
