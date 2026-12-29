// Everything that follows the scroll: the name that docks into the small line, and the last screen.
import { animate, createTimeline, onScroll } from 'animejs';
import { createPictureWindow } from './picture-window.js';

/** The name shrinks into the line below it, at the pace of the page. */
export function dockName(stage) {
  return animate(stage, {
    id: 'Name docks',
    dock: { from: 0, to: 1 },
    duration: 1000,
    ease: 'linear',
    autoplay: onScroll({ id: 'Name docks scroll', target: '[data-name-space]', enter: 'start start', leave: 'start end', sync: true }),
  });
}

/** The last screen: the picture closes and becomes the dot over the "i". */
export function createClosing() {
  const root = document.querySelector('[data-closing]');
  if (!root) return null;
  const mark = root.querySelector('[data-wordmark]'), dot = mark.querySelector('[data-dot]'), window_ = createPictureWindow(root.querySelector('[data-window]'));
  const [, , W] = mark.getAttribute('viewBox').split(' ').map(Number);
  const now = { wide: 1, tall: 1 };
  let at;
  const scene = {
    root,
    measure() {
      const name = mark.parentElement, style = getComputedStyle(name), scale = (name.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)) / W;
      const size = { width: dot.dataset.width * scale, height: dot.dataset.height * scale };
      at = { x: name.offsetLeft + parseFloat(style.paddingLeft) + dot.dataset.x * scale, y: name.offsetTop + dot.dataset.y * scale, ...size };
      window_.measure(size); scene.render();
    },
    render() { if (at) window_.draw(at, now.wide, now.tall); },
  };
  for (const key of ['wide', 'tall']) Object.defineProperty(scene, key, { enumerable: true, get: () => now[key], set: (v) => { now[key] = v; scene.render(); } });
  dot.style.visibility = 'hidden'; // here the picture is the dot

  scene.timeline = createTimeline({
    id: 'Closing',
    defaults: { ease: 'linear' },
    autoplay: onScroll({ id: 'Closing scroll', target: '[data-closing]', enter: 'start start', leave: 'end end', sync: true }),
  });
  scene.timeline.add(scene, { id: 'Picture shortens', tall: { from: 1, to: 0 }, duration: 800, ease: 'inOut(2)' }, 0);
  scene.timeline.add(scene, { id: 'Picture narrows', wide: { from: 1, to: 0 }, duration: 800, ease: 'inOut(2)' }, 100);
  scene.timeline.add({ id: 'Rest', duration: 100 }, 900);
  return scene;
}
