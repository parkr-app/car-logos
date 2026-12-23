import { createElement } from 'react';

const SMALL_UP_TO = 48;
const inner = (svg) => svg.slice(svg.indexOf('>') + 1, svg.lastIndexOf('</svg>'));

export function CarLogo({ logo, size = 24, variant = 'color', title = logo.name, ...rest }) {
  const mono = variant === 'mono';
  const kind = mono ? 'mono' : 'svg';
  const svg = (size <= SMALL_UP_TO && logo.small?.[kind]) || logo[kind];
  if (!svg) throw new Error(`${logo.name} has no ${variant} SVG. Use the other variant, or its PNG or WebP file.`);
  return createElement('svg', {
    xmlns: 'http://www.w3.org/2000/svg',
    viewBox: '0 0 512 512',
    width: size,
    height: size,
    role: 'img',
    'aria-label': title,
    ...(mono ? { fill: 'currentColor' } : {}),
    ...rest,
    dangerouslySetInnerHTML: { __html: inner(svg) },
  });
}
