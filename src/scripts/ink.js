// Ink: type that develops on the page like a print in a darkroom tray. A grey tone comes first, black follows.
// Whatever moves `progress` from 0 to 1 plays it, here always Anime.js. At 1 the real, sharp letters take over.
import { borrow, pixelRatio } from './gl.js';

const INK = `
uniform sampler2D image, order; uniform vec2 size; uniform vec3 color, tone;
uniform float progress, stagger, soften, rough, clouds, grain, lead, seed, ratio;
void main(){
  float a=texture2D(image,v).a; vec4 m=texture2D(order,v);
  if(a<.004){gl_FragColor=vec4(0.);return;}
  float d=mix(m.g,cloud(v*size/clouds+seed*3.7),rough);
  float t=progress*(1.+stagger+soften+lead)-m.r*stagger;
  float first=smoothstep(d,d+soften,t), black=smoothstep(d,d+soften,t-lead);
  vec2 pixel=v*size*ratio/max(1.,ratio*.75);
  first=grains(first,pixel,grain); black=grains(black,pixel+91.,grain);
  if(progress>=1.){first=1.;black=1.;}
  float al=a*max(first*.62,black);
  gl_FragColor=vec4(mix(tone,color,black)*al,al);
}`;

const live = new Set();
const values = { stagger: 1.6, soften: 1, rough: 0.7, clouds: 150, grain: 0.9, lead: 0.25, seed: 3 };
/** The look of the ink. The timelines expose these numbers as sliders in the editor. */
export const inkStyle = Object.create(null);
for (const key of Object.keys(values)) Object.defineProperty(inkStyle, key, { enumerable: true, get: () => values[key], set: (v) => { values[key] = v; live.forEach((ink) => ink.redraw()); } });

const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
const rgb = (css) => { probe.fillStyle = css; probe.fillRect(0, 0, 1, 1); return [...probe.getImageData(0, 0, 1, 1).data].slice(0, 3).map((n) => n / 255); };
const sheet = (w, h, ratio) => { const c = document.createElement('canvas'); c.width = Math.ceil(w * ratio); c.height = Math.ceil(h * ratio); const x = c.getContext('2d'); x.scale(ratio, ratio); return x; };

/** The common part: `paint` draws the letters and the order in which they start (red: when, green: from where). */
function createInk({ host, paint, hide }) {
  let progress = 0, tool = null, look = null, box = null;
  const ink = {
    get progress() { return progress; },
    set progress(value) { progress = value; draw(); },
    redraw() { if (tool) draw(); },
    /** Reads the layout again, after a resize or a font change. */
    layout() { close(); draw(); },
    destroy() { progress = 1; draw(); },
  };
  const close = () => { if (tool) { tool.release(); tool = null; live.delete(ink); } };
  function draw() {
    // Before and after, there is nothing to draw: the letters are hidden, or they are simply there.
    if (progress <= 0 || progress >= 1) { hide(progress <= 0); close(); return; }
    if (!tool) {
      tool = borrow();
      if (!tool) { hide(false); return; }
      live.add(ink);
      const ratio = pixelRatio(), painted = paint(ratio);
      box = painted.box; look = painted.look;
      Object.assign(tool.canvas.style, { position: 'absolute', left: `${box.x}px`, top: `${box.y}px`, width: `${box.width}px`, height: `${box.height}px`, maxWidth: 'none', pointerEvents: 'none' });
      tool.size(box.width, box.height, ratio);
      tool.use('ink', INK); tool.image(0, painted.letters.canvas); tool.image(1, painted.order.canvas);
      host.append(tool.canvas);
      // Played backwards, the real letters stay for one more frame, until the canvas has surely appeared.
      if (progress > 0.5) requestAnimationFrame(() => tool && hide(true)); else hide(true);
    }
    tool.draw({ image: 0, order: 1, size: [box.width, box.height], ratio: pixelRatio(), ...look, ...values, progress });
  }
  return ink;
}

