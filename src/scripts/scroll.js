// Everything that follows the scroll: the name that docks into the small line, and the last screen.
import { createTimeline, onScroll, stagger } from 'animejs';
import { createTextInk } from './ink.js';
import { createPictureWindow } from './picture-window.js';

/** The name shrinks into the line below it, at the pace of the page. */
export function dockName(stage) {
  const name = createTimeline({
    id: 'Name docks',
    defaults: { ease: 'linear' },
    autoplay: onScroll({ id: 'Name docks scroll', target: '[data-name-space]', enter: 'start start', leave: 'start end', sync: true }),
  });
  name.add(stage, { id: 'Name shrinks', dock: { from: 0, to: 1 }, duration: 1000 }, 0);
  return name;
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

  // The picture follows the scroll.
  const picture = createTimeline({
    id: 'Closing',
    defaults: { ease: 'linear' },
    autoplay: onScroll({ id: 'Closing scroll', target: '[data-closing]', enter: 'start start', leave: 'end end', sync: true }),
  });
  picture.add(scene, { id: 'Picture narrows', wide: { from: 1, to: 0 }, duration: 760, ease: 'inOut(2)' }, 0);
  picture.add(scene, { id: 'Picture shortens', tall: { from: 1, to: 0 }, duration: 760, ease: 'inOut(2)' }, 140);
  picture.add({ id: 'Rest', duration: 100 }, 900);
  picture.init();

  // The text plays at its own pace once the picture is out of the way, and backwards when you scroll up again.
  const title = createTextInk(root.querySelector('[data-closing-text]')), mail = createTextInk(root.querySelector('[data-closing-mail]'));
  scene.layout = () => { title.layout(); mail.layout(); };
  const words = createTimeline({
    id: 'Contact',
    defaults: { ease: 'linear' },
    autoplay: onScroll({ id: 'Contact scroll', target: '[data-closing-cue]', enter: 'start start', leave: 'start end', sync: 'play none none reverse' }),
  });
  words.add(title, { id: 'Question develops', progress: { from: 0, to: 1 }, duration: 1300, ease: 'inOut(1.4)' }, 0);
  words.add(mail, { id: 'Mail develops', progress: { from: 0, to: 1 }, duration: 1300, ease: 'inOut(1.4)' }, 250);
  words.add('[data-closing-link]', { id: 'Links appear', opacity: { from: 0, to: 1 }, duration: 600, delay: stagger(80), ease: 'inOut(2)' }, 800);
  words.init();
  return scene;
}
