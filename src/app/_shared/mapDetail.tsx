import MapDetailSheetClient from '@/components/Map/MapDetailSheetClient';
import MapShell from '@/components/Map/MapShell';
import type { Locale } from '@/i18n/locale';
import { getWorkerEnv } from '@/server/cloudflare';
import {
  createCultureDetailMetadata,
  createCultureEventStructuredData,
  createMissingCultureMetadata,
  createUnavailableCultureMetadata,
  getFormattedCultureDetailLookupById,
  parseCultureId,
} from '@/server/cultureDetailSeo';
import { serializeJsonLd } from '@/utils/jsonLd';

import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

interface DetailPageProps {
  id: string;
  locale: Locale;
}

export const createMapDetailMetadata = async (id: string, locale: Locale): Promise<Metadata> => {
  const numericId = parseCultureId(id);
  if (numericId === null) return createMissingCultureMetadata(null, locale);

  const lookup = await getFormattedCultureDetailLookupById(numericId, locale);
  if (lookup.status === 'unavailable') return createUnavailableCultureMetadata(numericId, locale);
  if (lookup.status === 'not-found') return createMissingCultureMetadata(numericId, locale);

  return {
    ...createCultureDetailMetadata(lookup.culture, locale, lookup.hasEnglish),
    robots: { index: false, follow: true },
  };
};

const MapDetailPage = async ({ id, locale }: DetailPageProps) => {
  const numericId = parseCultureId(id);
  if (numericId === null) notFound();

  const lookup = await getFormattedCultureDetailLookupById(numericId, locale);
  if (lookup.status === 'unavailable') throw new Error('Culture detail is temporarily unavailable');
  if (lookup.status === 'not-found') notFound();
  const culture = lookup.culture;
  const env = await getWorkerEnv();

  return (
    <>
      <script
        id='event-structured-data'
        type='application/ld+json'
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(createCultureEventStructuredData(culture, undefined, locale)),
        }}
      />
      <MapShell kakaoMapAppKey={env.KAKAO_MAP_APP_KEY}>
        <MapDetailSheetClient initialCulture={culture} />
      </MapShell>
    </>
  );
};

export default MapDetailPage;
