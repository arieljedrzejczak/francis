// From a photo to its project, without a page load. The photo itself travels to its place on the project page and the
// rest of the page fades. Back sends the photo home again. The address changes as usual, so reload and sharing work.
// Whenever something is missing (no motion wanted, no network, a new tab), the link simply opens the page.
import Lenis from 'lenis';
import { animate, createTimeline } from 'animejs';
import { createPhoto, photoIn } from './photo.js';
import { reveal } from './reveal.js';

const lerp = (a, b, t) => a + (b - a) * t;
const after = (ms) => new Promise((_, stop) => setTimeout(stop, ms));
const onScreen = ({ top, bottom, width }) => width > 0 && bottom > 0 && top < window.innerHeight;

const pages = new Map();
/** Fetches a project page once and keeps it. Its addresses become absolute, because its parts move to another page. */
function load(url) {
  const read = async () => {
    const answer = await fetch(url);
    if (!answer.ok) throw new Error(`${url} answered ${answer.status}`);
    const page = new DOMParser().parseFromString(await answer.text(), 'text/html'), full = (address) => new URL(address, url).href;
    for (const name of ['href', 'src']) page.querySelectorAll(`[${name}]`).forEach((el) => el.setAttribute(name, full(el.getAttribute(name))));
    page.querySelectorAll('[srcset]').forEach((el) => el.setAttribute('srcset', el.getAttribute('srcset').replace(/(^|,\s*)(\S+)/g, (_, gap, address) => gap + full(address))));
    // Styles that this page does not have yet.
    const have = [...document.querySelectorAll('link[rel="stylesheet"], style')];
    await Promise.all([...page.querySelectorAll('link[rel="stylesheet"], style')].filter((el) => !have.some((other) => (el.href ? el.href === other.href : el.textContent === other.textContent))).map((el) => {
      const copy = document.importNode(el, true), ready = el.href && new Promise((done) => { copy.onload = copy.onerror = done; });
      document.head.append(copy);
      return ready;
    }));
    // The large photo starts loading right away.
    const { sizes, srcset } = page.querySelector('main [data-photo] img');
    page.large = Object.assign(new Image(), { sizes, srcset });
    return page;
  };
  if (!pages.has(url)) pages.set(url, read().catch((error) => { pages.delete(url); throw error; }));
  return pages.get(url);
}

