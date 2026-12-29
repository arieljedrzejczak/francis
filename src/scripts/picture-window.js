// A picture that can be as small as the dot over an "i" and open from there to its full size.
// `wide` and `tall` go from 0 (the dot) to 1 (the whole picture), so width and height can move at different times.
const lerp = (a, b, t) => a + (b - a) * t;
const SLIM = 1.7;

export function createPictureWindow(frame) {
  const img = frame.querySelector('img'), focus = JSON.parse(frame.dataset.focus);
  let W, H, cx, cy, zoom;

  return {
    frame,
    /** Reads sizes once, on load and on resize. `dot` is the size of the dot in px. */
    measure(dot) {
      W = frame.offsetWidth; H = frame.offsetHeight;
      const w = img.getAttribute('width'), h = img.getAttribute('height'), scale = Math.max(W / w, H / h);
      const [px, py] = getComputedStyle(img).objectPosition.split(' ').map((v) => parseFloat(v) / 100);
      const shown = { w: w * scale, h: h * scale }, ratio = dot.width / dot.height;
      // The part of the picture that fits in the dot: the face with a little air around it.
      const crop = Math.min(focus.height * shown.h, W / ratio, H);
      const inside = (v, half, size) => Math.min(Math.max(v, half), size - half);
      cx = inside(focus.x * shown.w - (shown.w - W) * px, (crop * ratio) / 2, W);
      cy = inside(focus.y * shown.h - (shown.h - H) * py, crop / 2, H);
      zoom = crop;
    },
    /** `dot` is where the dot is right now, in px from the top left corner of the frame. */
    draw(dot, wide, tall) {
      const open = wide >= 1 && tall >= 1;
      frame.classList.toggle('is-moving', !open);
      if (open) { frame.style.transform = frame.style.clipPath = ''; return; }
      const left = lerp(dot.x, 0, wide), right = lerp(dot.x + dot.width, W, wide);
      let top = lerp(dot.y, 0, tall), bottom = lerp(dot.y + dot.height, H, tall);
      // Where the middle of the face is inside the opening.
      const fy = lerp(0.5, cy / H, tall), x = lerp(left, right, lerp(0.5, cx / W, wide)), y = lerp(top, bottom, fy);
      // On a tall phone the opening would be a thin slot that cuts the face, so it never gets slimmer than a portrait.
      const tallest = (right - left) * Math.max(SLIM, lerp(SLIM, H / W, wide));
      if (bottom - top > tallest) { top = y - tallest * fy; bottom = top + tallest; }
      // As small as possible while the picture still fills the opening, plus a closer look at the face that fades out.
      const fit = Math.max((x - left) / cx, (right - x) / (W - cx), (y - top) / cy, (bottom - y) / (H - cy));
      const start = Math.max(dot.width / 2 / cx, dot.width / 2 / (W - cx), dot.height / 2 / cy, dot.height / 2 / (H - cy));
      const scale = fit * (1 + (dot.height / zoom / start - 1) * (1 - (wide + tall) / 2));
      const tx = x - cx * scale, ty = y - cy * scale;
      frame.style.transform = `translate(${tx}px, ${ty}px) scale(${scale})`;
      frame.style.clipPath = `inset(${Math.max(0, (top - ty) / scale)}px ${Math.max(0, W - (right - tx) / scale)}px ${Math.max(0, H - (bottom - ty) / scale)}px ${Math.max(0, (left - tx) / scale)}px)`;
    },
  };
}
