import CultureDetailView from '@/components/CultureDetail/CultureDetailView';
import type { Locale } from '@/i18n/locale';
import {
  createCultureEventStructuredData,
  createCultureDetailMetadata as createFoundCultureMetadata,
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

export const createCultureDetailMetadata = async (id: string, locale: Locale): Promise<Metadata> => {
  const numericId = parseCultureId(id);
  if (numericId === null) return createMissingCultureMetadata(null, locale);

  const lookup = await getFormattedCultureDetailLookupById(numericId, locale);
  if (lookup.status === 'unavailable') return createUnavailableCultureMetadata(numericId, locale);
  return lookup.status === 'found'
    ? createFoundCultureMetadata(lookup.culture, locale, lookup.hasEnglish)
    : createMissingCultureMetadata(numericId, locale);
};

export default async function CultureDetailPage({ id, locale }: DetailPageProps) {
  const numericId = parseCultureId(id);
  if (numericId === null) notFound();

  const lookup = await getFormattedCultureDetailLookupById(numericId, locale);
  if (lookup.status === 'unavailable') throw new Error('Culture detail is temporarily unavailable');
  if (lookup.status === 'not-found') notFound();
  const culture = lookup.culture;

  return (
    <>
      <script
        id='event-structured-data'
        type='application/ld+json'
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(createCultureEventStructuredData(culture, undefined, locale)),
        }}
      />
      <CultureDetailView culture={culture} />
    </>
  );
}
