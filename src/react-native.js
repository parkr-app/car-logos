import { createElement } from 'react';
import { SvgXml } from 'react-native-svg';

export function CarLogo({ logo, size = 24, variant = 'color', color = '#000', title = logo.name, ...rest }) {
  const mono = variant === 'mono';
  const svg = mono ? logo.mono : logo.svg;
  if (!svg) throw new Error(`${logo.name} has no ${variant} SVG. Use the other variant, or its PNG or WebP file.`);
  return createElement(SvgXml, {
    width: size,
    height: size,
    accessibilityRole: 'image',
    accessibilityLabel: title,
    ...(mono ? { color } : {}),
    ...rest,
    xml: svg,
  });
}
