import SavedCulturesView from '@/components/Saved/SavedCulturesView';
import { type Locale, getTranslate } from '@/i18n/locale';
import { createLanguageAlternates } from '@/utils/siteMetadata';

import type { Metadata } from 'next';

export const createSavedMetadata = (locale: Locale): Metadata => {
  const t = getTranslate(locale);
  return {
    title: t('찜한 행사', 'Saved events'),
    description: t(
      '이 브라우저에 찜해 둔 문화행사를 가까운 일정부터 확인하세요.',
      'The events you saved in this browser, soonest first.'
    ),
    alternates: createLanguageAlternates('/saved', locale),
    // The page only shows what is stored on the visitor's own device.
    robots: { index: false, follow: true },
  };
};

const SavedPage = (_props: { locale: Locale }) => <SavedCulturesView />;

export default SavedPage;
