import { type Locale, localizePath } from '@/i18n/locale';

import type { Metadata } from 'next';

const configuredSiteUrl = process.env.SITE_URL || process.env.APP_BASE_URL || 'https://culturewalk.gangmin.dev';

export const SITE_URL = configuredSiteUrl.replace(/\/+$/, '');
export const SITE_NAME = '문화산책';
export const SITE_NAME_EN = 'CultureWalk';
export const getSiteName = (locale: Locale) => (locale === 'en' ? SITE_NAME_EN : SITE_NAME);
export const BRAND_ASSET_VERSION = '20260910-1';
export const OG_IMAGE_VERSION = BRAND_ASSET_VERSION;
export const OG_IMAGE_URL = `${SITE_URL}/assets/images/og-image.png?v=${OG_IMAGE_VERSION}`;
export const SEARCH_THUMBNAIL_URL = `${SITE_URL}/assets/images/search-thumbnail.png?v=${OG_IMAGE_VERSION}`;

interface PageSocialMetadataOptions {
  title: string;
  description: string;
  path: string;
  imageAlt: string;
  locale?: Locale;
}

/** Links a page to its counterpart so search engines show each visitor the right language. */
export const createLanguageAlternates = (path: string, locale: Locale): Metadata['alternates'] => ({
  canonical: localizePath(path, locale),
  languages: {
    ko: path,
    en: localizePath(path, 'en'),
    'x-default': path,
  },
});

export const createPageSocialMetadata = ({
  title,
  description,
  path,
  imageAlt,
  locale = 'ko',
}: PageSocialMetadataOptions): Pick<Metadata, 'openGraph' | 'twitter'> => ({
  openGraph: {
    type: 'website',
    locale: locale === 'en' ? 'en_US' : 'ko_KR',
    url: localizePath(path, locale),
    title,
    description,
    siteName: getSiteName(locale),
    images: [
      {
        url: OG_IMAGE_URL,
        width: 1200,
        height: 630,
        alt: imageAlt,
        type: 'image/png',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title,
    description,
    images: [
      {
        url: OG_IMAGE_URL,
        alt: imageAlt,
      },
    ],
  },
});
