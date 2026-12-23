import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import sharp from 'sharp';
import { DIST, SIZES, eachParallel, monoFile, readBrands } from '../scripts/shared.mjs';

const files = readBrands().flatMap(({ slug, codepoint }) => (codepoint ? [slug, `${slug}-black`, `${slug}-white`] : [slug]));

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
