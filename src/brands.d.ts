import type { BrandSlug } from './slugs.js';

export type { BrandSlug };

export interface Brand {
  slug: BrandSlug;
  name: string;
  aliases: string[];
  country: string | null;
  founded: number | null;
  wikidataId: string | null;
  nhtsaMakeId: number | null;
  codepoint: string | null;
  svg: boolean;
  mono: boolean;
  small: boolean;
}

export declare const brands: Brand[];
export declare function findBrand(name: string): Brand | undefined;
