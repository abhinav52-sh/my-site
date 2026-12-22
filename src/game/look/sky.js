import { BackSide, Color, Mesh, ShaderMaterial, SphereGeometry } from 'three';
import { FAR, GROUND, HUB, TEXT, mix } from '../palette.js';

// A dome that follows the camera: the site's ground colour overhead, lighter
// toward the horizon, with the pale disc from the page's cover in it.
export function buildSky(scene) {
  const geo = new SphereGeometry(700, 24, 12);
  const mat = new ShaderMaterial({
    uniforms: {
      uTop: { value: new Color(mix(GROUND, HUB, 0.12)) },
      uLow: { value: new Color(mix(HUB, TEXT, 0.12)) },
      uDisc: { value: new Color(TEXT) },
    },
    side: BackSide,
    depthWrite: false,
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform vec3 uTop, uLow, uDisc;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        vec3 c = mix(uLow, uTop, smoothstep(0.0, 0.7, d.y));
        float s = dot(d, normalize(vec3(-0.62, 0.27, -0.8)));
        c = mix(c, uDisc, smoothstep(0.9935, 0.9942, s));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  scene.add(mesh);
  return {
    update(camera) { mesh.position.copy(camera.position); },
    dispose() { scene.remove(mesh); geo.dispose(); mat.dispose(); },
  };
}
