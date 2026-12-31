import { type Locale, getTranslate } from '@/i18n/locale';
import type { FormattedCultureDetail } from '@/types/culture';
import {
  formatCultureDetailText,
  getCulturePriceTone,
  getCultureTiming,
  getUniqueCultureAdditionalInformation,
  hasMeaningfulCultureValue,
  isCultureProgramRedundant,
  isStreetAddress,
  normalizeCultureContent,
  splitCultureContact,
} from '@/utils/cultureUtils';

export const getCultureDetailViewModel = (culture: FormattedCultureDetail, locale: Locale = 'ko') => {
  const t = getTranslate(locale);
  const imageList: string[] = [];
  if (culture.mainImage && !culture.mainImage.includes('/assets/images/logo')) imageList.push(culture.mainImage);
  for (const image of culture.additionalImages ?? []) {
    if (image.url && !imageList.includes(image.url)) imageList.push(image.url);
  }

  const priceTone = getCulturePriceTone(culture);
  const timing = getCultureTiming(culture);
  // Performance sources write "facility (hall)", repeating the name when the two are the same.
  const venueName = (
    hasMeaningfulCultureValue(culture.place)
      ? normalizeCultureContent(culture.place)
      : normalizeCultureContent(culture.guName)
  ).replace(/^(.+?) \(\1\s*\)$/, '$1');
  const guide = hasMeaningfulCultureValue(culture.placeInformation) ? culture.placeInformation : '';
  const registeredGuide = normalizeCultureContent(culture.original?.placeInformation ?? culture.placeInformation);
  const registeredAddress = hasMeaningfulCultureValue(culture.address) ? normalizeCultureContent(culture.address) : '';
  // Performance sources register the street address as the venue guide.
  const guideIsAddress = isStreetAddress(registeredGuide);
  const address = guideIsAddress ? registeredGuide : isStreetAddress(registeredAddress) ? registeredAddress : '';
  const fullAddress = address || venueName;

  return {
    imageList,
    priceTone,
    ...timing,
    venueName,
    address,
    fullAddress,
    hasSeparateAddress: Boolean(address) && address !== normalizeCultureContent(culture.place),
    placeGuide: guideIsAddress ? '' : guide,
    displayFee: hasMeaningfulCultureValue(culture.useFee)
      ? formatCultureDetailText(culture.useFee)
      : hasMeaningfulCultureValue(culture.displayPrice)
        ? formatCultureDetailText(culture.displayPrice)
        : priceTone === 'free'
          ? t('무료', 'Free')
          : t('요금 정보 확인', 'Check price'),
    contactSegments: splitCultureContact(culture.contact),
    hasOverview: hasMeaningfulCultureValue(culture.overview),
    hasProgram:
      hasMeaningfulCultureValue(culture.programIntroduction) &&
      !isCultureProgramRedundant(culture.overview, culture.programIntroduction),
    visibleAdditionalInformation: getUniqueCultureAdditionalInformation(culture.additionalInformation, [
      culture.overview,
      culture.programIntroduction,
    ]),
  };
};

export type CultureDetailViewModel = ReturnType<typeof getCultureDetailViewModel>;
