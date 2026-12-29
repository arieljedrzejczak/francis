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

const stage = createStage();
stage.measure();
dockName(stage);
const closing = still ? null : createClosing();
closing?.measure();

let lenis;
if (!still) {
  lenis = new Lenis({ autoRaf: true, lerp: 0.12, anchors: { offset: 0 } });
  // The page and everything that follows it move in the same frame.
  const page = scrollContainers.get(document.body);
  lenis.on('scroll', () => { page.updateScrollCoords(); utils.forEachChildren(page, (observer) => observer.handleScroll()); });
}

let resizing;
window.addEventListener('resize', () => { cancelAnimationFrame(resizing); resizing = requestAnimationFrame(() => { stage.measure(); closing?.measure(); closing?.layout(); }); });

if (withIntro) {
  lenis?.stop();
  const ink = createNameInk(stage.mover);
  const pictures = [stage.picture.frame.querySelector('img'), ...stage.frames];
  await Promise.race([Promise.all(pictures.map((img) => img.decode().catch(() => {}))), new Promise((done) => setTimeout(done, 4000))]);
  const intro = createIntro(stage, ink);
  root.classList.add('intro-ready');
  const open = () => { lenis?.start(); };
  intro.onComplete = open;
  // Nobody has to wait: the first try to scroll or press a key plays the rest at high speed.
  const hurry = () => { intro.speed = 5; };
  for (const type of ['wheel', 'touchmove', 'keydown', 'pointerdown']) window.addEventListener(type, hurry, { once: true, passive: true });
  window.addEventListener('resize', () => ink.layout());
  intro.play();
  window.__intro = intro;
}
if (!still) revealAll();
root.classList.add('is-ready');
