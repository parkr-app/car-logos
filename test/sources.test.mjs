import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import sharp from 'sharp';
import { readSmall } from '../scripts/small.mjs';
import { CANVAS, at, colorFile, identifier, monoFile, rasterFile, readBrands, slugify } from '../scripts/shared.mjs';

const brands = readBrands();
const slugs = brands.map(({ slug }) => slug);

test('brands are unique, sorted and named', () => {
  assert.equal(new Set(slugs).size, slugs.length);
  assert.equal(new Set(slugs.map(identifier)).size, slugs.length);
  assert.deepEqual(slugs, [...slugs].sort());
  for (const { slug, name, source } of brands) {
    assert.match(slug, /^[a-z0-9]+(-[a-z0-9]+)*$/);
    assert.equal(slugify(slug), slug);
    assert.ok(name, slug);
    assert.match(source, /^https:\/\//, slug);
  }
});

test('every contour has its own font codepoint', () => {
  const codepoints = brands.map(({ codepoint }) => codepoint).filter(Boolean);
  assert.equal(new Set(codepoints).size, codepoints.length);
  for (const { slug, codepoint } of brands) assert.equal(Boolean(codepoint), fs.existsSync(monoFile(slug)), slug);
});

test('every brand has exactly one colour source and there are no stray files', () => {
  for (const { slug } of brands) assert.notEqual(fs.existsSync(colorFile(slug)), fs.existsSync(rasterFile(slug)), slug);
  for (const dir of ['color', 'mono', 'raster'])
    for (const file of fs.readdirSync(at('logos', dir))) assert.ok(slugs.includes(file.replace(/\.\w+$/, '')), `${dir}/${file}`);
});

test('SVG sources are square vectors that are safe to inline', () => {
  for (const file of [colorFile, monoFile].flatMap((locate) => slugs.map(locate)).filter(fs.existsSync)) {
    const svg = fs.readFileSync(file, 'utf8');
    assert.match(svg, new RegExp(`^<svg[^>]*viewBox="0 0 ${CANVAS} ${CANVAS}"`), file);
    assert.doesNotMatch(svg, /<image|<script|<style|<foreignObject|\son\w+=|href="(?!#)/, file);
  }
});

test('raster sources are square', async () => {
  for (const file of slugs.map(rasterFile).filter(fs.existsSync)) {
    const { width, height } = await sharp(file).metadata();
    assert.deepEqual([width, height], [CANVAS, CANVAS], file);
  }
});

test('small versions belong to brands with a contour', () => {
  for (const slug of Object.keys(readSmall())) assert.ok(fs.existsSync(monoFile(slug)), slug);
});
