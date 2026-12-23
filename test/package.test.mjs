import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { build } from 'esbuild';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { brands, findBrand } from 'car-logos/brands';
import { abarth, tesla } from 'car-logos';
import volvo from 'car-logos/logos/volvo';
import { CarLogo } from 'car-logos/react';
import { ROOT, at } from '../scripts/shared.mjs';

const bundle = async (contents, options = {}) => {
  const result = await build({
    stdin: { contents, resolveDir: ROOT },
    bundle: true,
    minify: true,
    format: 'esm',
    write: false,
    external: ['react', 'react-native-svg'],
    ...options,
  });
  return result.outputFiles[0].text;
};

test('importing one logo from the index bundles only that logo', async () => {
  const code = await bundle(`import { abarth, tesla } from 'car-logos'; console.log(tesla.svg)`);
  assert.ok(code.includes('Tesla'));
  assert.ok(!code.includes('Volvo'));
  assert.ok(code.length < 5000, `${code.length} bytes`);
});

test('the metadata does not pull in any logo', async () => {
  assert.ok(!(await bundle(`import { findBrand } from 'car-logos/brands'; console.log(findBrand('vw'))`)).includes('<svg'));
});

test('image files resolve through the package', async () => {
  const code = await bundle(`import a from 'car-logos/webp/m/tesla.webp'; import b from 'car-logos/png/s/tesla-black.png'; console.log(a, b)`, {
    loader: { '.webp': 'dataurl', '.png': 'dataurl' },
  });
  assert.ok(code.includes('image/webp') && code.includes('image/png'));
});

test('brands are found by name, slug and alias', () => {
  const pairs = { VW: 'volkswagen', 'Mercedes-Benz': 'mercedes-benz', MERCEDES: 'mercedes-benz', Škoda: 'skoda', 'land rover': 'land-rover', chevy: 'chevrolet', 'Lynk & Co': 'lynk-and-co', Citroen: 'citroen' };
  for (const [name, slug] of Object.entries(pairs)) assert.equal(findBrand(name)?.slug, slug, name);
  assert.equal(findBrand('nonsense'), undefined);
  assert.ok(brands.length > 400);
});

test('React renders colour and contour', () => {
  const color = renderToStaticMarkup(createElement(CarLogo, { logo: tesla, size: 48 }));
  assert.match(color, /^<svg[^>]*width="48"[^>]*aria-label="Tesla"/);
  assert.match(renderToStaticMarkup(createElement(CarLogo, { logo: volvo, variant: 'mono' })), /fill="currentColor"/);
  assert.throws(() => renderToStaticMarkup(createElement(CarLogo, { logo: { ...tesla, svg: null } })), /no color SVG/);
});

test('React picks the small version up to 48 px', () => {
  const html = (props) => renderToStaticMarkup(createElement(CarLogo, { logo: abarth, ...props }));
  const inner = (svg) => svg.slice(svg.indexOf('>') + 1, -'</svg>'.length);
  assert.notEqual(abarth.small.svg, abarth.svg);
  for (const [variant, kind] of [['color', 'svg'], ['mono', 'mono']]) {
    assert.ok(html({ variant, size: 48 }).includes(inner(abarth.small[kind])));
    assert.ok(html({ variant, size: 49 }).includes(inner(abarth[kind])));
  }
});

test('React Native passes the picked SVG to react-native-svg', async () => {
  const code = await bundle(`export { CarLogo } from 'car-logos/react-native'`);
  const stub = code.replace(/from"react-native-svg"/, 'from"data:text/javascript,export const SvgXml=()=>null"').replace(/from"react"/, 'from"data:text/javascript,export const createElement=(type,props)=>({type,props})"');
  const { CarLogo: Native } = await import(`data:text/javascript,${encodeURIComponent(stub)}`);
  assert.equal(Native({ logo: tesla }).props.xml, tesla.svg);
  const mono = Native({ logo: tesla, variant: 'mono', color: 'red', size: 30 }).props;
  assert.deepEqual([mono.xml, mono.color, mono.width], [tesla.mono, 'red', 30]);
});

test('types accept correct use and reject a missing variant', () => {
  const file = at('test/types.check.tsx');
  execFileSync(at('node_modules/.bin/tsc'), ['--noEmit', '--strict', '--jsx', 'react-jsx', '--module', 'nodenext', '--moduleResolution', 'nodenext', '--target', 'es2022', '--types', 'react', file], { stdio: 'pipe' });
});

test('the font covers every contour', () => {
  const glyphs = JSON.parse(fs.readFileSync(at('dist/font/glyphs.json')));
  assert.deepEqual(Object.keys(glyphs), brands.filter((brand) => brand.mono).map((brand) => brand.slug));
});

test('the CLI copies only what was asked for and subsets the font', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'car-logos-'));
  const run = (...args) => execFileSync(process.execPath, [at('bin/car-logos.js'), ...args, '--out', dir], { stdio: 'pipe' });
  run('add', 'tesla', 'VW', '--variant', 'color,white', '--format', 'svg,webp', '--size', 's');
  assert.deepEqual(fs.readdirSync(dir).sort(), ['tesla-white.svg', 'tesla-white.webp', 'tesla.svg', 'tesla.webp', 'volkswagen-white.svg', 'volkswagen-white.webp', 'volkswagen.svg', 'volkswagen.webp']);
  run('font', 'tesla', 'volvo');
  assert.ok(fs.statSync(path.join(dir, 'car-logos.woff2')).size < 5000);
  assert.throws(() => run('add', 'nonsense'));
  run('add', 'brabus', 'tesla', '--small', '--variant', 'color,black', '--out', dir);
  assert.ok(['brabus-small.svg', 'brabus-small-black.svg', 'tesla-black.svg'].every((file) => fs.existsSync(path.join(dir, file))));
  fs.rmSync(dir, { recursive: true });
});
