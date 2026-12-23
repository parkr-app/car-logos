import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { buildFont } from './font.mjs';
import { readSmall, simplify } from './small.mjs';
import { DIST, SIZES, at, colorFile, eachParallel, identifier, monoFile, rasterFile, readBrands } from './shared.mjs';

sharp.concurrency(1);

const TONES = { black: '#000', white: '#fff' };
const out = (...parts) => path.join(DIST, ...parts);
const read = (file) => fs.readFileSync(file, 'utf8').trim();
const paint = (mono, color) => mono.replace('currentColor', color);

fs.rmSync(DIST, { recursive: true, force: true });
for (const dir of ['svg', 'logos', 'font']) fs.mkdirSync(out(dir), { recursive: true });
for (const format of ['png', 'webp'])
  for (const size of Object.keys(SIZES)) fs.mkdirSync(out(format, size), { recursive: true });

const recipes = readSmall();

const brands = readBrands().map(({ source, monoSource, ...brand }) => ({
  ...brand,
  svg: fs.existsSync(colorFile(brand.slug)),
  mono: fs.existsSync(monoFile(brand.slug)),
  small: brand.slug in recipes,
}));

const FULL_COLOR = { png: { palette: true, quality: 92, effort: 8 }, webp: { quality: 80, alphaQuality: 85, effort: 5 } };
const ONE_COLOR = { png: { palette: true, colours: 16, effort: 8 }, webp: { lossless: true, effort: 4 } };

const writeRasters = async (input, file, settings) => {
  for (const [size, px] of Object.entries(SIZES)) {
    const image = sharp(input).resize(px, px);
    await Promise.all([
      image.clone().png(settings.png).toFile(out('png', size, `${file}.png`)),
      image.clone().webp(settings.webp).toFile(out('webp', size, `${file}.webp`)),
    ]);
  }
};

const writeArtwork = async (file, { svg, raster, mono }) => {
  await writeRasters(svg ? Buffer.from(svg) : raster, file, FULL_COLOR);
  if (svg) fs.writeFileSync(out('svg', `${file}.svg`), svg);
  if (!mono) return;
  for (const [tone, color] of Object.entries(TONES)) {
    const painted = paint(mono, color);
    fs.writeFileSync(out('svg', `${file}-${tone}.svg`), painted);
    await writeRasters(Buffer.from(painted), `${file}-${tone}`, ONE_COLOR);
  }
};

const writeBrand = async ({ slug, name, svg, mono, small }) => {
  const artwork = { svg: svg ? read(colorFile(slug)) : null, raster: rasterFile(slug), mono: mono ? read(monoFile(slug)) : null };
  const simplified = small ? await simplify(slug, recipes[slug]) : null;
  await writeArtwork(slug, artwork);
  if (simplified) await writeArtwork(`${slug}-small`, simplified);
  if (!svg && !mono) return;
  const id = identifier(slug);
  const inlineSmall = simplified && { svg: svg ? simplified.svg.trim() : null, mono: simplified.mono.trim() };
  const logo = { slug, name, svg: artwork.svg, mono: artwork.mono, small: inlineSmall };
  const type = `{ slug: '${slug}'; name: string; svg: ${svg ? 'string' : 'null'}; mono: ${mono ? 'string' : 'null'}; small: ${small ? `{ svg: ${svg ? 'string' : 'null'}; mono: string }` : 'null'} }`;
  fs.writeFileSync(out('logos', `${slug}.js`), `export const ${id} = ${JSON.stringify(logo)};\nexport default ${id};\n`);
  fs.writeFileSync(out('logos', `${slug}.d.ts`), `export declare const ${id}: ${type};\nexport default ${id};\n`);
};

const inline = brands.filter((brand) => brand.svg || brand.mono);
const reexports = inline.map(({ slug }) => `export { ${identifier(slug)} } from './logos/${slug}.js';`).join('\n');
fs.writeFileSync(out('index.js'), `${reexports}\n`);
fs.writeFileSync(out('index.d.ts'), `export type { CarLogoData, ColorLogo, MonoLogo } from './types.js';\n${reexports}\n`);
fs.writeFileSync(out('brands.json'), JSON.stringify(brands));
fs.writeFileSync(out('brand-data.js'), `export default ${JSON.stringify(brands)};\n`);
fs.writeFileSync(out('slugs.d.ts'), `export type BrandSlug =\n${brands.map(({ slug }) => `  | '${slug}'`).join('\n')};\n`);
for (const file of fs.readdirSync(at('src'))) fs.copyFileSync(at('src', file), out(file));

const contours = brands.filter((brand) => brand.mono);
await Promise.all([eachParallel(brands, writeBrand), buildFont(contours, out('font'))]);
console.log(`Built ${brands.length} brands: ${brands.filter((b) => b.svg).length} colour SVG, ${contours.length} contours, ${brands.filter((b) => b.small).length} small versions`);
