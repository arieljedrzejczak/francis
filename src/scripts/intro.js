// The intro. A picture the size of a stamp turns out to be the dot over the "i", the name develops around it,
// rises to the top and becomes the masthead, and the picture opens below. The last thing to land is the dot.
import { createTimeline, stagger, utils } from 'animejs';
import { inkStyle } from './ink.js';

export function createIntro(stage, nameInk) {
  utils.set(stage, {
    id: 'Dot',
    dotStart: { to: 208, min: 40, max: 480, step: 4 }, // Width of the picture at the very start, in px.
  });
  utils.set(inkStyle, {
    id: 'Ink',
    stagger: { to: 1.6, min: 0, max: 4, step: 0.05 },   // How much later the far letters start.
    soften: { to: 1, min: 0.01, max: 3, step: 0.01 },   // How slowly each place turns black.
    rough: { to: 0.7, min: 0, max: 1, step: 0.01 },     // How uneven the edge of the ink is.
    clouds: { to: 150, min: 10, max: 600, step: 5 },    // Size of that unevenness, in px.
    grain: { to: 0.9, min: 0, max: 1, step: 0.01 },     // 0 = smooth fade, 1 = silver grain.
    lead: { to: 0.25, min: 0, max: 1, step: 0.01 },     // How far the grey tone runs ahead of the black.
    seed: { to: 3, min: 1, max: 40, step: 1 },          // Another number, another pattern.
  });


  const intro = createTimeline({ id: 'Hero intro', autoplay: false, defaults: { ease: 'linear' } });
  intro.add(stage, { id: 'Dot grows', grow: { from: 0, to: 1 }, duration: 600, ease: 'out(4)' }, 0);
  intro.add(stage, { id: 'Projects flick by', flick: { from: 0, to: 1 }, duration: 900, ease: 'linear' }, 0);
  intro.add(stage, { id: 'Camera pulls back', pull: { from: 0, to: 1 }, duration: 1500, ease: 'inOut(4)' }, 1000);
  intro.add(nameInk, { id: 'Letters develop', progress: { from: 0, to: 1 }, duration: 1500, ease: 'inOut(1.6)' }, 1350);
  intro.add(stage, { id: 'Name rises', rise: { from: 0, to: 1 }, duration: 1250, ease: 'inOut(4)' }, 2950);
  intro.add(stage, { id: 'Picture widens', wide: { from: 0, to: 1 }, duration: 1300, ease: 'inOut(4)' }, 2950);
  intro.add(stage, { id: 'Picture grows', tall: { from: 0, to: 1 }, duration: 1300, ease: 'inOut(4)' }, 3100);
  intro.add('[data-bar-item]', { id: 'Line appears', opacity: { from: 0, to: 1 }, duration: 700, delay: stagger(60), ease: 'inOut(2)' }, 3900);
  intro.add(stage, { id: 'Dot lands', land: { from: 0, to: 1 }, duration: 550, ease: 'out(4)' }, 4150);
  intro.init();
  return intro;
}
