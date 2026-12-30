import type { FormattedCultureDetail } from '@/types/culture';

const CULTURE_PLACEHOLDER_VALUES = new Set(['-', '없음', '정보 없음', '정보없음', '미정', 'n/a', 'na', 'null']);

export const normalizeCultureContent = (value?: string | null) => (value ?? '').replace(/\s+/g, ' ').trim();

export const formatCultureDetailText = (value?: string | null) => {
  const normalized = (value ?? '').replace(/\r/g, '').trim();
  if (!normalized) return '';

  return normalized
    .replace(/[ \t]*※[ \t]*/g, '\n※ ')
    .replace(/([^\n])\s*-\s+(?=[가-힣A-Z]|\d{1,2}:)/g, (match, prefix: string, offset: number, source: string) => {
      const before = source.slice(0, offset + prefix.length);
      const after = source.slice(offset + match.length);
      const isTimeRange = /\d{1,2}:\d{2}\s*$/.test(before) && /^\d{1,2}:/.test(after);
      return isTimeRange ? match : `${prefix}\n- `;
    })
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
};

export const hasMeaningfulCultureValue = (value?: string | null) => {
  const normalized = normalizeCultureContent(value);
  return normalized.length > 0 && !CULTURE_PLACEHOLDER_VALUES.has(normalized.toLowerCase());
};

const CULTURE_TIME_RANGE_PATTERN = /\d{1,2}:\d{2}\s*(?:~|〜|-)\s*\d{1,2}:\d{2}/;

export const isCultureTimeRange = (value?: string | null) => CULTURE_TIME_RANGE_PATTERN.test(value ?? '');

export const getCultureTiming = (
  culture: Pick<FormattedCultureDetail, 'eventTime' | 'duration'>
): { eventTime: string; duration: string } => {
  const eventTime = hasMeaningfulCultureValue(culture.eventTime) ? normalizeCultureContent(culture.eventTime) : '';
  const duration = hasMeaningfulCultureValue(culture.duration) ? normalizeCultureContent(culture.duration) : '';

  if (!eventTime && isCultureTimeRange(duration)) return { eventTime: duration, duration: '' };
  if (isCultureTimeRange(duration)) return { eventTime, duration: '' };

  return { eventTime, duration };
};

const compactCultureContent = (value?: string | null) =>
  normalizeCultureContent(value)
    .toLowerCase()
    .replace(/[^\w가-힣]/g, '');

const getProgramContentParts = (value: string) =>
  value
    .split(/[\n\/:]+/)
    .map(compactCultureContent)
    .filter(part => part.length >= 4)
    .filter(part => !/^(?:\d+)?(?:주요|부대|메인|소비자참여)프로그램$/.test(part));

export const isCultureProgramRedundant = (overview?: string | null, program?: string | null) => {
  const normalizedOverview = compactCultureContent(overview);
  const normalizedProgram = compactCultureContent(program);
  if (!normalizedOverview || !normalizedProgram) return false;
  if (normalizedOverview === normalizedProgram) return true;
  if (normalizedOverview.includes(normalizedProgram) || normalizedProgram.includes(normalizedOverview)) return true;

  const hasScheduleFacts = /\d{1,2}(?:[./-]\d{1,2}){1,2}|\d{1,2}:\d{2}|\d+\s*(?:회차|일차|부)\b/.test(program ?? '');
  if (hasScheduleFacts) return false;

  const parts = getProgramContentParts(program ?? '');
  if (parts.length < 3 || normalizedOverview.length <= normalizedProgram.length * 1.35) return false;

  const matchedParts = parts.filter(part => normalizedOverview.includes(part)).length;
  return matchedParts / parts.length >= 0.5;
};

export type CultureContactSegment = { type: 'text' | 'phone'; value: string };

const CULTURE_PHONE_PATTERN = /(?:0\d{1,2}(?:(?:[-.\s])\d{3,4}){1,2}|0\d{8,9}|1\d{3}[-.\s]\d{4})/g;

export const splitCultureContact = (value?: string | null): CultureContactSegment[] => {
  const text = value ?? '';
  if (!text) return [];

  const segments: CultureContactSegment[] = [];
  let lastIndex = 0;
  CULTURE_PHONE_PATTERN.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = CULTURE_PHONE_PATTERN.exec(text)) !== null) {
    const index = match.index ?? 0;
    if (index > lastIndex) segments.push({ type: 'text', value: text.slice(lastIndex, index) });
    segments.push({ type: 'phone', value: match[0].replace(/[.\s]/g, '-') });
    lastIndex = index + match[0].length;
  }
  CULTURE_PHONE_PATTERN.lastIndex = 0;

  if (lastIndex < text.length) segments.push({ type: 'text', value: text.slice(lastIndex) });
  return segments;
};

export const getUniqueCultureAdditionalInformation = (
  information: FormattedCultureDetail['additionalInformation'],
  comparedTexts: Array<string | null | undefined> = []
) => {
  const seen = new Set(comparedTexts.map(normalizeCultureContent).filter(Boolean));

  return (information ?? []).filter(item => {
    const text = normalizeCultureContent(item.text);
    if (!hasMeaningfulCultureValue(text) || seen.has(text)) return false;

    seen.add(text);
    return true;
  });
};

const CULTURE_DETAIL_SIGNATURE_FIELDS = [
  'id',
  'title',
  'classification',
  'guName',
  'displayDate',
  'displayPrice',
  'place',
  'useFee',
  'useTarget',
  'organizationName',
  'eventTime',
  'duration',
  'address',
  'mainImage',
  'homepageAddress',
  'homepageDetailAddress',
  'overview',
  'programIntroduction',
  'bookingPlace',
  'placeInformation',
  'contact',
  'festivalGrade',
  'discountInformation',
  'additionalInformation',
  'additionalImages',
] as const satisfies readonly (keyof FormattedCultureDetail)[];

export const createCultureDetailSignature = (culture?: Partial<FormattedCultureDetail> | null) =>
  JSON.stringify(CULTURE_DETAIL_SIGNATURE_FIELDS.map(field => culture?.[field] ?? null));

const REGION_PREFIX_PATTERN = /^(서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충청|충북|충남|전라|전북|전남|경상|경북|경남|제주)[가-힣]*\s/;
const NUMBERED_PLACE_PATTERN = /\s[가-힣0-9.·]*(로|길|동|가|리|구|군|읍|면)\s*\d/;

/** Source lists often put the venue name where an address belongs, so only a numbered address counts. */
export const isStreetAddress = (value: string) =>
  REGION_PREFIX_PATTERN.test(value.trim()) && NUMBERED_PLACE_PATTERN.test(value.trim());

export interface CultureTextSegment {
  type: 'text' | 'link';
  value: string;
}

/** Splits registered text so that web addresses can be shown as links instead of raw strings. */
export const splitTextLinks = (value: string): CultureTextSegment[] =>
  value
    .split(/(https?:\/\/[^\s<>"'()\[\]]+)/i)
    .map((part, index): CultureTextSegment => ({ type: index % 2 ? 'link' : 'text', value: index % 2 ? part : part.trim() }))
    .filter(segment => segment.value);
