// A few small WebGL canvases, shared by every effect on the page. An effect borrows one, draws, and gives it back.
const free = [];
let made = 0;
const LIMIT = 8;
const QUAD = 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';

export const NOISE = `
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 slope(vec2 p){float a=6.2831853*hash(p);return vec2(cos(a),sin(a));}
float wave(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(dot(slope(i),f),dot(slope(i+vec2(1,0)),f-vec2(1,0)),u.x),mix(dot(slope(i+vec2(0,1)),f-vec2(0,1)),dot(slope(i+vec2(1,1)),f-vec2(1,1)),u.x),u.y);}
// Soft clouds, 0 to 1. They make the paper uneven.
float cloud(vec2 p){return clamp(.5+wave(p)*.62+wave(p*2.3+17.)*.3,0.,1.);}
// Silver grain: "amount" of the grains in this place are already dark.
float grains(float amount,vec2 pixel,float strength){float g=hash(floor(pixel));return mix(amount,smoothstep(g-.12,g+.12,amount*1.24-.12),strength);}`;

function make() {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  made++;
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const programs = {}, textures = [];
  let current;

  return {
    canvas, gl,
    /** Picks (and builds once) a program by its name. */
    use(name, fragment) {
      if (!programs[name]) {
        const program = gl.createProgram();
        for (const [type, source] of [[gl.VERTEX_SHADER, QUAD], [gl.FRAGMENT_SHADER, 'precision highp float;varying vec2 v;' + NOISE + fragment]]) {
          const shader = gl.createShader(type);
          gl.shaderSource(shader, source); gl.compileShader(shader);
          if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
          gl.attachShader(program, shader);
        }
        gl.bindAttribLocation(program, 0, 'p'); gl.linkProgram(program);
        const uniforms = {};
        for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) { const { name: n } = gl.getActiveUniform(program, i); uniforms[n] = gl.getUniformLocation(program, n); }
        programs[name] = { program, uniforms };
      }
      current = programs[name]; gl.useProgram(current.program);
    },
    size(width, height, ratio) {
      const W = Math.max(1, Math.round(width * ratio)), H = Math.max(1, Math.round(height * ratio));
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      gl.viewport(0, 0, W, H);
    },
    /** Puts an image or a canvas into a texture slot. */
    image(slot, source) {
      gl.activeTexture(gl.TEXTURE0 + slot);
      if (!textures[slot]) {
        textures[slot] = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, textures[slot]);
        for (const [k, value] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, value);
      } else gl.bindTexture(gl.TEXTURE_2D, textures[slot]);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    },
    /** Sets the numbers and draws once. */
    draw(values) {
      for (const [k, value] of Object.entries(values)) {
        const at = current.uniforms[k]; if (at === undefined) continue;
        if (Array.isArray(value)) gl[`uniform${value.length}fv`](at, value);
        else if (k === 'image' || k === 'order') gl.uniform1i(at, value);
        else gl.uniform1f(at, value);
      }
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    release() {
      canvas.remove(); canvas.removeAttribute('style');
      for (const t of textures) { if (t) gl.deleteTexture(t); } textures.length = 0; // big photos do not stay in memory
      free.push(this);
    },
  };
}

/** Returns a canvas to draw on, or null when there is none (no WebGL, or too many at work): then the effect is skipped. */
export const borrow = () => free.pop() || (made < LIMIT ? make() : null);
export const pixelRatio = () => Math.min(window.devicePixelRatio || 1, 2);
