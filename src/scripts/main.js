// Starts everything in the right order. No motion wanted (reduced motion) means the page simply stands there, finished.
import Lenis from 'lenis';
import { scrollContainers, utils } from 'animejs';
import { createStage } from './stage.js';
import { createNameInk } from './ink.js';
import { createIntro } from './intro.js';
import { dockName, createClosing } from './scroll.js';
import { exposeLook, reveal } from './reveal.js';
import { createOpener } from './open.js';

const root = document.documentElement;
const still = root.classList.contains('still');
const withIntro = root.classList.contains('has-intro');

if (withIntro) { history.scrollRestoration = 'manual'; window.scrollTo(0, 0); }
await Promise.race([document.fonts.ready, new Promise((done) => setTimeout(done, 1500))]);

const stage = document.querySelector('[data-name]') ? createStage() : null; // only the home page has the giant name
stage?.measure();

// The intro is created first, so it is also the first timeline in the editor. It waits for its pictures below.
const nameInk = withIntro ? createNameInk(stage.mover) : null;
const intro = withIntro ? createIntro(stage, nameInk) : null;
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
window.addEventListener('resize', () => {
  cancelAnimationFrame(resizing);
  resizing = requestAnimationFrame(() => { stage?.measure(); nameInk?.layout(); closing?.measure(); closing?.layout(); });
});

function playIntro() {
  lenis?.stop();
  // Nobody has to wait: the first try to scroll or press a key plays the rest at high speed.
  const hurry = () => { intro.speed = 5; };
  for (const type of ['wheel', 'touchmove', 'keydown', 'pointerdown']) window.addEventListener(type, hurry, { once: true, passive: true });
  intro.speed = 1;
  intro.restart();
}
if (intro) {
  lenis?.stop();
  const pictures = [stage.picture.frame.querySelector('img'), ...stage.frames];
  await Promise.race([Promise.all(pictures.map((img) => img.decode().catch(() => {}))), new Promise((done) => setTimeout(done, 3500))]);
  root.classList.add('intro-ready');
  intro.onComplete = () => { lenis?.start(); };
  playIntro();
}
if (!still) { exposeLook(); reveal(document); createOpener(lenis); }
root.classList.add('is-ready');

document.addEventListener('click', (event) => {
  const link = event.target.closest?.('a[href]');
  if (!link || link.origin !== location.origin || event.defaultPrevented) return;
  // On the home page the name leads back to the top. At the very top it plays the intro again.
  if (stage && lenis && link.href === location.href.split('#')[0] && !event.metaKey && !event.ctrlKey && !event.shiftKey) {
    event.preventDefault();
    if (window.scrollY > 0) lenis.scrollTo(0); else if (intro) playIntro();
    return;
  }
  // The intro plays for people who arrive, not for those who come back from another page.
  try { sessionStorage.setItem('francis-inside', '1'); } catch { /* no storage, then the intro simply plays */ }
});
