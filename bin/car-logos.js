#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { brands, findBrand } from '../dist/brands.js';

const DIST = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist');
const FORMATS = ['svg', 'png', 'webp'];
const VARIANTS = ['color', 'black', 'white'];
const SIZES = ['s', 'm', 'l'];

const HELP = `Copy only the car logos you need into your project.

  car-logos add <brand...> [--format svg,png,webp] [--variant color,black,white] [--size s,m,l] [--small] [--out dir]
  car-logos font <brand...> [--out dir]
  car-logos list [text]

  --format   default svg
  --variant  default color, black and white are the one-colour contours
  --size     for png and webp: s 64px, m 192px, l 512px, default m
  --small    use the simplified version of detailed logos, for 48px and below
  --out      default ./car-logos

Examples
  npx car-logos add tesla volvo "land rover" --format webp --size s,m --out src/assets/logos
  npx -p car-logos -p subset-font car-logos font tesla volvo bmw --out public/fonts`;

const fail = (message) => {
  console.error(message);
  process.exit(1);
};

const options = {
  format: { type: 'string', default: 'svg' },
  variant: { type: 'string', default: 'color' },
  size: { type: 'string', default: 'm' },
  out: { type: 'string', default: 'car-logos' },
  small: { type: 'boolean', default: false },
  help: { type: 'boolean', short: 'h' },
};

const parse = () => {
  try {
    return parseArgs({ allowPositionals: true, options });
  } catch (error) {
    return fail(error.message);
  }
};

const pick = (value, allowed, label) => {
  const picked = value.split(',').map((item) => item.trim());
  const wrong = picked.filter((item) => !allowed.includes(item));
  if (wrong.length) fail(`Unknown ${label}: ${wrong.join(', ')}. Use ${allowed.join(', ')}.`);
  return picked;
};

const filesFor = (brand, formats, variants, sizes, small) =>
  variants.flatMap((variant) => {
    if (variant !== 'color' && !brand.mono) {
      console.warn(`${brand.name} has no contour yet, skipping ${variant}`);
      return [];
    }
    const base = small && brand.small ? `${brand.slug}-small` : brand.slug;
    const file = variant === 'color' ? base : `${base}-${variant}`;
    const raster = (type) => sizes.map((size) => [`${type}/${size}/${file}.${type}`, `${file}${sizes.length > 1 ? `-${size}` : ''}.${type}`]);
    return formats.flatMap((format) => {
      if (format !== 'svg') return raster(format);
      if (fs.existsSync(path.join(DIST, `svg/${file}.svg`))) return [[`svg/${file}.svg`, `${file}.svg`]];
      console.warn(`${brand.name} has no colour SVG yet, using png`);
      return raster('png');
    });
  });

const resolveBrands = (names) => {
  if (!names.length) fail('Name at least one brand, for example: tesla volvo');
  const found = names.map(findBrand);
  const missing = names.filter((_, i) => !found[i]);
  if (missing.length) fail(`Unknown brand: ${missing.join(', ')}. Run "car-logos list" to see all of them.`);
  return found;
};

const save = (dir, name, content) => {
  const target = path.join(dir, name);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(target, content);
  console.log(target);
};

const add = (names, values) => {
  const formats = pick(values.format, FORMATS, 'format');
  const variants = pick(values.variant, VARIANTS, 'variant');
  const sizes = pick(values.size, SIZES, 'size');
  const files = new Map(resolveBrands(names).flatMap((brand) => filesFor(brand, formats, variants, sizes, values.small)));
  for (const [from, to] of files) save(values.out, to, fs.readFileSync(path.join(DIST, from)));
};

const loadSubsetter = async () => {
  try {
    return (await import('subset-font')).default;
  } catch {
    return fail('The font command needs subset-font: npx -p car-logos -p subset-font car-logos font tesla volvo');
  }
};

const font = async (names, values) => {
  const picked = resolveBrands(names).filter((brand) => brand.mono || console.warn(`${brand.name} has no contour yet, skipping`));
  if (!picked.length) fail('None of these brands are in the font');
  const subset = await loadSubsetter();
  const text = picked.map(({ codepoint }) => String.fromCodePoint(parseInt(codepoint, 16))).join('');
  const full = fs.readFileSync(path.join(DIST, 'font/car-logos.ttf'));
  const slugs = new Set(picked.map(({ slug }) => slug));
  const css = fs
    .readFileSync(path.join(DIST, 'font/car-logos.css'), 'utf8')
    .split('\n')
    .filter((line) => !line.startsWith('.cl-') || slugs.has(line.slice(4, line.indexOf('::'))))
    .join('\n');
  const glyphs = Object.fromEntries(picked.map(({ slug, codepoint }) => [slug, parseInt(codepoint, 16)]));
  save(values.out, 'car-logos.woff2', await subset(full, text, { targetFormat: 'woff2' }));
  save(values.out, 'car-logos.ttf', await subset(full, text, { targetFormat: 'truetype' }));
  save(values.out, 'car-logos.css', css);
  save(values.out, 'glyphs.json', `${JSON.stringify(glyphs, null, 2)}\n`);
};

const list = (text = '') => {
  for (const { slug, name, svg, mono, small } of brands)
    if (`${slug} ${name}`.toLowerCase().includes(text.toLowerCase()))
      console.log(`${slug.padEnd(22)}${name.padEnd(28)}${['png', 'webp', svg && 'svg', mono && 'black/white', small && 'small'].filter(Boolean).join(' ')}`);
};

const { values, positionals } = parse();
const [command, ...rest] = positionals;
if (values.help || !command) console.log(HELP);
else if (command === 'add') add(rest, values);
else if (command === 'font') await font(rest, values);
else if (command === 'list') list(rest[0]);
else fail(`Unknown command: ${command}\n\n${HELP}`);
