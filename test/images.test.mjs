import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import sharp from 'sharp';
import { DIST, SIZES, eachParallel, readBrands } from '../scripts/shared.mjs';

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
