import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import sharp from 'sharp';
import { readSmall } from '../scripts/small.mjs';
import { DIST, SIZES, eachParallel, monoFile, readBrands } from '../scripts/shared.mjs';

const smallSlugs = Object.keys(readSmall());
const files = [
  ...readBrands().flatMap(({ slug, codepoint }) => (codepoint ? [slug, `${slug}-black`, `${slug}-white`] : [slug])),
  ...smallSlugs.flatMap((slug) => ['small', 'small-black', 'small-white'].map((variant) => `${slug}-${variant}`)),
];

for (const format of ['png', 'webp'])
  for (const [size, px] of Object.entries(SIZES))
    test(`${format}/${size} is ${px}x${px} for every logo`, async () => {
      await eachParallel(files, async (name) => {
        const { width, height, hasAlpha } = await sharp(path.join(DIST, format, size, `${name}.${format}`)).metadata();
        assert.deepEqual([width, height, hasAlpha], [px, px, true], name);
      });
    });

test('contours are only black or only white', async () => {
  await eachParallel(['tesla', 'volvo', 'toyota', 'caterham'], async (slug) => {
    for (const [tone, level] of [['black', 0], ['white', 255]]) {
      const pixels = await sharp(path.join(DIST, 'png/l', `${slug}-${tone}.png`)).ensureAlpha().raw().toBuffer();
      let ink = 0;
      for (let i = 0; i < pixels.length; i += 4)
        if (pixels[i + 3] > 200) {
          ink++;
          assert.ok(Math.abs(pixels[i] - level) < 4, `${slug}-${tone}`);
        }
      assert.ok(ink > 1000, slug);
    }
  });
});

test('holes inside contours stay open', async () => {
  const overlapsOnPurpose = ['daimler', 'dodge'];
  const alpha = (svg) => sharp(Buffer.from(svg)).ensureAlpha().extractChannel(3).raw().toBuffer();
  const slugs = readBrands().filter(({ slug, codepoint }) => codepoint && !overlapsOnPurpose.includes(slug)).map(({ slug }) => slug);
  await eachParallel(slugs, async (slug) => {
    const svg = fs.readFileSync(monoFile(slug), 'utf8');
    const [drawn, open] = await Promise.all([alpha(svg), alpha(svg.replaceAll('<path', '<path fill-rule="evenodd"'))]);
    const filled = drawn.reduce((sum, value, i) => sum + (Math.abs(value - open[i]) > 128), 0);
    assert.ok(filled <= 25, `${slug} has ${filled} filled pixels`);
  });
});

test('small versions lose less of the drawing at 32 px than the full logo', async () => {
  const loss = async (file) => {
    const full = await sharp(path.join(DIST, 'png/l', file)).resize(256, 256).flatten({ background: '#fff' }).png().toBuffer();
    const shrunk = await sharp(full).resize(32, 32).png().toBuffer();
    const [before, after] = await Promise.all([full, shrunk].map((image) => sharp(image).resize(256, 256).extractChannel(0).raw().toBuffer()));
    const ink = before.reduce((sum, value) => sum + (value < 245), 0);
    return before.reduce((sum, value, i) => sum + Math.abs(value - after[i]), 0) / ink;
  };
  await eachParallel(smallSlugs, async (slug) => {
    const [full, small] = await Promise.all([loss(`${slug}-black.png`), loss(`${slug}-small-black.png`)]);
    assert.ok(small <= full + 1, `${slug} loses ${small.toFixed(1)}, the full logo ${full.toFixed(1)}`);
  });
});
