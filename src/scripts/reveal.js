// Type and photos develop once, when they come into view.
import { animate, onScroll, stagger, utils } from 'animejs';
import { createTextInk } from './ink.js';
import { createPhoto, photoIn, photoStyle } from './photo.js';

/** How long things take. These numbers sit in the editor next to the timelines. */
export const pace = { text: 1900, photo: 1700, colour: 1100 };

/** The numbers behind the look of everything that develops, as sliders in the editor. */
export function exposeLook() {
  utils.set(pace, {
    id: 'Pace',
    text: { to: 1900, min: 200, max: 5000, step: 50 },    // A paragraph develops, in ms.
    photo: { to: 1700, min: 200, max: 5000, step: 50 },   // A photo develops, in ms.
    colour: { to: 1100, min: 100, max: 3000, step: 50 },  // Colour soaks in on hover, in ms.
  });
  utils.set(photoStyle, {
    id: 'Photo',
    tone: { to: 0.7, min: 0, max: 2, step: 0.01 },      // How much later the light tones come than the dark ones.
    soften: { to: 0.8, min: 0.01, max: 3, step: 0.01 }, // How slowly each tone fills in.
    rough: { to: 0.5, min: 0, max: 1.5, step: 0.01 },   // How uneven the paper is.
    clouds: { to: 320, min: 20, max: 1200, step: 10 },  // Size of that unevenness, in px.
    grain: { to: 0.8, min: 0, max: 1, step: 0.01 },     // 0 = smooth fade, 1 = silver grain.
    spread: { to: 0.35, min: 0, max: 1, step: 0.01 },   // Hover: how ragged the edge of the colour is.
    edge: { to: 0.3, min: 0.01, max: 1, step: 0.01 },   // Hover: how soft that edge is.
  });
}

/** Lets everything inside `root` develop when it is seen. `container` is what scrolls, normally the page. */
export function reveal(root, container) {
  const watching = [], playing = [], shown = [];
  const whenSeen = (target, start) => watching.push(onScroll({ target, container, enter: 'bottom-=12% top', leave: 'top bottom', repeat: false, onEnter: start }));
  const play = (target, values) => playing.push(animate(target, values));

  root.querySelectorAll('[data-ink]').forEach((el) => {
    const ink = createTextInk(el);
    ink.progress = 0; shown.push(ink);
    whenSeen(el, () => play(ink, { progress: { from: 0, to: 1 }, duration: pace.text, ease: 'inOut(1.4)' }));
    let width = el.offsetWidth;
    new ResizeObserver(() => { if (el.offsetWidth && el.offsetWidth !== width) { width = el.offsetWidth; ink.layout(); } }).observe(el);
  });

  root.querySelectorAll('[data-photo]').forEach((box) => {
    if (photoIn(box)) return; // it is already there
    const photo = createPhoto(box);
    photo.progress = 0; shown.push(photo);
    whenSeen(box.closest('[data-cue]') || box, async () => { // a dot at the very end of the page starts with the name around it
      await photo.img.decode().catch(() => {});
      play(photo, { progress: { from: 0, to: 1 }, duration: pace.photo, ease: 'inOut(1.5)' });
    });
    const card = box.closest('a');
    if (!card || !matchMedia('(hover: hover)').matches) return;
    const soak = (to) => (event) => {
      const r = box.getBoundingClientRect();
      if (to) photo.origin = [(event.clientX - r.left) / r.width, (event.clientY - r.top) / r.height];
      animate(photo, { colour: to, duration: pace.colour, ease: 'out(2)' });
    };
    card.addEventListener('pointerenter', soak(1));
    card.addEventListener('pointerleave', soak(0));
  });

  root.querySelectorAll('[data-appear]').forEach((el) => {
    el.style.opacity = 0;
    whenSeen(el, () => play(el, { opacity: { from: 0, to: 1 }, duration: 1000, delay: 200, ease: 'inOut(2)' }));
  });
  /** Finishes everything at once, for parts that leave the page. */
  return () => { watching.forEach((observer) => observer.revert()); playing.forEach((animation) => animation.pause()); shown.forEach((thing) => { thing.progress = 1; }); };
}
