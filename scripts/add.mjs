import fs from 'node:fs';
import { parseArgs } from 'node:util';
import { normalizeMono, normalizeRaster, normalizeSvg } from './normalize.mjs';
import { colorFile, monoFile, rasterFile, readBrands, slugify, writeBrands } from './shared.mjs';
import { traceMono } from './trace.mjs';

const HELP = `Add or update a brand.

  npm run add -- "Brand Name" --svg logo.svg --source https://brand.example/press
  npm run add -- "Brand Name" --png logo.png --source https://brand.example/press

  --svg      colour logo as a real vector, preferred
  --png      colour logo as a transparent bitmap, 512 px or larger
  --mono     one-colour contour as SVG, traced from the colour logo when left out
  --trace    how to trace: auto, light (keeps pale parts), dark (only black parts), silhouette (best for chrome), off
  --source   page the logo comes from
  --country  ISO code, for example SE
  --founded  year
  --alias    other name people search for, repeatable`;

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    svg: { type: 'string' },
    png: { type: 'string' },
    mono: { type: 'string' },
    trace: { type: 'string', default: 'auto' },
    source: { type: 'string' },
    country: { type: 'string' },
    founded: { type: 'string' },
    alias: { type: 'string', multiple: true },
  },
});

const stop = (message) => {
  console.error(message);
  process.exit(1);
};

const [name] = positionals;
if (!name) stop(HELP);
if (!['auto', 'light', 'dark', 'silhouette', 'off'].includes(values.trace)) stop('Use --trace auto, light, dark, silhouette or off');

const brands = readBrands();
const slug = slugify(name);
const existing = brands.find((brand) => brand.slug === slug);
if (!existing && !values.svg && !values.png) stop('A new brand needs --svg or --png');
if (!existing && !values.source) stop('Tell us where the logo comes from with --source');

const contour = async (input) => {
  if (values.mono) return normalizeMono(fs.readFileSync(values.mono, 'utf8'), slug);
  if (values.trace === 'off' || !input) return null;
  return normalizeMono(await traceMono(input, values.trace), slug);
};

const color = values.svg ? await normalizeSvg(fs.readFileSync(values.svg, 'utf8'), slug) : null;
const raster = !color && values.png ? await normalizeRaster(values.png) : null;
const mono = await contour(color ? Buffer.from(color) : raster);

if (color) {
  fs.writeFileSync(colorFile(slug), color);
  fs.rmSync(rasterFile(slug), { force: true });
}
if (raster) {
  fs.writeFileSync(rasterFile(slug), raster);
  fs.rmSync(colorFile(slug), { force: true });
}
if (mono) fs.writeFileSync(monoFile(slug), mono);

const nextCodepoint = () => (Math.max(0xe000, ...brands.map((brand) => parseInt(brand.codepoint ?? '0', 16))) + 1).toString(16);
const base = existing ?? { slug, name, aliases: [], country: null, founded: null, wikidataId: null, nhtsaMakeId: null, codepoint: null, source: null };
const brand = {
  ...base,
  aliases: values.alias ?? base.aliases,
  country: values.country?.toUpperCase() ?? base.country,
  founded: values.founded ? Number(values.founded) : base.founded,
  source: values.source ?? base.source,
  codepoint: base.codepoint ?? (mono ? nextCodepoint() : null),
  ...(mono ? { monoSource: values.mono ? (values.source ?? base.source) : 'traced' } : {}),
};
writeBrands([...brands.filter((item) => item !== existing), brand]);

console.log(`${existing ? 'Updated' : 'Added'} ${name} as "${slug}": ${[color && 'colour SVG', raster && 'colour PNG', mono && 'contour'].filter(Boolean).join(', ') || 'metadata'}`);
console.log(`Check the files in logos/, then run: npm run build && npm test`);
