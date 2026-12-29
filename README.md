# Francis

Working prototype of a minimalist portfolio template. Built with [Astro](https://astro.build) and
[Anime.js](https://animejs.com). Black and white, one font, one idea: **the dot over the "i"**.

The page opens with a small picture that turns out to be the dot in the name. The name develops around it,
rises to the top and becomes the masthead, and the picture opens below. The last screen plays it backwards.
A click on a project sends its photo to its place on the project page, and Back sends it home again.

## Run it

```bash
npm install
npm run dev      # http://localhost:4321, with the timeline editor
npm run build    # the finished site in dist/, without the editor
```

Node 22.12 or newer.

## Tune the motion by hand

`npm run dev` opens the page with the Anime.js editor on top of it.

- The timeline at the bottom shows every step of the intro. Drag a bar to move it, drag its end to make it
  longer, press space to play.
- The folder icon switches between timelines: *Hero intro*, *Name docks*, *Closing*, *Contact*, *Project opens*
  (open a project first, then play it).
- A click on the name at the very top of the page plays the intro again.
- The sliders called *Dot*, *Ink*, *Pace* and *Photo* change the look and the speed of everything that develops.
- **Save** writes the new numbers straight into the files in `src/scripts/`.

## Change it

| What | Where |
|---|---|
| Name, menu, mail, social links | `src/content/site.json` |
| Texts of the home page, portrait and where the face is | `src/content/home.json` |
| Projects | `src/content/projects.json`, photos in `src/assets/photos/` |
| Colours, sizes, gaps | `src/styles/tokens.css` |
| Photos at rest in colour instead of black and white | `--photo-rest: 0` in `src/styles/tokens.css` |
| More or less film grain on the photos | `--photo-grain` in `src/styles/tokens.css`, 0 = none |

Type any name in `site.json`: the big letters are drawn from the font when the site is built and always touch
both edges. The first *i* or *j* lends its dot. A name without one gets a full stop, and the picture opens from there.

## How it is built

- `src/lib/wordmark.ts` turns a name into shapes and finds its dot.
- `src/scripts/stage.js` knows where the name, the dot and the picture are. `intro.js` only moves them.
- `src/scripts/ink.js` and `photo.js` let text and photos develop like a print in a darkroom (small WebGL
  shaders, no library). At the end the real text and the real images take over.
- `src/scripts/scroll.js` is everything that follows the scroll, `reveal.js` everything that plays once.
- `src/scripts/open.js` opens a project over the page without loading it again. The project pages are normal
  pages too: a link, a new tab or a reload simply opens them.
- With reduced motion, or without JavaScript, the page simply stands there, finished.

## Licences

Font: Overused Grotesk, SIL Open Font License, see `public/fonts/overused-grotesk/`. Anime.js and Lenis: MIT.
The Anime.js editor is free to use as an unmodified package and is not part of the built site.
All pictures were generated for this prototype. Francis and the projects do not exist.
