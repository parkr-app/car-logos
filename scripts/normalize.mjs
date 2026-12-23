import sharp from 'sharp';
import { optimize } from 'svgo';
import { CANVAS, CONTENT } from './shared.mjs';
import { alternateWinding } from './winding.mjs';

const PROBE = 1200;
const VISIBLE = 8;
const TOLERANCE = 0.035;

const tidy = (svg, prefix) =>
  optimize(svg, {
    multipass: true,
    floatPrecision: 2,
    plugins: [
      { name: 'preset-default', params: { overrides: { inlineStyles: { onlyMatchedOnce: false } } } },
      'convertStyleToAttrs',
      { name: 'prefixIds', params: { prefix, delim: '-' } },
      { name: 'removeAttrs', params: { attrs: ['class', 'data-.*', 'xml:space'] } },
    ],
  }).data;

const viewBoxOf = (tag) => {
  const box = tag.match(/\bviewBox="([^"]+)"/);
  if (box) return box[1].trim().split(/[\s,]+/).map(Number);
  const side = (name) => Number(tag.match(new RegExp(`\\b${name}="([\\d.]+)`))?.[1]);
  if (!side('width') || !side('height')) throw new Error('The SVG needs a viewBox, or a width and height');
  return [0, 0, side('width'), side('height')];
};

const bounds = (pixels, width, height) => {
  let [left, top, right, bottom] = [width, height, -1, -1];
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      if (pixels[(y * width + x) * 4 + 3] > VISIBLE) {
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
  if (right < 0) throw new Error('The image is empty');
  return { left, top, width: right - left + 1, height: bottom - top + 1 };
};

export const normalizeSvg = async (source, slug) => {
  if (/<image\b|data:image/.test(source)) throw new Error('The SVG contains a bitmap. Use a real vector, or add it as PNG.');
  const svg = tidy(source, slug);
  const root = svg.match(/<svg[^>]*>/)[0];
  const [x, y, width, height] = viewBoxOf(root);
  const probe = svg.replace(
    root,
    `${root.replace(/\s(width|height|viewBox|preserveAspectRatio)="[^"]*"/g, '').slice(0, -1)} viewBox="${x} ${y} ${width} ${height}" width="${PROBE}" height="${PROBE}" preserveAspectRatio="none">`,
  );
  const box = bounds(await sharp(Buffer.from(probe)).ensureAlpha().raw().toBuffer(), PROBE, PROBE);
  const content = {
    x: x + (box.left * width) / PROBE,
    y: y + (box.top * height) / PROBE,
    width: (box.width * width) / PROBE,
    height: (box.height * height) / PROBE,
  };
  const scale = CONTENT / Math.max(content.width, content.height);
  const dx = (CANVAS - content.width * scale) / 2 - content.x * scale;
  const dy = (CANVAS - content.height * scale) / 2 - content.y * scale;
  const attributes = root.slice(4, -1).replace(/\s(width|height|viewBox|xmlns(:\w+)?|version|id|x|y|preserveAspectRatio)="[^"]*"/g, '');
  const inner = svg.slice(svg.indexOf(root) + root.length, svg.lastIndexOf('</svg>'));
  const xlink = inner.includes('xlink:') ? ' xmlns:xlink="http://www.w3.org/1999/xlink"' : '';
  const square = `<svg xmlns="http://www.w3.org/2000/svg"${xlink} viewBox="0 0 ${CANVAS} ${CANVAS}"><g transform="translate(${dx} ${dy}) scale(${scale})"${attributes}>${inner}</g></svg>`;
  return `${tidy(square, slug).replaceAll(`${slug}-${slug}-`, `${slug}-`)}\n`;
};

export const normalizeRaster = async (input) => {
  const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const box = bounds(data, info.width, info.height);
  if (Math.max(box.width, box.height) < 300) throw new Error('The logo is too small, use at least 300 px on the longer side');
  const cropped = await sharp(data, { raw: info }).extract(box).png().toBuffer();
  const logo = await sharp(cropped).resize(CONTENT, CONTENT, { fit: 'inside' }).png().toBuffer();
  return sharp({ create: { width: CANVAS, height: CANVAS, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: logo, gravity: 'centre' }])
    .png({ palette: true, quality: 95, effort: 7 })
    .toBuffer();
};

const alphaOf = (svg) => sharp(Buffer.from(svg)).resize(256, 256).ensureAlpha().extractChannel(3).raw().toBuffer();

export const normalizeMono = async (source, slug) => {
  const svg = await normalizeSvg(source, slug);
  const paths = [...svg.matchAll(/<path\b[^>]*?\sd="([^"]+)"[^>]*>/g)].map((match) => match[1]);
  if (!paths.length || /\stransform=|stroke=|<(circle|rect|ellipse|polygon|use)\b/.test(svg))
    throw new Error('The contour must be plain filled paths. Convert shapes and strokes to paths first.');
  const before = await alphaOf(svg);
  const ink = before.reduce((sum, value) => sum + value, 0);
  let best = { difference: Infinity };
  for (const path of [() => paths.join(' '), () => paths.map(alternateWinding).join(' ')]) {
    const flat = tidy(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CANVAS} ${CANVAS}"><path d="${path()}"/></svg>`, slug);
    const after = await alphaOf(flat);
    const difference = before.reduce((sum, value, i) => sum + Math.abs(value - after[i]), 0) / ink;
    if (difference < best.difference) best = { difference, flat };
  }
  if (best.difference < TOLERANCE) return `${best.flat.replace('<svg ', '<svg fill="currentColor" ')}\n`;
  throw new Error('The contour fills in when flattened. Union the shapes into one path with the nonzero fill rule.');
};
