export interface CarLogoData {
  slug: string;
  name: string;
  svg: string | null;
  mono: string | null;
  small?: { svg: string | null; mono: string } | null;
}

export interface ColorLogo extends CarLogoData {
  svg: string;
}

export interface MonoLogo extends CarLogoData {
  mono: string;
}
