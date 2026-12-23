import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import svg2ttf from 'svg2ttf';
import { SVGIcons2SVGFontStream } from 'svgicons2svgfont';
import wawoff2 from 'wawoff2';
import { monoFile } from './shared.mjs';
import { explicitStarts } from './winding.mjs';

const glyphSource = (slug) => fs.readFileSync(monoFile(slug), 'utf8').replace(/ d="([^"]+)"/g, (_, path) => ` d="${explicitStarts(path)}"`);

const svgFont = (brands) =>
  new Promise((resolve, reject) => {
    const chunks = [];
    const stream = new SVGIcons2SVGFontStream({
      fontName: 'CarLogos',
      fontHeight: 1024,
      descent: 128,
      normalize: true,
      fixedWidth: true,
      log: () => {},
    });
    stream.on('data', (chunk) => chunks.push(chunk));
    stream.on('end', () => resolve(Buffer.concat(chunks.map((chunk) => Buffer.from(chunk))).toString()));
    stream.on('error', reject);
    for (const { slug, codepoint } of brands) {
      const glyph = Readable.from([Buffer.from(glyphSource(slug))], { objectMode: false });
      glyph.metadata = { name: slug, unicode: [String.fromCodePoint(parseInt(codepoint, 16))] };
      stream.write(glyph);
    }
    stream.end();
  });

const css = (brands) => `@font-face {
  font-family: "CarLogos";
  src: url("./car-logos.woff2") format("woff2"), url("./car-logos.ttf") format("truetype");
  font-display: block;
}
.cl {
  font-family: "CarLogos";
  font-style: normal;
  font-weight: 400;
  line-height: 1;
  display: inline-block;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}
${brands.map(({ slug, codepoint }) => `.cl-${slug}::before { content: "\\${codepoint}"; }`).join('\n')}
`;

export const buildFont = async (brands, dir) => {
  const ttf = Buffer.from(svg2ttf(await svgFont(brands), { ts: 0, url: 'https://github.com/parkr-app/car-logos' }).buffer);
  const glyphs = Object.fromEntries(brands.map(({ slug, codepoint }) => [slug, parseInt(codepoint, 16)]));
  fs.writeFileSync(path.join(dir, 'car-logos.ttf'), ttf);
  fs.writeFileSync(path.join(dir, 'car-logos.woff2'), await wawoff2.compress(ttf));
  fs.writeFileSync(path.join(dir, 'car-logos.css'), css(brands));
  fs.writeFileSync(path.join(dir, 'glyphs.json'), `${JSON.stringify(glyphs, null, 2)}\n`);
};
