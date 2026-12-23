import fs from 'node:fs';
import path from 'node:path';
import { DIST, REPO_URL, SITE, SITE_URL, SIZES, at, identifier } from './shared.mjs';

const brands = JSON.parse(fs.readFileSync(path.join(DIST, 'brands.json'), 'utf8'));
const contours = brands.filter((brand) => brand.mono).length;
const DEFAULT_SIZE = 192;
const COMMON_SIZES = [16, 24, 32, 48, 64, 128, 192, 256, 512];
const escape = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const outbound = (host, content) => `https://${host}/?utm_source=car-logos&amp;utm_content=${content}`;

const page = ({ title, description, canonical, root, body, image }) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)}</title>
<meta name="description" content="${escape(description)}">
<link rel="canonical" href="${SITE_URL}${canonical}">
<meta property="og:title" content="${escape(title)}">
<meta property="og:description" content="${escape(description)}">
<meta property="og:url" content="${SITE_URL}${canonical}">
<meta property="og:image" content="${SITE_URL}${image}">
<link rel="icon" href="${root}icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="${root}style.css">
<script src="${root}app.js" type="module"></script>
</head>
<body>
<div class="wrap">
<header class="top"><a class="brand" href="${root}">car-logos</a><nav><a href="${REPO_URL}#readme">Docs</a><a href="${REPO_URL}/blob/main/CONTRIBUTING.md">Add a logo</a><a href="${REPO_URL}">GitHub</a></nav></header>
<main>
${body}
</main>
<footer>
<p>Made by <a href="${outbound('alpr.parkr.app', 'footer')}">Parkr</a>. Code is MIT licensed. The logos are trademarks of their owners, shown for identification only. Using them does not imply endorsement. <a href="${REPO_URL}/issues/new?template=removal.yml">Request a change or removal</a>.</p>
</footer>
</div>
</body>
</html>
`;

const promo = (content) => `<section class="promo" aria-label="Scanner SDKs by Parkr">
<a href="${outbound('vin.parkr.app', content)}"><strong>VIN scanner SDK</strong><span>Scan a VIN with the camera, get the make, then show its logo. Runs on the device.</span></a>
<a href="${outbound('alpr.parkr.app', content)}"><strong>License plate scanner SDK</strong><span>Read plates from 65 countries on iOS and Android, fully offline.</span></a>
</section>`;

const TOKENS = /(?<string>"[^"]*"|'[^']*')|(?<tag><\/?[A-Za-z]\w*|\/?>)|(?<keyword>\b(?:import|from|npx)\b)|(?<attr>[\w-]+(?==))|(?<number>(?<=\{)\d+(?=\}))/g;

const roleOf = (value) => {
  if (value.replaceAll('"', '') === String(DEFAULT_SIZE)) return ' data-role="size"';
  return value.startsWith(`"${SITE_URL}`) ? ' data-role="url"' : '';
};

const highlight = (text) => {
  let end = 0;
  let html = '';
  for (const match of text.matchAll(TOKENS)) {
    const [kind, value] = Object.entries(match.groups).find(([, group]) => group !== undefined);
    html += `${escape(text.slice(end, match.index))}<span class="t-${kind}"${roleOf(value)}>${escape(value)}</span>`;
    end = match.index + value.length;
  }
  return html + escape(text.slice(end));
};

const code = (text) => `<div class="code"><pre><code>${highlight(text)}</code></pre><button type="button">Copy</button></div>`;

const tile = ({ slug, name, aliases, mono }) =>
  `<a class="tile" href="brands/${slug}/" data-slug="${slug}" data-search="${escape([name, slug, ...aliases].join(' '))}"${mono ? ' data-mono' : ''}><img src="webp/m/${slug}.webp" width="84" height="84" loading="lazy" alt="${escape(name)} logo"><span>${escape(name)}</span></a>`;

const home = page({
  title: `Car logos: ${brands.length} car brand logos as SVG, PNG, WebP and font`,
  description: `Free library of ${brands.length} square car brand logos in colour and black and white. Direct URLs, npm package for JavaScript, React and React Native.`,
  canonical: '',
  root: './',
  image: 'png/l/tesla.png',
  body: `<h1>${brands.length} car logos,<br>all the same square</h1>
<p class="lead">Colour and black and white contours, as SVG, PNG, WebP and an icon font. Link to them directly or import only the brands you need.</p>
<div class="tools">
<input type="search" placeholder="Search Tesla, Volvo, VW" aria-label="Search car brands">
<div class="toggle" role="group" aria-label="Variant"><button type="button" value="color" aria-pressed="true">Colour</button><button type="button" value="black" aria-pressed="false">Black</button><button type="button" value="white" aria-pressed="false">White</button></div>
</div>
<p class="count" aria-live="polite">${brands.length} logos</p>
<p class="missing" hidden>That brand is missing. <a href="${REPO_URL}/issues/new?template=missing-brand.yml">Request it</a> or <a href="${REPO_URL}/blob/main/CONTRIBUTING.md">add it yourself</a>.</p>
<div class="grid" data-variant="color">
${brands.map(tile).join('\n')}
</div>
${promo('home')}`,
});

