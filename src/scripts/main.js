// Starts everything in the right order. No motion wanted (reduced motion) means the page simply stands there, finished.
import Lenis from 'lenis';
import { scrollContainers, utils } from 'animejs';
import { createStage } from './stage.js';
import { createNameInk } from './ink.js';
import { createIntro } from './intro.js';
import { dockName, createClosing } from './scroll.js';
import { revealAll } from './reveal.js';

const root = document.documentElement;
const still = root.classList.contains('still');
const withIntro = root.classList.contains('has-intro');

if (withIntro) { history.scrollRestoration = 'manual'; window.scrollTo(0, 0); }
await Promise.race([document.fonts.ready, new Promise((done) => setTimeout(done, 1500))]);

const stage = document.querySelector('[data-name]') ? createStage() : null; // only the home page has the giant name
stage?.measure();
if (stage) dockName(stage);
const closing = still ? null : createClosing();
closing?.measure();

let lenis;
if (!still) {
  lenis = new Lenis({ autoRaf: true, lerp: 0.12, anchors: { offset: 0 } });
  // The page and everything that follows it move in the same frame.
  lenis.on('scroll', () => {
    const page = scrollContainers.get(document.body);
    if (page) { page.updateScrollCoords(); utils.forEachChildren(page, (observer) => observer.handleScroll()); }
  });
}

let resizing;
window.addEventListener('resize', () => { cancelAnimationFrame(resizing); resizing = requestAnimationFrame(() => { stage?.measure(); closing?.measure(); closing?.layout(); }); });

if (withIntro) {
  lenis?.stop();
  const ink = createNameInk(stage.mover);
  const pictures = [stage.picture.frame.querySelector('img'), ...stage.frames];
  await Promise.race([Promise.all(pictures.map((img) => img.decode().catch(() => {}))), new Promise((done) => setTimeout(done, 3500))]);
  const intro = createIntro(stage, ink);
  root.classList.add('intro-ready');
  intro.onComplete = () => { lenis?.start(); };
  // Nobody has to wait: the first try to scroll or press a key plays the rest at high speed.
  const hurry = () => { intro.speed = 5; };
  for (const type of ['wheel', 'touchmove', 'keydown', 'pointerdown']) window.addEventListener(type, hurry, { once: true, passive: true });
  window.addEventListener('resize', () => ink.layout());
  intro.play();
}
if (!still) revealAll();
root.classList.add('is-ready');

// The intro plays for people who arrive, not for those who come back from a project.
document.addEventListener('click', (event) => {
  const link = event.target.closest?.('a[href]');
  if (link && link.origin === location.origin) try { sessionStorage.setItem('francis-inside', '1'); } catch { /* no storage, then the intro simply plays */ }
});
