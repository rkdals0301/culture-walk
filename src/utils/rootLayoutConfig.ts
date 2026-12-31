import { type Locale, getTranslate, localizePath } from '@/i18n/locale';
import { BRAND_ASSET_VERSION, OG_IMAGE_URL, SEARCH_THUMBNAIL_URL, SITE_URL, getSiteName } from '@/utils/siteMetadata';

import type { Metadata, Viewport } from 'next';

const GOOGLE_SITE_VERIFICATION = process.env.GOOGLE_SITE_VERIFICATION || '66miDIhrDH8lCNzTkOQ4cJCs6iyOiVAdPxrF-ZoOEKo';
const NAVER_SITE_VERIFICATION = process.env.NAVER_SITE_VERIFICATION || 'a33276bf6f5a8e13bf6f4009af7828cbaa3cdbb1';

export const ADSENSE_CLIENT_ID = process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID;
export const GA_MEASUREMENT_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;

export const createWebsiteStructuredData = (locale: Locale) => {
  const t = getTranslate(locale);
  const siteName = getSiteName(locale);
  // The Korean graph keeps its original ids, so what is already indexed stays the same.
  const pageUrl = locale === 'en' ? `${SITE_URL}${localizePath('/', locale)}` : SITE_URL;
  const language = t('ko-KR', 'en-US');

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${pageUrl}/#website`,
        name: siteName,
        url: pageUrl,
        inLanguage: language,
        description: t(
          '전국 문화행사 지도를 통해 지역별 축제와 행사 정보를 한눈에 확인할 수 있는 서비스',
          'Find festivals and cultural events across Korea on a map'
        ),
        image: { '@id': `${SITE_URL}/#primaryimage` },
        publisher: { '@id': `${SITE_URL}/#organization` },
      },
      {
        '@type': 'Organization',
        '@id': `${SITE_URL}/#organization`,
        name: siteName,
        url: SITE_URL,
        logo: `${SITE_URL}/assets/images/logo-128.png`,
        description: t(
          '전국의 축제, 공연, 전시, 체험 행사를 지도에서 찾는 문화행사 탐색 서비스',
          'A map of festivals, performances, exhibitions and classes across Korea'
        ),
        areaServed: {
          '@type': 'Country',
          name: t('대한민국', 'South Korea'),
        },
      },
      {
        '@type': 'ImageObject',
        '@id': `${SITE_URL}/#primaryimage`,
        url: OG_IMAGE_URL,
        contentUrl: OG_IMAGE_URL,
        thumbnailUrl: SEARCH_THUMBNAIL_URL,
        width: 1200,
        height: 630,
        caption: t('문화산책 전국 문화행사 지도', 'CultureWalk map of events in Korea'),
        inLanguage: language,
      },
    ],
  };
};

export const createRootMetadata = (locale: Locale): Metadata => {
  const t = getTranslate(locale);
  const siteName = getSiteName(locale);

  return {
    metadataBase: new URL(SITE_URL),
    applicationName: siteName,
    referrer: 'strict-origin-when-cross-origin',
    formatDetection: {
      email: false,
      address: false,
      telephone: false,
    },
    title: {
      default: siteName,
      template: `%s | ${siteName}`,
    },
    icons: {
      icon: [
        { url: `/favicon.svg?v=${BRAND_ASSET_VERSION}`, type: 'image/svg+xml', sizes: 'any' },
        { url: `/favicon-16x16.png?v=${BRAND_ASSET_VERSION}`, type: 'image/png', sizes: '16x16' },
        { url: `/favicon-32x32.png?v=${BRAND_ASSET_VERSION}`, type: 'image/png', sizes: '32x32' },
        { url: `/favicon-48x48.png?v=${BRAND_ASSET_VERSION}`, type: 'image/png', sizes: '48x48' },
        { url: `/favicon.ico?v=${BRAND_ASSET_VERSION}`, sizes: 'any' },
      ],
      shortcut: `/favicon.ico?v=${BRAND_ASSET_VERSION}`,
      apple: [{ url: `/apple-touch-icon-180x180.png?v=${BRAND_ASSET_VERSION}`, type: 'image/png', sizes: '180x180' }],
    },
    description: t(
      '전국 문화행사 지도를 통해 지역별 축제와 행사 정보를 한눈에 확인하세요. 매일 갱신되는 행사 정보를 지도에서 직접 찾아보세요.',
      'Find festivals, performances and exhibitions across Korea on a map, updated every day.'
    ),
    keywords: t(
      '전국 문화행사, 전국 축제, 지역 축제, 국내 행사, 문화 행사, 공연, 전시, 체험, 문화 지도, 여행 행사',
      'Korea festivals, events in Korea, Korean festival calendar, things to do in Korea, Seoul events, exhibitions, performances'
    ),
    category: 'travel',
    verification: {
      google: GOOGLE_SITE_VERIFICATION,
      other: {
        'naver-site-verification': NAVER_SITE_VERIFICATION,
      },
    },
    other: ADSENSE_CLIENT_ID
      ? {
          'google-adsense-account': ADSENSE_CLIENT_ID,
        }
      : undefined,
    openGraph: {
      type: 'website',
      locale: t('ko_KR', 'en_US'),
      url: `${SITE_URL}${localizePath('/', locale).replace(/\/$/, '')}`,
      title: siteName,
      description: t(
        '전국의 축제·공연·전시·체험 정보를 지도에서 탐색하고 상세 정보를 확인하세요.',
        'Explore festivals, performances, exhibitions and classes in Korea on a map.'
      ),
      siteName: siteName,
      images: [
        {
          url: OG_IMAGE_URL,
          width: 1200,
          height: 630,
          alt: t('문화산책 - 전국 문화행사 지도', 'CultureWalk - map of events in Korea'),
          type: 'image/png',
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: siteName,
      description: t(
        '전국 문화행사 지도를 통해 지역별 축제와 행사 정보를 한눈에 확인하세요. 매일 갱신되는 행사 정보를 지도에서 직접 찾아보세요.',
        'Find festivals, performances and exhibitions across Korea on a map, updated every day.'
      ),
      images: [
        {
          url: OG_IMAGE_URL,
          width: 1200,
          height: 630,
          alt: t('문화산책 - 전국 문화행사 지도', 'CultureWalk - map of events in Korea'),
          type: 'image/png',
        },
      ],
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        'max-image-preview': 'large',
        'max-snippet': -1,
        'max-video-preview': -1,
      },
    },
  };
};

export const rootViewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  interactiveWidget: 'resizes-content',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#fcfaf6' },
    { media: '(prefers-color-scheme: dark)', color: '#0f1015' },
  ],
  colorScheme: 'light dark',
};
