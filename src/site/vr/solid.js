// Solid things: a very small mesh builder and the one shader that lights them.
import { TAU, turn, add, sub, cross, unit, NONE } from './math.js';

// ── building ── every corner is nine numbers: where, which way it faces, colour
export const build = () => {
  const out = [];
  const put = (p, n, c, o) => { const q = o.turn || NONE, s = o.s || 1, w = add(turn(q, [p[0] * s, p[1] * s, p[2] * s]), o.at || [0, 0, 0]), m = turn(q, n); out.push(...w, ...m, ...c); };
  const flat = (a, b, c, col, o) => { const n = unit(cross(sub(b, a), sub(c, a))); put(a, n, col, o); put(b, n, col, o); put(c, n, col, o); };
  const it = {
    out,
    face(points, col, o = {}) { for (let i = 1; i < points.length - 1; i++) flat(points[0], points[i], points[i + 1], col, o); return it; },
    // a plate with round corners and a small chamfer, facing +z
    slab(w, h, d, r, col, o = {}, edge = Math.min(0.006, d * 0.3)) {
      const ring = (inset) => { const p = []; for (let k = 0; k < 4; k++) for (let i = 0; i <= 5; i++) { const a = (k + i / 5) * TAU / 4, x = k === 0 || k === 3 ? 1 : -1, y = k < 2 ? 1 : -1; p.push([x * (w / 2 - r) + Math.cos(a) * (r - inset), y * (h / 2 - r) + Math.sin(a) * (r - inset)]); } return p; };
      const wide = ring(0), slim = ring(Math.min(edge, r * 0.9)), z = d / 2, n = wide.length;
      it.face(slim.map(([x, y]) => [x, y, z]), col, o); it.face(slim.map(([x, y]) => [x, y, -z]).reverse(), col, o);
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, A = wide[i], B = wide[j], a = slim[i], b = slim[j];
        it.face([[...A, -z + edge], [...B, -z + edge], [...B, z - edge], [...A, z - edge]], col, o);
        it.face([[...A, z - edge], [...B, z - edge], [...b, z], [...a, z]], col, o); it.face([[...B, -z + edge], [...A, -z + edge], [...a, -z], [...b, -z]], col, o);
      }
      return it;
    },
    // a profile [[radius, height], …] turned around the upright axis
    lathe(profile, col, o = {}, seg = 24, from = 0, to = TAU) {
      for (let j = 0; j < profile.length - 1; j++) {
        const [r0, y0] = profile[j], [r1, y1] = profile[j + 1], l = Math.hypot(r1 - r0, y1 - y0) || 1, ny = -(r1 - r0) / l, nr = (y1 - y0) / l;
        const c = Array.isArray(col[0]) ? col[j % col.length] : col;
        for (let i = 0; i < seg; i++) {
          const a = from + (to - from) * i / seg, b = from + (to - from) * (i + 1) / seg, v = (t, r, y) => put([Math.cos(t) * r, y, Math.sin(t) * r], [Math.cos(t) * nr, ny, Math.sin(t) * nr], c, o);
          if (r0 > 0) { v(a, r0, y0); v(b, r0, y0); v(a, r1, y1); }
          if (r1 > 0) { v(b, r0, y0); v(b, r1, y1); v(a, r1, y1); }
        }
      }
      return it;
    },
    ball(r, col, o = {}, seg = 16, from = -1, to = 1) { const p = []; for (let i = 0; i <= seg / 2; i++) { const a = (from + (to - from) * i / (seg / 2)) * TAU / 4; p.push([Math.max(0, Math.cos(a) * r), Math.sin(a) * r]); } p[p.length - 1][0] *= to === 1 ? 0 : 1; if (from === -1) p[0][0] = 0; return it.lathe(p, col, o, seg); },
    rod(r, h, col, o = {}, seg = 16) { const e = Math.min(r, h) * 0.12; return it.lathe([[0, -h / 2], [r - e, -h / 2], [r, -h / 2 + e], [r, h / 2 - e], [r - e, h / 2], [0, h / 2]], col, o, seg); },
    ring(R, r, col, o = {}, seg = 36, from = 0, to = TAU) { const p = []; for (let i = 0; i <= 8; i++) { const a = -i / 8 * TAU; p.push([R + Math.cos(a) * r, -Math.sin(a) * r]); } return it.lathe(p, col, o, seg, from, to); },
    // part of a round table, from angle a to angle b
    crescent(r0, r1, a, b, y, h, col, side = col) {
      const n = Math.max(3, Math.round(Math.abs(b - a) / 0.07)), at = (t, r, up) => [Math.sin(t) * r, up, -Math.cos(t) * r];
      for (let i = 0; i < n; i++) {
        const s = a + (b - a) * i / n, t = a + (b - a) * (i + 1) / n;
        it.face([at(s, r0, y), at(t, r0, y), at(t, r1, y), at(s, r1, y)], col); it.face([at(s, r1, y - h), at(t, r1, y - h), at(t, r0, y - h), at(s, r0, y - h)], side);
        it.face([at(s, r1, y), at(t, r1, y), at(t, r1, y - h), at(s, r1, y - h)], side); it.face([at(s, r0, y - h), at(t, r0, y - h), at(t, r0, y), at(s, r0, y)], side);
      }
      it.face([at(a, r0, y), at(a, r1, y), at(a, r1, y - h), at(a, r0, y - h)], side); it.face([at(b, r1, y), at(b, r0, y), at(b, r0, y - h), at(b, r1, y - h)], side);
      return it;
    },
  };
  return it;
};

