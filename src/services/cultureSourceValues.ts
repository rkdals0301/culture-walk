import type { TourApiFestivalDetails } from '@/types/culture';
import { getCulturePriceTone } from '@/utils/cultureDisplayUtils';

import { decodeHtmlEntities, normalizeTourApiText } from './tourApiDetails';

/** Angle brackets around titles are quotation marks (<봄날>), not markup. */
export const toPlainText = (value?: string | null) =>
  decodeHtmlEntities(value ?? '')
    .replace(/\s+/g, ' ')
    .trim();

export const toDescription = (value?: string | null) =>
  normalizeTourApiText(decodeHtmlEntities(value ?? '').replace(/<([^<>a-zA-Z/!][^<>]*)>/g, '〈$1〉'));

/** The free/paid flag is more reliable than the free-form fee text (빈 값, "없음", "R석 8만원"). */
export const combineFee = (flagValue?: string | null, textValue?: string | null) => {
  const text = toDescription(textValue).replace(/^없음$/, '');
  const flag = flagValue?.trim();
  if (flag !== '무료' && flag !== '유료') return text;
  if (!text) return flag;
  const tone = getCulturePriceTone({ isFree: '', useFee: text });
  return tone === 'unknown' || (flag === '무료' && tone === 'paid') ? `${flag} · ${text}` : text;
};

/**
 * The registration date also decides whether stored details are stale, but
 * these sources do not say when an event was edited. The time of day is derived
 * from the content so that edited fees, hours or links are picked up.
 */
export const toRevisionDate = (registeredAt: string, details: TourApiFestivalDetails) => {
  const content = JSON.stringify(details);
  let hash = 0;
  for (let index = 0; index < content.length; index += 1) hash = (hash * 31 + content.charCodeAt(index)) >>> 0;
  return new Date(Date.parse(registeredAt) + (hash % 86_400_000)).toISOString();
};
