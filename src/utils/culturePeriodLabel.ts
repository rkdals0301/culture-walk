import type { Locale } from '@/i18n/locale';
import { getKoreaDayTimestamp, getUtcDayTimestamp, toDateOrNull } from '@/utils/dateUtils';

/** One date that matters now: the start for upcoming events, the end for the rest. */
export const formatCulturePeriodLabel = (
  startDate?: Date | string | null,
  endDate?: Date | string | null,
  referenceDate: Date = new Date(),
  locale: Locale = 'ko',
  { compact = false }: { compact?: boolean } = {}
): string | null => {
  const start = toDateOrNull(startDate);
  const end = toDateOrNull(endDate);
  const today = getKoreaDayTimestamp(referenceDate);
  if (!start || !end || today === null) return null;

  const startDay = getUtcDayTimestamp(start);
  const endDay = getUtcDayTimestamp(end);
  if (startDay === null || endDay === null) return null;

  const currentYear = new Date(today).getUTCFullYear();
  if (locale === 'en') {
    const formatEnglishDay = (date: Date) =>
      new Intl.DateTimeFormat('en-US', {
        month: 'short',
        day: 'numeric',
        year: date.getUTCFullYear() === currentYear ? undefined : 'numeric',
        timeZone: 'UTC',
      }).format(date);

    if (endDay < today) return `Ended ${formatEnglishDay(end)}`;
    if (startDay === endDay) return formatEnglishDay(start);
    return startDay > today ? `From ${formatEnglishDay(start)}` : `Until ${formatEnglishDay(end)}`;
  }

  const formatDay = (date: Date) => {
    const year = date.getUTCFullYear();
    if (compact) {
      const shortYear = year === currentYear ? '' : `${year % 100}.`;
      return `${shortYear}${date.getUTCMonth() + 1}.${date.getUTCDate()}`;
    }
    const prefix = year === currentYear ? '' : year === currentYear + 1 ? '내년 ' : `${year}년 `;
    return `${prefix}${date.getUTCMonth() + 1}월 ${date.getUTCDate()}일`;
  };

  if (endDay < today) return `${formatDay(end)} 종료`;
  if (startDay === endDay) return `${formatDay(start)} 하루`;
  if (startDay > today) return `${formatDay(start)}부터`;
  return compact ? `~${formatDay(end)}` : `${formatDay(end)}까지`;
};
