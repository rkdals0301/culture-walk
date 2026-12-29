'use client';

import { useMemo } from 'react';

import { usePathname } from 'next/navigation';

import { getLocaleFromPathname, getTranslate, localizePath } from './locale';

/** The URL decides the language, so server and client markup always agree. */
export const useI18n = () => {
  const locale = getLocaleFromPathname(usePathname());

  return useMemo(
    () => ({
      locale,
      t: getTranslate(locale),
      href: (path: string) => localizePath(path, locale),
    }),
    [locale]
  );
};
