import { getKoreaDayTimestamp, getUtcDayTimestamp, toDateOrNull } from '@/utils/dateUtils';

/** One date that matters now: the start for upcoming events, the end for the rest. */
export const formatCulturePeriodLabel = (
  startDate?: Date | string | null,
  endDate?: Date | string | null,
  referenceDate: Date = new Date()
): string | null => {
  const start = toDateOrNull(startDate);
  const end = toDateOrNull(endDate);
  const today = getKoreaDayTimestamp(referenceDate);
  if (!start || !end || today === null) return null;

  const startDay = getUtcDayTimestamp(start);
  const endDay = getUtcDayTimestamp(end);
  if (startDay === null || endDay === null) return null;

  const currentYear = new Date(today).getUTCFullYear();
  const formatDay = (date: Date) => {
    const year = date.getUTCFullYear();
    const prefix = year === currentYear ? '' : year === currentYear + 1 ? '내년 ' : `${year}년 `;
    return `${prefix}${date.getUTCMonth() + 1}월 ${date.getUTCDate()}일`;
  };

  if (endDay < today) return `${formatDay(end)} 종료`;
  if (startDay === endDay) return `${formatDay(start)} 하루`;
  return startDay > today ? `${formatDay(start)}부터` : `${formatDay(end)}까지`;
};
