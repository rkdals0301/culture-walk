import { type Locale, getTranslate } from '@/i18n/locale';
import { DAY_MILLISECONDS, getKoreaDayTimestamp, getUtcDayTimestamp, toDateOrNull } from '@/utils/dateUtils';

export type CultureTimingStatusVariant = 'ended' | 'urgent' | 'upcoming' | 'ongoing';

export interface CultureTimingStatus {
  text: string;
  variant: CultureTimingStatusVariant;
}

export const getCultureTimingStatus = (
  startDate?: Date | string | null,
  endDate?: Date | string | null,
  referenceDate: Date = new Date(),
  locale: Locale = 'ko'
): CultureTimingStatus | null => {
  if (!endDate) return null;

  const now = toDateOrNull(referenceDate);
  const hasStartDate = Boolean(startDate);
  const start = hasStartDate ? toDateOrNull(startDate) : null;
  const end = toDateOrNull(endDate);

  if (!now || !end || (hasStartDate && !start)) return null;

  const nowDay = getKoreaDayTimestamp(now);
  const startDay = start ? getUtcDayTimestamp(start) : null;
  const endDay = getUtcDayTimestamp(end);
  if (nowDay === null || endDay === null || (start && startDay === null)) return null;

  const t = getTranslate(locale);
  const diffDaysToEnd = (endDay - nowDay) / DAY_MILLISECONDS;

  if (diffDaysToEnd < 0) return { text: t('종료', 'Ended'), variant: 'ended' };
  if (diffDaysToEnd === 0) return { text: t('오늘 마감', 'Last day'), variant: 'urgent' };
  if (diffDaysToEnd <= 3)
    return {
      text: t(`D-${diffDaysToEnd} 마감임박`, diffDaysToEnd === 1 ? '1 day left' : `${diffDaysToEnd} days left`),
      variant: 'urgent',
    };

  if (start && startDay !== null && startDay > nowDay) {
    const diffDaysToStart = (startDay - nowDay) / DAY_MILLISECONDS;
    return {
      text: t(
        `D-${diffDaysToStart} 오픈예정`,
        diffDaysToStart === 1 ? 'Starts tomorrow' : `Starts in ${diffDaysToStart} days`
      ),
      variant: 'upcoming',
    };
  }

  return { text: t('진행중', 'On now'), variant: 'ongoing' };
};
