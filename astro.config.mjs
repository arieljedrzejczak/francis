import { defineConfig } from 'astro/config';
import editor from '@animatorkit/editor/vite';

// The Anime.js editor (timeline, sliders, Save) runs in `npm run dev` only. It is never part of the built site.
// The plugin lets its Save button write into the files; src/layouts/Base.astro loads the editor itself.
export default defineConfig({
  trailingSlash: 'ignore',
  build: { inlineStylesheets: 'auto' },
  devToolbar: { enabled: false },
  vite: { plugins: [editor()] },
});
