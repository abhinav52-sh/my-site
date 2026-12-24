// Screens: a canvas on a flat piece of the room, pressed with a pointer or a finger.
import { back, clamp, dot, matrix, sub, turn } from './math.js';
import { program } from './solid.js';

const V = `#version 300 es
in vec2 a;uniform mat4 v,p,m;uniform vec2 size;out vec2 u;void main(){u=a+.5;gl_Position=p*v*m*vec4(a*size,0.,1.);}`;
const F = `#version 300 es
precision mediump float;in vec2 u;uniform sampler2D t;uniform float dim;out vec4 o;void main(){vec4 c=texture(t,vec2(u.x,1.-u.y));if(c.a<.02)discard;o=vec4(c.rgb*dim,c.a);}`;
export const FONT = "'Site Sans', sans-serif";
export const css = (c, a = 1) => `rgba(${c.map((x) => Math.round(x * 255)).join()},${a})`;

export const panels = (gl) => {
  const flat = program(gl, V, F, ['a'], ['v', 'p', 'm', 'size', 't', 'dim']);
  const quad = gl.createVertexArray(); gl.bindVertexArray(quad); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const fine = gl.getExtension('EXT_texture_filter_anisotropic');
  const m = new Float32Array(16);

  // w, h in metres; W, H in pixels. `key` says when to paint again.
  const make = ({ w, h, W, H, paint, key = () => '', press, live = null }) => {
    const c = document.createElement('canvas'), tex = live || gl.createTexture(); c.width = W; c.height = H;
    const g = c.getContext('2d'); let drawn = null;
    const it = {
      w, h, W, H, p: [0, 0, 0], q: [0, 0, 0, 1], show: 1, hover: '', hits: [], press, tex, live: !!live,
      // A button is known by where it was painted.
      pill(name, label, x, y, bw, bh, { fill = [0.2, 0.36, 0.4], ink = [0.918, 0.949, 0.937], hot = [1, 0.804, 0.259], size = 44, r = bh / 2 } = {}) {
        const on = it.hover === name; it.hits.push([name, x, y, bw, bh]);
        g.fillStyle = css(on ? hot : fill); g.beginPath(); g.roundRect(x, y, bw, bh, r); g.fill();
        g.fillStyle = css(on ? [0.055, 0.157, 0.188] : ink); g.font = `700 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, x + bw / 2, y + bh / 2 + size * 0.04, bw - 24); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
      },
      wrap(text, x, y, wide, step, limit = 9) {
        let row = ''; for (const word of `${text}`.split(/\s+/)) { const next = row ? `${row} ${word}` : word; if (row && g.measureText(next).width > wide) { g.fillText(row, x, y); y += step; row = word; if (!--limit) return y; } else row = next; }
        g.fillText(row, x, y); return y + step;
      },
      update() {
        if (live || it.show < 0.01) return; const now = `${it.hover}|${key()}`; if (now === drawn) return; drawn = now;
        it.hits = []; g.clearRect(0, 0, W, H); g.textAlign = 'left'; g.textBaseline = 'alphabetic'; paint(g, it);
        gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (fine) gl.texParameterf(gl.TEXTURE_2D, fine.TEXTURE_MAX_ANISOTROPY_EXT, 4);
        for (const s of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, s, gl.CLAMP_TO_EDGE);
      },
      find(x, y) { const px = (x / w + 0.5) * W, py = (0.5 - y / h) * H, slack = 14; return { px, py, name: it.hits.find(([, a, b, c2, d]) => px > a - slack && px < a + c2 + slack && py > b - slack && py < b + d + slack)?.[0] || '' }; },
      aim(from, dir) { // where a pointer meets it
        if (it.show < 0.9) return null; const q = back(it.q), f = turn(q, sub(from, it.p)), d = turn(q, dir); if (d[2] > -0.02 || f[2] < 0) return null;
        const t = -f[2] / d[2], x = f[0] + d[0] * t, y = f[1] + d[1] * t; if (t > 5 || Math.abs(x) > w / 2 || Math.abs(y) > h / 2) return null;
        return { panel: it, t, ...it.find(x, y) };
      },
      touch(at) { const f = turn(back(it.q), sub(at, it.p)); return { gap: Math.abs(f[2]), ...(it.show > 0.9 && Math.abs(f[0]) < w / 2 && Math.abs(f[1]) < h / 2 ? it.find(f[0], f[1]) : { name: '' }) }; },
    };
    return it;
  };
  return {
    make,
    begin(e) { gl.useProgram(flat.p); gl.bindVertexArray(quad); gl.uniformMatrix4fv(flat.at.v, false, e.v); gl.uniformMatrix4fv(flat.at.p, false, e.p); },
    draw(it, dim = 1) { if (it.show < 0.01) return; gl.bindTexture(gl.TEXTURE_2D, it.tex); gl.uniform1f(flat.at.dim, dim); gl.uniform2f(flat.at.size, it.w, it.h * clamp(it.show) * (it.live ? -1 : 1)); gl.uniformMatrix4fv(flat.at.m, false, matrix(it.p, it.q, 1, m)); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); },
    sheet(tex, p, q, w, h, dim = 1) { gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1f(flat.at.dim, dim); gl.uniform2f(flat.at.size, w, h); gl.uniformMatrix4fv(flat.at.m, false, matrix(p, q, 1, m)); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); },
    ahead: (it, from) => dot(sub(from, it.p), turn(it.q, [0, 0, 1])) > 0,
  };
};
