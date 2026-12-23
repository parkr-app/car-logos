import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DIST = path.join(ROOT, 'dist');
export const SITE = path.join(ROOT, '_site');
export const SITE_URL = 'https://parkr-app.github.io/car-logos/';
export const REPO_URL = 'https://github.com/parkr-app/car-logos';
export const CANVAS = 512;
export const CONTENT = 464;
export const SIZES = { s: 64, m: 192, l: 512 };

export const at = (...parts) => path.join(ROOT, ...parts);
export const colorFile = (slug) => at('logos/color', `${slug}.svg`);
export const monoFile = (slug) => at('logos/mono', `${slug}.svg`);
export const rasterFile = (slug) => at('logos/raster', `${slug}.png`);
export const readBrands = () => JSON.parse(fs.readFileSync(at('brands.json'), 'utf8'));

export const writeBrands = (brands) => {
  const sorted = [...brands].sort((a, b) => (a.slug < b.slug ? -1 : 1));
  fs.writeFileSync(at('brands.json'), `${JSON.stringify(sorted, null, 2)}\n`);
};

export const slugify = (name) =>
  name
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/&/g, ' and ')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export const identifier = (slug) => {
  const camel = slug.replace(/-(\w)/g, (_, char) => char.toUpperCase());
  return /^\d/.test(camel) ? `_${camel}` : camel;
};

export const eachParallel = async (items, work) => {
  const queue = [...items];
  const workers = Math.max(2, Math.min(8, os.availableParallelism() - 1));
  await Promise.all(
    Array.from({ length: workers }, async () => {
      while (queue.length) await work(queue.shift());
    }),
  );
};
