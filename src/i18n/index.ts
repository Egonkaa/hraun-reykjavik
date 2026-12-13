import { en, type Dict } from './en';

// Register new dictionaries here, e.g. `import { is } from './is';` then add `is`.
// Each dictionary must satisfy the Dict type, so a missing key fails the build.
export const dictionaries: Record<string, Dict> = { en };
export const defaultLocale = 'en';

export function t(locale: string | undefined): Dict {
  return dictionaries[locale ?? defaultLocale] ?? dictionaries[defaultLocale];
}

export function formatIsk(n: number, locale = 'en') {
  return new Intl.NumberFormat(locale === 'en' ? 'en-GB' : locale, { maximumFractionDigits: 0 }).format(n) + ' ISK';
}
export function formatEur(n: number, locale = 'en') {
  return new Intl.NumberFormat(locale === 'en' ? 'en-GB' : locale, { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n);
}
