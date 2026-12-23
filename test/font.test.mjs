import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import opentype from 'opentype.js';
import sharp from 'sharp';
import { at, eachParallel, monoFile } from '../scripts/shared.mjs';

const PX = 128;
const TOLERANCE = 0.08;

const alpha = (svg) => sharp(Buffer.from(svg)).resize(PX, PX).ensureAlpha().extractChannel(3).raw().toBuffer();

test('every glyph looks like its contour', async () => {
  const file = fs.readFileSync(at('dist/font/car-logos.ttf'));
  const font = opentype.parse(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));
  const glyphs = JSON.parse(fs.readFileSync(at('dist/font/glyphs.json')));
  const wrong = [];
  await eachParallel(Object.entries(glyphs), async ([slug, codepoint]) => {
    const glyph = font.charToGlyph(String.fromCodePoint(codepoint));
    const size = font.unitsPerEm;
    const d = glyph.getPath(0, font.ascender, size).toPathData(2);
    const [actual, expected] = await Promise.all([
      alpha(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}"><path d="${d}"/></svg>`),
      alpha(fs.readFileSync(monoFile(slug), 'utf8')),
    ]);
    const ink = expected.reduce((sum, value) => sum + value, 0);
    const difference = expected.reduce((sum, value, i) => sum + Math.abs(value - actual[i]), 0) / ink;
    if (difference > TOLERANCE) wrong.push(`${slug} ${difference.toFixed(3)}`);
  });
  assert.deepEqual(wrong.sort(), []);
});
