import { fisker, tesla, type ColorLogo, type MonoLogo } from 'car-logos';
import { brands, findBrand, type BrandSlug } from 'car-logos/brands';
import volvo from 'car-logos/logos/volvo';
import { CarLogo } from 'car-logos/react';

export const slug: BrandSlug = 'tesla';
export const found: string | undefined = findBrand('VW')?.name;
export const total: number = brands.length;
export const valid = [
  <CarLogo key="a" logo={tesla} size={48} />,
  <CarLogo key="b" logo={volvo} variant="mono" className="logo" />,
  <CarLogo key="c" logo={fisker} variant="mono" />,
];
export const fiskerHasColorSvg: typeof fisker extends ColorLogo ? true : false = false;
export const fiskerHasContour: typeof fisker extends MonoLogo ? true : false = true;