export function createOpener(lenis) {
  const root = document.documentElement, base = { path: location.pathname, title: document.title, parts: document.querySelectorAll('body > main, body > nav, body > footer') };
  // Links of this page keep their meaning while the address shows a project.
  if (!document.querySelector('base')) document.head.prepend(Object.assign(document.createElement('base'), { href: location.href.split('#')[0] }));

  const sheets = []; // the open projects, the last one on top
  const now = { colour: 0, page: 0, travel: 0, text: 0 };
  let moving = null, settle, quiet = false, request = 0;

  function render() {
    const sheet = moving;
    if (!sheet?.from || quiet) return;
    const { photo, box, from, to, ratio, el, follows } = sheet;
    photo.progress = lerp(sheet.progress, 1, now.colour);
    photo.colour = lerp(sheet.colour, 1, now.colour);
    el.style.backgroundColor = `color-mix(in srgb, var(--surface-1) ${now.page * 100}%, transparent)`;
    for (const part of follows) part.style.opacity = now.text;
    if (now.text > 0 && !sheet.forget) sheet.forget = reveal(el, el);
    // The opening goes from one place to the other. Inside it the photo is always just large enough to fill it.
    const cover = (r) => Math.max(r.width, r.height * ratio), at = (key) => lerp(from[key], to[key], now.travel);
    const width = at('width'), height = at('height'), scale = cover({ width, height }) / cover(to);
    const x = at('left') + width / 2 - to.left - (to.width * scale) / 2, y = at('top') + height / 2 - to.top - (to.height * scale) / 2;
    box.style.transform = now.travel < 1 ? `translate(${x}px, ${y}px) scale(${scale})` : '';
    box.style.clipPath = now.travel < 1 ? `inset(${(to.height - height / scale) / 2}px ${(to.width - width / scale) / 2}px)` : '';
  }

  const opening = {};
  for (const key of Object.keys(now)) Object.defineProperty(opening, key, { enumerable: true, get: () => now[key], set: (v) => { now[key] = v; render(); } });
  // Open a project first, then this timeline can be tuned in the editor. Back plays it in reverse.
  const opens = createTimeline({ id: 'Project opens', autoplay: false, defaults: { ease: 'linear' }, onComplete: () => settle?.() });
  opens.add(opening, { id: 'Colour fills', colour: { from: 0, to: 1 }, duration: 600, ease: 'out(2)' }, 0);
  opens.add(opening, { id: 'Page fades', page: { from: 0, to: 1 }, duration: 450, ease: 'inOut(2)' }, 0);
  opens.add(opening, { id: 'Photo travels', travel: { from: 0, to: 1 }, duration: 1100, ease: 'inOut(4)' }, 150);
  opens.add(opening, { id: 'Text follows', text: { from: 0, to: 1 }, duration: 400 }, 950);

  const play = (sheet, backwards) => new Promise((done) => {
    settle = null; moving = sheet;
    if (backwards) { quiet = true; opens.restart(); opens.complete(); quiet = false; opens.speed = 1.25; opens.reverse(); } // from the very end
    else { opens.speed = 1; opens.restart(); for (const key in now) now[key] = 0; render(); } // the first frame is already right
    settle = done;
  });

  function createSheet(page, url, link) {
    const el = Object.assign(document.createElement('div'), { className: 'sheet is-moving', tabIndex: -1 }), content = document.createElement('div');
    el.setAttribute('data-lenis-prevent', '');
    content.append(...[...page.querySelector('main').children, page.querySelector('body > nav')].map((part) => document.importNode(part, true)));
    el.append(content);
    const box = content.querySelector('[data-photo]'), img = box.querySelector('img'), source = link?.querySelector('[data-photo]');
    box.dataset.photo = ''; // it starts like the photo that was clicked and turns to colour on the way
    // The photo that is already on the screen flies. As soon as the large one is there, it takes over.
    const shown = source?.querySelector('img').currentSrc;
    if (shown) {
      Object.assign(img, { srcset: '', src: shown, decoding: 'sync' });
      page.large.decode().then(() => Object.assign(img, { sizes: page.large.sizes, srcset: page.large.srcset }), () => {});
    }
    return {
      id: `${url}#${Date.now()}`, title: page.title, el, content, box, img, link, source, follows: content.querySelectorAll('[data-follows]'),
      ratio: img.getAttribute('width') / img.getAttribute('height'), progress: 1, colour: 0,
    };
  }

  /** Reads where the photo comes from and where it goes. False when there is nothing to see of it. */
  function measure(sheet) {
    sheet.box.style.transform = sheet.box.style.clipPath = '';
    sheet.to = sheet.box.getBoundingClientRect(); sheet.from = sheet.source?.getBoundingClientRect();
    return Boolean(sheet.from) && onScreen(sheet.to) && onScreen(sheet.from);
  }

  /** Only the layer on top can be used. */
  function settleLayers() {
    const top = sheets.at(-1);
    root.classList.toggle('has-sheet', Boolean(top));
    base.parts.forEach((part) => { part.inert = Boolean(top); });
    sheets.forEach((sheet) => { sheet.el.inert = sheet !== top; sheet.el.style.visibility = sheet === top ? '' : 'hidden'; });
    document.title = top ? top.title : base.title;
    if (top) lenis.stop(); else lenis.start();
  }

  let busy = null;
  /** One thing at a time. */
  const once = (work) => { const run = work().finally(() => { if (busy === run) busy = null; }); return (busy = run); };

  async function open(url, link, { push = true, keyboard = false } = {}) {
    const mine = ++request;
    lenis.stop(); sheets.at(-1)?.lenis?.stop(); // the photo has to stay where it is
    let page;
    try { page = await Promise.race([load(url), after(2500)]); } catch { location.href = url; return; }
    if (mine !== request) return;
    await once(async () => {
      const sheet = Object.assign(createSheet(page, url, link), { keyboard }), below = sheets.at(-1);
      if (link) await sheet.img.decode().catch(() => {});
      if (push) history.pushState({ sheet: sheet.id }, '', url); else history.replaceState({ sheet: sheet.id }, '');
      document.title = sheet.title;
      sheets.push(sheet);
      root.classList.add('has-sheet');
      document.body.append(sheet.el);
      sheet.photo = createPhoto(sheet.box);
      const resting = sheet.source && photoIn(sheet.source);
      if (measure(sheet)) {
        // Continue exactly where the photo that was clicked is right now.
        if (resting) { sheet.photo.origin = resting.origin; sheet.colour = Math.max(0.001, resting.colour); sheet.progress = resting.progress; }
        sheet.source.style.visibility = 'hidden';
        await play(sheet);
      } else {
        sheet.photo.colour = 1; sheet.el.style.backgroundColor = 'var(--surface-1)'; sheet.forget = reveal(sheet.el, sheet.el);
        await animate(sheet.el, { opacity: { from: 0, to: 1 }, duration: 400, ease: 'inOut(2)' });
      }
      if (below) below.lenis?.stop();
      sheet.el.classList.remove('is-moving');
      sheet.lenis = new Lenis({ wrapper: sheet.el, content: sheet.content, autoRaf: true, lerp: lenis.options.lerp });
      settleLayers();
      sheet.el.focus({ preventScroll: true });
    });
  }

  /** Closes everything above the first `keep` projects. */
  async function close(keep, { fly = true, instant = false } = {}) {
    request++;
    if (busy) { opens.complete(); await busy; }
    if (sheets.length <= keep) { settleLayers(); return; }
    await once(async () => {
      const gone = sheets.splice(keep), top = gone.pop();
      gone.forEach(remove);
      top.lenis?.destroy(); top.el.classList.add('is-moving');
      const below = sheets.at(-1);
      if (below) below.el.style.visibility = '';
      if (!instant && fly && !gone.length && measure(top)) { top.colour = 0; top.progress = 1; await play(top, true); }
      else if (!instant) await animate(top.el, { opacity: { from: 1, to: 0 }, duration: 350, ease: 'inOut(2)' });
      moving = null;
      remove(top);
      settleLayers();
      below?.lenis?.start();
      if (top.keyboard) top.link?.focus({ preventScroll: true });
    });
  }
  function remove(sheet) {
    sheet.lenis?.destroy(); sheet.forget?.(); sheet.photo.progress = sheet.photo.colour = 1; sheet.el.remove();
    if (sheet.source) sheet.source.style.visibility = '';
  }

  const plain = (event) => !event.defaultPrevented && !event.button && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
  document.addEventListener('click', async (event) => {
    const link = event.target.closest?.('a[href]');
    if (!link || link.target || link.origin !== location.origin || !plain(event)) return;
    if (link.matches('[data-open]')) {
      event.preventDefault();
      if (!busy) open(link.href, link, { keyboard: !event.detail });
    } else if (sheets.length && link.pathname === base.path) {
      // The menu while a project is open: the project fades and the page below moves to its place.
      event.preventDefault();
      history.pushState(null, '', link.href);
      await close(0, { fly: false });
      lenis.scrollTo(link.hash || 0);
    }
  });
  // Get ready as soon as somebody aims at a photo.
  const aim = (event, wait = 0) => { const link = event.target.closest?.('[data-open]'); if (link) setTimeout(() => { if (!wait || link.matches(':hover')) load(link.href).catch(() => {}); }, wait); };
  document.addEventListener('pointerover', (event) => aim(event, 90), { passive: true });
  document.addEventListener('pointerdown', (event) => aim(event), { passive: true });
  document.addEventListener('focusin', (event) => aim(event));

  window.addEventListener('popstate', (event) => {
    const index = sheets.findIndex((sheet) => sheet.id === event.state?.sheet), instant = event.hasUAVisualTransition; // a swipe has already moved the page
    if (index >= 0) close(index + 1, { instant });
    else if (location.pathname === base.path) close(0, { instant });
    else if (event.state?.sheet) open(location.href, null, { push: false });
    else { try { sessionStorage.setItem('francis-inside', '1'); } catch { /* then the intro simply plays */ } location.reload(); }
  });
  window.addEventListener('keydown', (event) => { if (event.key === 'Escape' && sheets.length) history.back(); });
}