/** Ink for live text, letter by letter in reading order. Each letter is drawn exactly where the browser put it. */
export function createTextInk(el) {
  if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
  const hide = (yes) => { el.style.webkitTextFillColor = yes ? 'transparent' : ''; };
  const paint = (ratio) => {
    const style = getComputedStyle(el), rect = el.getBoundingClientRect(), size = parseFloat(style.fontSize), pad = size * 0.3;
    const box = { x: -pad, y: -pad, width: Math.ceil(rect.width + pad * 2), height: Math.ceil(rect.height + pad * 2) };
    const letters = sheet(box.width, box.height, ratio), order = sheet(box.width, box.height, ratio);
    letters.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`; letters.fillStyle = '#000'; letters.textBaseline = 'alphabetic';
    if ('fontKerning' in letters) letters.fontKerning = 'none';
    const metrics = letters.measureText('H'), up = metrics.fontBoundingBoxAscent, down = metrics.fontBoundingBoxDescent;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), range = document.createRange(), glyphs = [];
    for (let node; (node = walker.nextNode());) for (let i = 0; i < node.length; i++) {
      if (!node.data[i].trim()) continue;
      range.setStart(node, i); range.setEnd(node, i + 1);
      const r = range.getBoundingClientRect();
      glyphs.push({ char: node.data[i], x: r.left - rect.left + pad, y: r.top - rect.top + pad, w: r.width, h: r.height });
    }
    const lines = [...new Set(glyphs.map((g) => Math.round(g.y)))].sort((a, b) => a - b);
    glyphs.forEach((g) => {
      const base = g.y + (g.h * up) / (up + down), m = letters.measureText(g.char);
      letters.fillText(g.char, g.x, base);
      // Every line starts a little after the one above and runs from left to right.
      const line = lines.indexOf(Math.round(g.y)), when = Math.round(255 * Math.min(1, (line / Math.max(1, lines.length)) * 0.62 + (g.x / box.width) * (1 - (lines.length > 1 ? 0.62 : 0) * (lines.length - 1) / lines.length)));
      const top = base - m.actualBoundingBoxAscent - 1, tall = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent + 2;
      const shade = order.createLinearGradient(0, g.y, 0, g.y + g.h);
      shade.addColorStop(0, `rgb(${when},0,0)`); shade.addColorStop(1, `rgb(${when},255,0)`);
      order.fillStyle = shade; order.fillRect(g.x - 1, top, g.w + 2, tall);
    });
    const color = rgb(style.color);
    return { box, letters, order, look: { color, tone: rgb(`color-mix(in srgb, ${style.color} 45%, ${getComputedStyle(el).getPropertyValue('--surface-1') || '#fff'})`) } };
  };
  return createInk({ host: el, paint, hide });
}

/** Ink for the big name. It spreads from the dot over the "i" to both ends of the word. */
export function createNameInk(holder) {
  const mark = holder.querySelector('[data-wordmark]'), paths = [...mark.querySelectorAll('[data-letter]')], dot = mark.querySelector('[data-dot]').dataset;
  const [, , W, H] = mark.getAttribute('viewBox').split(' ').map(Number);
  const hide = (yes) => paths.forEach((p) => { p.style.visibility = yes ? 'hidden' : ''; });
  const paint = (ratio) => {
    const width = holder.offsetWidth, scale = width / W, box = { x: 0, y: 0, width, height: H * scale };
    const letters = sheet(box.width, box.height, ratio), order = sheet(box.width, box.height, ratio);
    letters.scale(scale, scale); paths.forEach((p) => letters.fill(new Path2D(p.getAttribute('d'))));
    const cx = (Number(dot.x) + dot.width / 2) * scale, cy = (Number(dot.y) + dot.height / 2) * scale;
    const spread = order.createRadialGradient(cx, cy, 0, cx, cy, Math.max(cx, box.width - cx));
    spread.addColorStop(0, 'rgb(0,128,0)'); spread.addColorStop(1, 'rgb(255,128,0)');
    order.fillStyle = spread; order.fillRect(0, 0, box.width, box.height);
    const color = rgb(getComputedStyle(holder).color);
    return { box, letters, order, look: { color, tone: color.map((c) => c * 0.55) } };
  };
  return createInk({ host: holder, paint, hide });
}