const brandPage = (brand) => {
  const { slug, name, svg, mono, small, aliases } = brand;
  const tones = [['Colour', slug, 'color'], ...(mono ? [['Black', `${slug}-black`, 'black'], ['White', `${slug}-white`, 'white']] : [])];
  const hasSvg = (file) => fs.existsSync(path.join(DIST, 'svg', `${file}.svg`));
  const smallFile = (file) => file.replace(slug, `${slug}-small`);
  const downloads = small ? [...tones, ...tones.map(([label, file, tone]) => [`${label}, small`, smallFile(file), tone])] : tones;
  const row = ([label, file]) => {
    const links = [
      ...(hasSvg(file) ? [`<a href="../../svg/${file}.svg">SVG</a>`] : []),
      ...['png', 'webp'].flatMap((format) => Object.entries(SIZES).map(([size, px]) => `<a href="../../${format}/${size}/${file}.${format}">${format.toUpperCase()} ${px}</a>`)),
    ];
    return `<tr><th scope="row">${label}</th><td>${links.join('')}</td></tr>`;
  };
  const url = `${SITE_URL}${svg ? `svg/${slug}.svg` : `webp/l/${slug}.webp`}`;
  const id = identifier(slug);
  const component = svg || mono ? `<h2>React and React Native</h2>${code(`import { CarLogo } from 'car-logos/react';\nimport { ${id} } from 'car-logos/logos/${slug}';\n\n<CarLogo logo={${id}} size={${DEFAULT_SIZE}}${svg ? '' : ' variant="mono"'} />`)}` : '';
  const formats = svg ? 'SVG, PNG and WebP' : 'PNG and WebP';
  return page({
    title: `${name} logo: ${formats}${mono ? ', colour and black and white' : ''}`,
    description: `Download the ${name} logo as square, transparent ${formats}${mono ? ', in colour, black or white' : ''}. Direct URLs and code for JavaScript, React and React Native.`,
    canonical: `brands/${slug}/`,
    root: '../../',
    image: `png/l/${slug}.png`,
    body: `<h1>${escape(name)} logo</h1>
<p class="lead">Square, transparent ${formats}.${aliases.length ? ` Also found as ${escape(aliases.join(', '))}.` : ''}</p>
<div class="sizer" hidden>
<label for="size">Size</label>
<input id="size" type="range" min="16" max="512" step="8" value="${DEFAULT_SIZE}">
<output for="size">${DEFAULT_SIZE} px</output>
<div class="toggle" role="group" aria-label="Common sizes">${COMMON_SIZES.map((px) => `<button type="button" value="${px}" aria-pressed="${px === DEFAULT_SIZE}">${px}</button>`).join('')}</div>
</div>
<div class="previews">${tones.map(([label, file, tone]) => `<div class="preview ${tone}"><div class="stage"><img src="../../webp/l/${file}.webp" width="${DEFAULT_SIZE}" height="${DEFAULT_SIZE}" data-file="${file}"${hasSvg(file) ? ' data-svg' : ''}${small ? ` data-small="${smallFile(file)}"${hasSvg(smallFile(file)) ? ' data-small-svg' : ''}` : ''} alt="${escape(name)} logo, ${label.toLowerCase()}"></div><p>${label}</p><button type="button" class="save" hidden>Download PNG</button></div>`).join('')}</div>
${small ? '<p class="note">This logo has a simplified version for 48 px and below, with less detail so it stays clear.</p>\n' : ''}<h2>Download</h2>
<div class="scroll"><table>${downloads.map(row).join('')}</table></div>
<h2>Direct URL</h2>
${code(`<img src="${url}" width="${DEFAULT_SIZE}" height="${DEFAULT_SIZE}" alt="${name}">`)}
${component}
<h2>Copy into your project</h2>
${code(`npx car-logos add ${slug}`)}
${mono ? `<h2>Icon font</h2>${code(`<i class="cl cl-${slug}"></i>`)}` : ''}
${promo('brand')}
<p><a href="../../">All ${brands.length} logos</a></p>`,
  });
};

const write = (file, content) => {
  fs.mkdirSync(path.dirname(path.join(SITE, file)), { recursive: true });
  fs.writeFileSync(path.join(SITE, file), content);
};

fs.rmSync(SITE, { recursive: true, force: true });
fs.mkdirSync(SITE);
for (const item of ['svg', 'png', 'webp', 'font', 'brands.json']) fs.cpSync(path.join(DIST, item), path.join(SITE, item), { recursive: true });
fs.cpSync(at('site'), SITE, { recursive: true });
write('index.html', home);
for (const brand of brands) write(`brands/${brand.slug}/index.html`, brandPage(brand));
write('.nojekyll', '');
const urls = ['', ...brands.map(({ slug }) => `brands/${slug}/`)].map((url) => `<url><loc>${SITE_URL}${url}</loc></url>`);
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join('')}</urlset>\n`);
console.log(`Site ready: ${brands.length} brand pages, ${contours} with contours`);