// ── drawing ──
const V = `#version 300 es
in vec3 a,n,k;uniform mat4 v,p,m;uniform bool many;uniform vec4 j[25];out vec3 w,f,c;
void main(){w=many?j[gl_InstanceID].xyz+a*j[gl_InstanceID].w:(m*vec4(a,1.)).xyz;f=many?n:mat3(m)*n;c=k;gl_Position=p*v*vec4(w,1.);}`;
// `lamp` is 0 under the open sky and 1 in the mine, where the light is on your head.
const F = `#version 300 es
precision highp float;in vec3 w,f,c;uniform vec3 eye,look,far,tint;uniform float lamp,glow,mixed,dim;out vec4 o;
void main(){vec3 n=normalize(f),d=w-eye;float l=length(d);vec3 q=d/l;if(dot(n,q)>0.)n=-n;
vec3 b=mix(c,tint,mixed),sky=mix(vec3(.36,.45,.5),vec3(.66,.7,.7),.5+.5*n.y)+vec3(.5,.47,.4)*max(dot(n,normalize(vec3(-.4,.8,.5))),0.);
float cone=smoothstep(.74,.95,dot(q,look));vec3 cave=vec3(.1,.11,.13)+vec3(1.,.92,.76)*cone*(.3+.9*max(dot(n,-q),0.))*5./(1.6+l*l);
vec3 r=b*mix(sky,cave,lamp)+b*glow*.7+tint*glow*.08;r=mix(r,mix(far,vec3(.012,.018,.022),lamp),smoothstep(mix(7.,3.,lamp),mix(24.,14.,lamp),l));o=vec4(r*dim,1.);}`;
const SKY_V = `#version 300 es
in vec3 a;uniform mat4 v,p;uniform vec3 eye;out vec3 d;void main(){d=a;gl_Position=p*v*vec4(a*40.+eye,1.);}`;
const SKY_F = `#version 300 es
precision highp float;in vec3 d;uniform vec3 far,tint;uniform float t,lamp,dim;out vec4 o;
void main(){vec3 n=normalize(d);float a=atan(n.x,-n.z),y=n.y;
float w=.3+.07*sin(a*3.+t*.05)+.05*sin(a*7.-t*.08),b=exp(-pow((y-w)/.1,2.))*(.55+.45*sin(a*5.+t*.06+sin(a*13.)*.6));
b+=.6*exp(-pow((y-w-.2)/.13,2.))*(.5+.5*sin(a*4.-t*.05));
vec3 c=mix(far,vec3(.022,.07,.09),smoothstep(-.02,.75,y))+tint*max(b,0.)*.13;
c=mix(c,vec3(.012,.018,.022),lamp);c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/200.;o=vec4(c*dim,1.);}`;

export const program = (gl, v, f, attributes, uniforms) => {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s);
  }
  attributes.forEach((a, i) => gl.bindAttribLocation(p, i, a)); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'shader');
  const at = {}; for (const u of uniforms) at[u] = gl.getUniformLocation(p, u);
  return { p, at };
};

export const solids = (gl) => {
  const sky = program(gl, SKY_V, SKY_F, ['a'], ['v', 'p', 'eye', 'far', 'tint', 't', 'lamp', 'dim']);
  const lit = program(gl, V, F, ['a', 'n', 'k'], ['v', 'p', 'm', 'many', 'j', 'eye', 'look', 'far', 'tint', 'lamp', 'glow', 'mixed', 'dim']);
  const mesh = (shape) => {
    const vao = gl.createVertexArray(), data = new Float32Array(shape.out); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12); }
    return { vao, n: data.length / 9 };
  };
  const dome = mesh(build().ball(1, [1, 1, 1], {}, 24));
  const same = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  return {
    mesh,
    sky(e) {
      gl.useProgram(sky.p); const u = sky.at; gl.uniformMatrix4fv(u.v, false, e.v); gl.uniformMatrix4fv(u.p, false, e.p); gl.uniform3fv(u.eye, e.eye); gl.uniform3fv(u.far, e.far); gl.uniform3fv(u.tint, e.tint);
      gl.uniform1f(u.t, e.time); gl.uniform1f(u.lamp, e.lamp); gl.uniform1f(u.dim, e.dim); gl.bindVertexArray(dome.vao); gl.drawArrays(gl.TRIANGLES, 0, dome.n);
    },
    begin(e) {
      gl.useProgram(lit.p); const u = lit.at; gl.uniformMatrix4fv(u.v, false, e.v); gl.uniformMatrix4fv(u.p, false, e.p); gl.uniform3fv(u.eye, e.eye); gl.uniform3fv(u.look, e.look); gl.uniform3fv(u.far, e.far); gl.uniform1f(u.lamp, e.lamp); gl.uniform1f(u.dim, e.dim); gl.uniform1i(u.many, 0);
    },
    draw(m, at = same, glow = 0, tint = [1, 1, 1], mixed = 0) {
      const u = lit.at; gl.uniformMatrix4fv(u.m, false, at); gl.uniform1f(u.glow, glow); gl.uniform3fv(u.tint, tint); gl.uniform1f(u.mixed, mixed); gl.bindVertexArray(m.vao); gl.drawArrays(gl.TRIANGLES, 0, m.n);
    },
    joints(m, list, count) {
      const u = lit.at; gl.uniform1i(u.many, 1); gl.uniform4fv(u.j, list); gl.uniform1f(u.glow, 0); gl.uniform1f(u.mixed, 0); gl.bindVertexArray(m.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, m.n, count); gl.uniform1i(u.many, 0);
    },
  };
};
