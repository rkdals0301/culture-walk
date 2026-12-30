import { formatClassification, formatRegionName } from '@/i18n/koreanNames';
import type { Locale } from '@/i18n/locale';
import {
  CULTURE_ENGLISH_TEXT_FIELDS,
  type CultureDisplayFields,
  type CultureEnglish,
  type CultureListItem,
} from '@/types/culture';
import { toDateOrNull } from '@/utils/dateUtils';

type CultureDisplayTextField = 'classification' | 'guName' | 'place';

const formatString = (
  object: Partial<Pick<CultureListItem, CultureDisplayTextField>>,
  keys: CultureDisplayTextField[],
  separator = ', '
): string => {
  return keys
    .map(key => object[key])
    .filter(val => typeof val === 'string' && val.trim().length > 0)
    .join(separator);
};

const toValidDate = (value: Date | string) => {
  return toDateOrNull(value);
};

const formatDate = (date: Date) => {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const formatEnglishDisplayDate = (start: Date, end: Date) => {
  const formatter = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
  const formattedStart = formatter.format(start);
  const formattedEnd = formatter.format(end);
  if (formattedStart === formattedEnd) return formattedStart;
  return start.getUTCFullYear() === end.getUTCFullYear()
    ? `${formattedStart.replace(/, \d+$/, '')} – ${formattedEnd}`
    : `${formattedStart} – ${formattedEnd}`;
};

const formatDisplayDate = (startDate: Date | string, endDate: Date | string, locale: Locale) => {
  const safeStartDate = toValidDate(startDate);
  const safeEndDate = toValidDate(endDate);
  if (!safeStartDate || !safeEndDate) return locale === 'en' ? 'Dates to be confirmed' : '날짜 확인 필요';
  if (locale === 'en') return formatEnglishDisplayDate(safeStartDate, safeEndDate);
  const formattedStartDate = formatDate(safeStartDate);
  const formattedEndDate = formatDate(safeEndDate);

  return formattedStartDate === formattedEndDate ? formattedStartDate : `${formattedStartDate} ~ ${formattedEndDate}`;
};

export type CulturePriceTone = 'free' | 'partial' | 'paid' | 'unknown';

type CultureDisplayInput = Omit<CultureListItem, 'startDate' | 'endDate' | 'en'> & {
  en?: CultureEnglish;
  startDate: Date | string;
  endDate: Date | string;
};

type CulturePriceInput = Pick<CultureListItem, 'isFree' | 'useFee'> &
  Partial<Pick<CultureDisplayFields, 'displayPrice'>>;

export const getCulturePriceTone = (culture: CulturePriceInput): CulturePriceTone => {
  const value = `${culture.isFree ?? ''} ${culture.displayPrice ?? ''} ${culture.useFee ?? ''}`.toLowerCase();
  const hasFree = /무료|free/i.test(value);
  const hasPaid = /유료|paid|[1-9][\d,]*\s*원/i.test(value);

  if (value.includes('부분 무료') || (hasFree && hasPaid)) return 'partial';
  if (hasFree) return 'free';
  if (hasPaid) return 'paid';
  return 'unknown';
};

const ENGLISH_PRICE_LABELS: Record<CulturePriceTone, string> = {
  free: 'Free',
  partial: 'Partly free',
  paid: 'Paid',
  unknown: 'Check price',
};

const HANGUL_PATTERN = /[가-힣]/;

/** Uses the English text where there is one. Everything else stays Korean instead of disappearing. */
const formatEnglishCulture = <T extends CultureDisplayInput>(culture: T): T & CultureDisplayFields => {
  const { en } = culture;
  const texts = Object.fromEntries(
    CULTURE_ENGLISH_TEXT_FIELDS.flatMap(field => (en?.texts?.[field] ? [[field, en.texts[field]]] : []))
  );
  const place = en?.place || (HANGUL_PATTERN.test(culture.place) ? '' : culture.place);

  return {
    ...culture,
    ...(culture.useFee?.trim() === '무료' ? { useFee: ENGLISH_PRICE_LABELS.free } : {}),
    ...texts,
    title: en?.title || culture.title,
    place: en?.place || culture.place,
    ...(en
      ? {
          original: {
            title: culture.title,
            place: culture.place,
            ...('placeInformation' in culture ? { placeInformation: String(culture.placeInformation ?? '') } : {}),
          },
        }
      : {}),
    displayDate: formatDisplayDate(culture.startDate, culture.endDate, 'en'),
    displayPlace: [formatClassification(culture.classification, 'en'), formatRegionName(culture.guName, 'en'), place]
      .filter(Boolean)
      .join(' / '),
    displayPrice: ENGLISH_PRICE_LABELS[getCulturePriceTone(culture)],
  };
};

export const formatCultureData = <T extends CultureDisplayInput>(
  cultures: T[],
  locale: Locale = 'ko'
): Array<T & CultureDisplayFields> => {
  if (locale === 'en') return cultures.map(formatEnglishCulture);

  return cultures.map(culture => {
    const displayPlace = formatString(culture, ['classification', 'guName', 'place'], ' / ');
    const displayPrice = (() => {
      if (culture.isFree === '무료' || culture.isFree === '부분 무료') return culture.isFree;
      if (culture.isFree === '유료') return '유료 · 요금 안내';
      if (culture.isFree === '요금 확인') return '요금 확인';
      if (culture.isFree === '정보 없음') return '요금 정보 확인';
      return culture.isFree;
    })();

    return {
      ...culture,
      displayDate: formatDisplayDate(culture.startDate, culture.endDate, 'ko'),
      displayPlace,
      displayPrice: displayPrice || '정보 없음',
    };
  });
};
