export type Locale = 'ko' | 'en';

export const DEFAULT_LOCALE: Locale = 'ko';
const ENGLISH_PREFIX = '/en';

/** Korean URLs carry no prefix; everything under /en is English. */
export const getLocaleFromPathname = (pathname?: string | null): Locale =>
  pathname === ENGLISH_PREFIX || pathname?.startsWith(`${ENGLISH_PREFIX}/`) ? 'en' : DEFAULT_LOCALE;

export const stripLocale = (pathname?: string | null) => {
  const path = pathname || '/';
  return getLocaleFromPathname(path) === 'en' ? path.slice(ENGLISH_PREFIX.length) || '/' : path;
};

/** Turns an unprefixed path such as `/map?q=1` into the path for the locale. */
export const localizePath = (path: string, locale: Locale) => {
  if (locale === DEFAULT_LOCALE) return path;
  return path === '/' ? ENGLISH_PREFIX : `${ENGLISH_PREFIX}${path.replace(/^\/(?=[?#])/, '')}`;
};

export type Translate = (korean: string, english: string) => string;

const pickKorean: Translate = korean => korean;
const pickEnglish: Translate = (_korean, english) => english;

/** Both languages sit next to each other at the place they are used. */
export const getTranslate = (locale: Locale): Translate => (locale === 'en' ? pickEnglish : pickKorean);
