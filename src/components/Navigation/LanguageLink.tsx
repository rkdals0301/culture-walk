'use client';

import { localizePath, stripLocale } from '@/i18n/locale';
import { useI18n } from '@/i18n/useI18n';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

/** Opens the same page in the other language. Each language has its own root layout, so this is a full page load. */
const LanguageLink = () => {
  const { locale } = useI18n();
  const path = stripLocale(usePathname());
  if (path === '/ops') return null;

  return locale === 'en' ? (
    <Link href={path} hrefLang='ko' lang='ko' prefetch={false} className={CLASS_NAME}>
      한국어
    </Link>
  ) : (
    <Link
      href={localizePath(path, 'en')}
      hrefLang='en'
      lang='en'
      prefetch={false}
      aria-label='English'
      className={CLASS_NAME}
    >
      EN
    </Link>
  );
};

const CLASS_NAME =
  'inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center px-2 text-sm font-extrabold underline-offset-4 hover:underline';

export default LanguageLink;
