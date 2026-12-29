// The stage: where the name, its dot and the opening picture are at any moment.
// The geometry lives here. The timelines only move the numbers below, so every step can be dragged in the editor.
import { createPictureWindow } from './picture-window.js';
const lerp = (a, b, t) => a + (b - a) * t;

export function createStage() {
  const name = document.querySelector('[data-name]'), mover = name.querySelector('[data-name-mark]');
  const mark = mover.querySelector('[data-wordmark]'), dot = mark.querySelector('[data-dot]'), bar = document.querySelector('[data-bar]');
  const [, , W, H] = mark.getAttribute('viewBox').split(' ').map(Number);
  const unit = { x: +dot.dataset.x, y: +dot.dataset.y, width: +dot.dataset.width, height: +dot.dataset.height };
  const hero = document.querySelector('[data-hero]');
  const picture = hero && createPictureWindow(hero.querySelector('[data-window]'));
  const flicks = hero && hero.querySelector('[data-flicks]'), frames = flicks ? [...flicks.children] : [];

  // Everything at rest: the intro is over and the page is at the top.
  const now = { grow: 1, flick: 1, pull: 1, rise: 1, wide: 1, tall: 1, land: 1, dock: 0, dotStart: 200 };
  let g;

  function measure() {
    const style = getComputedStyle(name), left = name.getBoundingClientRect().left + parseFloat(style.paddingLeft), top = parseFloat(style.paddingTop);
    const width = mover.offsetWidth, scale = width / W, height = H * scale;
    const d = { x: unit.x * scale, y: unit.y * scale, width: unit.width * scale, height: unit.height * scale };
    d.cx = d.x + d.width / 2; d.cy = d.y + d.height / 2;
    const giant = +mark.dataset.em * scale, small = parseFloat(getComputedStyle(bar).fontSize), docked = small / giant;
    // In the small line the name stands on the same baseline as the words next to it, on a whole pixel of the screen.
    const probe = Object.assign(document.createElement('span'), { style: 'display: inline-block' });
    bar.querySelector('[data-bar-item]').append(probe);
    const line = parseFloat(getComputedStyle(bar).top) + probe.getBoundingClientRect().bottom - bar.getBoundingClientRect().top;
    probe.remove();
    const shift = Math.round(line * window.devicePixelRatio) / window.devicePixelRatio - top - mark.dataset.baseline * scale * docked;
    g = { left, top, width, height, dot: d, vw: document.documentElement.clientWidth, vh: window.innerHeight, docked, shift };
    if (picture) {
      const { transform, clipPath } = picture.frame.style;
      picture.frame.style.transform = picture.frame.style.clipPath = 'none';
      const r = picture.frame.getBoundingClientRect();
      g.frame = { x: r.left, y: r.top + window.scrollY };
      Object.assign(picture.frame.style, { transform, clipPath });
      picture.measure(d);
    }
    render();
  }

  function render() {
    if (!g) return;
    const { dot: d } = g, start = Math.min(now.dotStart, g.vw * 0.42) / d.width;
    const k = start ** (1 - now.pull);
    // The dot starts in the middle of the screen, then travels to its place above the "i".
    const cx = lerp(g.vw / 2, g.left + d.cx, now.pull), cy = lerp(g.vh / 2, (g.vh - g.height) / 2 + d.cy, now.pull);
    const x = cx - d.cx * k - g.left, y = (cy - d.cy * k - g.top) * (1 - now.rise);
    // Scrolling pushes the name up into the small line, exactly as fast as the page moves.
    const dock = Math.max(g.docked, 1 - now.dock * (1 + g.top / g.height));
    const still = !x && !y && k * dock === 1;
    mover.style.transform = still ? '' : `translate(${x}px, ${y + (g.shift * (1 - dock)) / (1 - g.docked)}px) scale(${k * dock})`;
    dot.style.visibility = now.land > 0 ? '' : 'hidden';
    dot.style.transform = now.land >= 1 ? '' : `translateY(${(now.land - 1) * (unit.height + (g.top / g.width) * W + 4)}px)`;

    if (!picture) return;
    const at = { x: g.left + x + d.x * k, y: g.top + y + d.y * k, width: d.width * k, height: d.height * k };
    const grown = { x: at.x + (at.width * (1 - now.grow)) / 2, y: at.y + (at.height * (1 - now.grow)) / 2, width: at.width * now.grow, height: at.height * now.grow };
    const flicking = now.flick < 1 && frames.length > 0;
    picture.frame.style.visibility = flicking ? 'hidden' : '';
    if (frames.length) {
      flicks.style.visibility = flicking && now.grow > 0 ? 'visible' : 'hidden';
      if (flicking) {
        flicks.style.transform = `translate(${grown.x}px, ${grown.y}px) scale(${grown.width / 440}, ${grown.height / 380})`;
        frames.forEach((f, i) => { f.style.visibility = i === Math.floor(now.flick * frames.length) ? 'inherit' : 'hidden'; });
      }
    }
    if (!flicking) picture.draw({ x: grown.x - g.frame.x, y: grown.y - g.frame.y, width: grown.width, height: grown.height }, now.wide, now.tall);
  }

  const stage = { measure, render, name, mover, picture, frames };
  for (const key of Object.keys(now)) Object.defineProperty(stage, key, { enumerable: true, get: () => now[key], set: (v) => { now[key] = v; render(); } });
  return stage;
}
