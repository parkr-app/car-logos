import potrace from 'potrace';
import sharp from 'sharp';

export const RESOLUTION = 1536;
const INK = 128;
const NEAR_WHITE = 222;
const NEAR_BLACK = 45;
const FIXED_THRESHOLDS = { light: NEAR_WHITE, dark: NEAR_BLACK };

const otsu = (values) => {
  const histogram = new Array(256).fill(0);
  for (const value of values) histogram[value]++;
  const sum = histogram.reduce((total, count, level) => total + count * level, 0);
  let below = 0;
  let belowSum = 0;
  let best = { variance: -1, level: 128 };
  for (let level = 0; level < 256; level++) {
    below += histogram[level];
    belowSum += level * histogram[level];
    const above = values.length - below;
    if (!below || !above) continue;
    const variance = below * above * (belowSum / below - (sum - belowSum) / above) ** 2;
    if (variance > best.variance) best = { variance, level };
  }
  const deviation = Math.sqrt(best.variance) / values.length;
  return { threshold: best.level, deviation };
};

const inkMask = (pixels, mode) => {
  const count = pixels.length / 4;
  const luminance = new Uint8Array(count);
  const opaque = [];
  for (let i = 0; i < count; i++) {
    luminance[i] = 0.3 * pixels[i * 4] + 0.59 * pixels[i * 4 + 1] + 0.11 * pixels[i * 4 + 2];
    if (pixels[i * 4 + 3] > INK) opaque.push(luminance[i]);
  }
  const { threshold: middle, deviation } = otsu(opaque);
  const threshold = FIXED_THRESHOLDS[mode] ?? middle;
  const flat = mode === 'silhouette' || (mode === 'auto' && deviation < 22);
  const invert = mode === 'invert';
  const mask = Buffer.alloc(count, 255);
  for (let i = 0; i < count; i++) {
    if (pixels[i * 4 + 3] <= INK) continue;
    if (flat || luminance[i] <= threshold !== invert) mask[i] = 0;
  }
  return mask;
};

export const traceMask = (mask, turdSize = 60) =>
  new Promise((resolve, reject) => {
    const settings = { threshold: INK, turdSize, optTolerance: 0.6, alphaMax: 1.1 };
    potrace.trace(mask, settings, (error, svg) => (error ? reject(error) : resolve(svg)));
  });

export const traceMono = async (input, mode = 'auto') => {
  const pixels = await sharp(input)
    .resize(RESOLUTION, RESOLUTION, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .ensureAlpha()
    .raw()
    .toBuffer();
  const mask = await sharp(inkMask(pixels, mode), { raw: { width: RESOLUTION, height: RESOLUTION, channels: 1 } })
    .median(5)
    .png()
    .toBuffer();
  return traceMask(mask);
};
