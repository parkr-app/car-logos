import fs from 'node:fs';
import sharp from 'sharp';
import { normalizeMono, normalizeRaster, normalizeSvg } from './normalize.mjs';
import { CANVAS, at, colorFile, monoFile, rasterFile } from './shared.mjs';
import { RESOLUTION, traceMask } from './trace.mjs';

const UNIT = RESOLUTION / CANVAS;
const RASTER_WIDTH = 1024;
const DEFAULT_DESPECKLE = 40;

export const readSmall = () => JSON.parse(fs.readFileSync(at('logos/small.json'), 'utf8'));

const artwork = (svg) => {
  const root = svg.match(/<svg[^>]*>/)[0];
  const attributes = root.slice(4, -1).replace(/\s(width|height|viewBox|xmlns(:\w+)?)="[^"]*"/g, '');
  return `<g${attributes}>${svg.slice(root.length, svg.lastIndexOf('</svg>'))}</g>`;
};

const compose = (content, { clip }, shapes = '') => {
  const mask = clip ? `<clipPath id="crop">${clip}</clipPath>` : '';
  const cropped = clip ? `<g clip-path="url(#crop)">${content}</g>` : content;
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${CANVAS} ${CANVAS}" width="${CANVAS}" height="${CANVAS}">${mask}${cropped}${shapes}</svg>`;
};

const discOffsets = (radius) => {
  const offsets = [];
  for (let y = -radius; y <= radius; y++) offsets.push([y, Math.floor(Math.sqrt(radius ** 2 - y ** 2))]);
  return offsets;
};

const touchesGap = (ink, i) =>
  !ink[i - 1] || !ink[i + 1] || !ink[i - RESOLUTION] || !ink[i + RESOLUTION];

const grow = (ink, units) => {
  const offsets = discOffsets(Math.round(units * UNIT));
  const grown = Uint8Array.from(ink);
  for (let i = 0; i < ink.length; i++) {
    if (!ink[i] || !touchesGap(ink, i)) continue;
    const x = i % RESOLUTION;
    const y = (i - x) / RESOLUTION;
    for (const [dy, reach] of offsets) {
      if (y + dy < 0 || y + dy >= RESOLUTION) continue;
      const row = (y + dy) * RESOLUTION;
      grown.fill(1, row + Math.max(0, x - reach), row + Math.min(RESOLUTION, x + reach + 1));
    }
  }
  return grown;
};

const invert = (ink) => ink.map((value) => 1 - value);
const shrink = (ink, radius) => invert(grow(invert(ink), radius));

const inkOf = async (svg) => {
  const pixels = await sharp(Buffer.from(svg), { density: 72 * UNIT })
    .resize(RESOLUTION, RESOLUTION)
    .flatten({ background: '#fff' })
    .extractChannel(0)
    .raw()
    .toBuffer();
  return Uint8Array.from(pixels, (value) => (value < 128 ? 1 : 0));
};

const simplifyMono = async (slug, recipe) => {
  const source = artwork(fs.readFileSync(monoFile(slug), 'utf8').trim());
  let ink = await inkOf(compose(source, recipe, recipe.mono));
  if (recipe.close) {
    const kept = recipe.protect ? await inkOf(compose(recipe.protect, {})) : null;
    const closed = shrink(grow(ink, recipe.close), recipe.close);
    ink = kept ? closed.map((value, i) => (kept[i] ? ink[i] : value)) : closed;
  }
  if (recipe.thicken) ink = grow(ink, recipe.thicken);
  if (recipe.open) ink = shrink(ink, recipe.open);
  const mask = await sharp(Buffer.from(ink.map((value) => (value ? 0 : 255))), {
    raw: { width: RESOLUTION, height: RESOLUTION, channels: 1 },
  })
    .png()
    .toBuffer();
  return normalizeMono(await traceMask(mask, (recipe.despeckle ?? DEFAULT_DESPECKLE) * UNIT ** 2), slug);
};

const simplifyColor = async (slug, recipe, mono) => {
  if (recipe.tint) return { svg: mono.replace('currentColor', recipe.tint) };
  if (fs.existsSync(colorFile(slug)))
    return { svg: await normalizeSvg(compose(artwork(fs.readFileSync(colorFile(slug), 'utf8').trim()), recipe, recipe.color), slug) };
  const image = `<image width="${CANVAS}" height="${CANVAS}" xlink:href="data:image/png;base64,${fs.readFileSync(rasterFile(slug)).toString('base64')}"/>`;
  const drawn = await sharp(Buffer.from(compose(image, recipe, recipe.color)), { density: (72 * RASTER_WIDTH) / CANVAS }).png().toBuffer();
  return { raster: await normalizeRaster(drawn) };
};

export const simplify = async (slug, recipe) => {
  const mono = await simplifyMono(slug, recipe);
  return { mono, ...(await simplifyColor(slug, recipe, mono)) };
};
