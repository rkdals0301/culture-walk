import MapResourceHints from '@/components/Map/MapResourceHints';
import MapShell from '@/components/Map/MapShell';
import { type Locale, getTranslate } from '@/i18n/locale';
import { createLanguageAlternates, createPageSocialMetadata } from '@/utils/siteMetadata';

import type { Metadata } from 'next';

export const createMapMetadata = (locale: Locale): Metadata => {
  const t = getTranslate(locale);
  const title = t('전국 문화행사 지도 | 문화산책', 'Map of events in Korea | CultureWalk');
  const description = t(
    '전국의 축제·공연·전시·체험 정보를 지도에서 탐색하고, 지역별 일정과 장소를 빠르게 확인하세요.',
    'See festivals, performances and exhibitions near you or anywhere in Korea on a map.'
  );

  return {
    title: { absolute: title },
    description,
    alternates: createLanguageAlternates('/map', locale),
    ...createPageSocialMetadata({
      title,
      description,
      path: '/map',
      imageAlt: t('문화산책 - 전국 문화행사 지도', 'CultureWalk - map of events in Korea'),
      locale,
    }),
  };
};

const MapPage = (_props: { locale: Locale }) => {
  return (
    <>
      <MapResourceHints />
      <MapShell />
    </>
  );
};

export default MapPage;
