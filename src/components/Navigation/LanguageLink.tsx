'use client';

import { localizePath, stripLocale } from '@/i18n/locale';
import { useI18n } from '@/i18n/useI18n';

import type { MouseEvent } from 'react';

import { usePathname } from 'next/navigation';

/** Map filters and camera live in the query. Reading it on click keeps static pages static. */
const keepQuery = (event: MouseEvent<HTMLAnchorElement>) => {
  event.currentTarget.search = window.location.search;
};

/**
 * Opens the same page in the other language. Each language has its own root layout,
 * so this is always a full page load and needs no client-side link.
 */
const LanguageLink = () => {
  const { locale } = useI18n();
  const path = stripLocale(usePathname());
  if (path === '/ops') return null;

  return locale === 'en' ? (
    <a href={path} hrefLang='ko' lang='ko' onClick={keepQuery} className={CLASS_NAME}>
      한국어
    </a>
  ) : (
    <a
      href={localizePath(path, 'en')}
      hrefLang='en'
      lang='en'
      aria-label='English'
      onClick={keepQuery}
      className={CLASS_NAME}
    >
      EN
    </a>
  );
};

const CLASS_NAME =
  'inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center px-2 text-sm font-extrabold underline-offset-4 hover:underline';

export default LanguageLink;
