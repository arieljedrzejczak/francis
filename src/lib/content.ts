// The only door to the content. Pages and sections never read the JSON files themselves.
import type { ImageMetadata } from 'astro';
import site from '../content/site.json';
import home from '../content/home.json';
import projects from '../content/projects.json';

const files = import.meta.glob<{ default: ImageMetadata }>('../assets/**/*.jpg', { eager: true });
const photos = Object.fromEntries(Object.entries(files).map(([path, file]) => [path.split('/').pop()!.replace('.jpg', ''), file.default]));

export const photo = (name: string): ImageMetadata => {
  if (!photos[name]) throw new Error(`There is no photo "${name}.jpg" in src/assets.`);
  return photos[name];
};

export type Project = (typeof projects)[number];
export const getSite = () => site;
export const getHome = () => home;
export const getProjects = () => projects;
