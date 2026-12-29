// Photos behave like the type: they develop on the white page, dark tones first. On hover the colour
// soaks in from the place where the pointer entered.
import { borrow, pixelRatio } from './gl.js';

const PHOTO = `
uniform sampler2D image; uniform vec2 size, cover, shift, origin;
uniform float progress, tone, soften, rough, clouds, grain, seed, ratio;
uniform float colour, spread, edge, restColour;
void main(){
  vec3 full=texture2D(image,(v-.5)*cover+.5+shift).rgb;
  float light=dot(full,vec3(.2126,.7152,.0722));
  float n=cloud(v*size/clouds+seed*3.7);
  vec2 pixel=v*size*ratio/max(1.,ratio*.75);
  float far=length((v-origin)*size)/length(size);
  float c=smoothstep(0.,edge,colour*(1.+edge+spread)-far-n*spread);
  if(colour<=0.)c=0.; if(colour>=1.)c=1.;
  vec3 ink=mix(vec3(light),full,max(c,restColour));
  float start=light*tone+n*rough;
  float shown=grains(smoothstep(start,start+soften,progress*(tone+rough+soften)),pixel,grain);
  if(progress>=1.)shown=1.;
  gl_FragColor=vec4(ink*shown,shown);
}`;

const live = new Set();
const values = { tone: 0.7, soften: 0.8, rough: 0.5, clouds: 320, grain: 0.8, seed: 5, spread: 0.35, edge: 0.3 };
/** The look of a developing photo. The timelines expose these numbers as sliders in the editor. */
export const photoStyle = Object.create(null);
for (const key of Object.keys(values)) Object.defineProperty(photoStyle, key, { enumerable: true, get: () => values[key], set: (v) => { values[key] = v; live.forEach((photo) => photo.redraw()); } });

const position = (img) => getComputedStyle(img).objectPosition.split(' ').map((v) => parseFloat(v) / 100);
/** The real width of the file on screen. With `srcset` the browser reports the width it is shown at instead. */
const fileWidth = (img) => {
  const file = img.srcset.split(',').map((part) => part.trim().split(/\s+/)).find(([url]) => new URL(url, document.baseURI).href === img.currentSrc);
  return file ? parseInt(file[1]) : img.naturalWidth;
};

const photos = new WeakMap();
/** The photo that already lives in this box. */
export const photoIn = (box) => photos.get(box);

/** `rest` is how much colour the photo has at rest. Left out, the page decides (--photo-rest in the tokens). */
export function createPhoto(box, rest = 1 - (parseFloat(getComputedStyle(box).getPropertyValue('--photo-rest')) || 0)) {
  const img = box.querySelector('img');
  let progress = 1, colour = 0, origin = [0.5, 0.5], tool = null, frame = null, leaving;

  function open() {
    tool = borrow();
    if (!tool) return false;
    live.add(photo);
    const width = box.offsetWidth, height = box.offsetHeight, w = img.naturalWidth, h = img.naturalHeight, scale = Math.max(width / w, height / h);
    const cover = [width / (w * scale), height / (h * scale)], [px, py] = position(img);
    const ratio = Math.min(pixelRatio(), Math.max(1, fileWidth(img) / (w * scale))); // as sharp as the photo itself
    frame = { size: [width, height], ratio, cover, shift: [(1 - cover[0]) * (px - 0.5), (1 - cover[1]) * (py - 0.5)] };
    tool.size(width, height, ratio);
    tool.use('photo', PHOTO); tool.image(0, img);
    Object.assign(tool.canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', pointerEvents: 'none' });
    box.append(tool.canvas);
    return true;
  }
  function close() { if (tool) { tool.release(); tool = null; live.delete(photo); } }
  /** The canvas leaves two frames later, when the real picture below it is surely painted. Otherwise Safari may blink. */
  function leave() { leaving = requestAnimationFrame(() => { leaving = requestAnimationFrame(close); }); }
  function draw() {
    const resting = progress >= 1 && (colour <= 0 || colour >= 1);
    cancelAnimationFrame(leaving);
    // The real picture is always there, below the canvas or alone. Its own CSS filter gives it the same look.
    box.classList.toggle('is-colour', colour > 0.5);
    img.style.visibility = progress < 1 && (progress <= 0 || img.naturalWidth) ? 'hidden' : '';
    if (progress <= 0 || !img.naturalWidth) { close(); return; }
    if (!tool && (resting || !open())) { img.style.visibility = ''; return; }
    tool.draw({ image: 0, ...frame, origin, ...values, progress, colour, restColour: rest });
    if (resting) leave();
  }
  const photo = {
    img,
    get progress() { return progress; }, set progress(v) { if (v !== progress) { progress = v; draw(); } },
    get colour() { return colour; }, set colour(v) { if (v !== colour) { colour = v; draw(); } },
    get origin() { return origin; }, set origin(v) { origin = v; },
    redraw() { if (tool) draw(); },
  };
  photos.set(box, photo);
  return photo;
}
