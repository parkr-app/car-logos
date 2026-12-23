import brands from './brand-data.js';

const normalize = (value) =>
  value
    .normalize('NFD')
    .replace(/&/g, 'and')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');

let lookup;

const buildLookup = () => {
  const map = new Map();
  for (const brand of brands)
    for (const key of [brand.slug, brand.name, ...brand.aliases]) if (!map.has(normalize(key))) map.set(normalize(key), brand);
  return map;
};

export const findBrand = (name) => {
  lookup ??= buildLookup();
  return lookup.get(normalize(name));
};

export { brands };
