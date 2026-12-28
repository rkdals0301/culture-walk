import { type Locale, getTranslate, localizePath } from '@/i18n/locale';
import type { FormattedCultureDetail } from '@/types/culture';
import { getCultureDetailViewModel } from '@/utils/cultureDetailViewModel';
import { getKoreaTodayKey, normalizeDateKey } from '@/utils/culturePeriod';
import { DAY_MILLISECONDS } from '@/utils/dateUtils';
import { SITE_URL } from '@/utils/siteMetadata';

const toDateKey = (value: Date | string) => new Date(value).toISOString().slice(0, 10);
const toCompactDate = (dateKey: string) => dateKey.replaceAll('-', '');
const getNextDateKey = (dateKey: string) => toDateKey(new Date(Date.parse(dateKey) + DAY_MILLISECONDS));

/** Dates a visitor can still choose, or null once the event has ended. */
export const getCultureVisitDates = (
  culture: Pick<FormattedCultureDetail, 'startDate' | 'endDate'>,
  now: Date = new Date()
) => {
  const start = toDateKey(culture.startDate);
  const end = toDateKey(culture.endDate);
  const today = getKoreaTodayKey(now);
  if (end < today) return null;
  return { min: start > today ? start : today, max: end };
};

export const isCultureVisitDate = (
  culture: Pick<FormattedCultureDetail, 'startDate' | 'endDate'>,
  value: string | null
): value is string =>
  normalizeDateKey(value) !== null &&
  (value as string) >= toDateKey(culture.startDate) &&
  (value as string) <= toDateKey(culture.endDate);

const getCalendarFields = (culture: FormattedCultureDetail, locale: Locale) => {
  const t = getTranslate(locale);
  const { displayFee, eventTime, fullAddress, venueName } = getCultureDetailViewModel(culture, locale);
  const url = `${SITE_URL}${localizePath(`/cultures/${culture.id}`, locale)}`;
  return {
    url,
    title: culture.title,
    location: fullAddress && fullAddress !== venueName ? `${venueName}, ${fullAddress}` : venueName,
    description: [
      `${t('행사 기간', 'Dates')}: ${culture.displayDate}`,
      eventTime ? `${t('운영 시간', 'Hours')}: ${eventTime}` : '',
      `${t('관람료', 'Admission')}: ${displayFee}`,
      url,
    ]
      .filter(Boolean)
      .join('\n'),
  };
};

// Event hours are free text in the source data, so the visit is an all-day entry.
export const createGoogleCalendarUrl = (culture: FormattedCultureDetail, visitDate: string, locale: Locale = 'ko') => {
  const { title, location, description } = getCalendarFields(culture, locale);
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${toCompactDate(visitDate)}/${toCompactDate(getNextDateKey(visitDate))}`,
    location,
    details: description,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
};

const escapeIcsText = (value: string) =>
  value
    .replace(/\\/g, '\\\\')
    .replace(/([;,])/g, '\\$1')
    .replace(/\r\n|\r|\n/g, '\\n');

/** RFC 5545 limits a content line to 75 octets; continuation lines start with a space. */
const foldIcsLine = (line: string) => {
  const encoder = new TextEncoder();
  const lines: string[] = [];
  let current = '';
  let bytes = 0;
  for (const character of line) {
    const size = encoder.encode(character).length;
    if (bytes + size > 75) {
      lines.push(current);
      current = ' ';
      bytes = 1;
    }
    current += character;
    bytes += size;
  }
  return [...lines, current].join('\r\n');
};

export const createCultureIcs = (
  culture: FormattedCultureDetail,
  visitDate: string,
  now: Date = new Date(),
  locale: Locale = 'ko'
) => {
  const { url, title, location, description } = getCalendarFields(culture, locale);
  const stamp = now.toISOString().replace(/[-:]|\.\d{3}/g, '');

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//culture-walk//KO',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:culture-${culture.id}-${visitDate}@${new URL(SITE_URL).hostname}`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${toCompactDate(visitDate)}`,
    `DTEND;VALUE=DATE:${toCompactDate(getNextDateKey(visitDate))}`,
    `SUMMARY:${escapeIcsText(title)}`,
    `LOCATION:${escapeIcsText(location)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    `URL:${url}`,
    'TRANSP:TRANSPARENT',
    // 15 hours before the all-day entry starts: 09:00 on the previous day.
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(title)}`,
    'TRIGGER:-PT15H',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ]
    .map(foldIcsLine)
    .join('\r\n');
};
