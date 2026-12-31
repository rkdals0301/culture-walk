'use client';

import { useI18n } from '@/i18n/useI18n';
import { formatCultureDetailText } from '@/utils/cultureUtils';
import { SHOWTIME_HOLIDAY, formatShowtimeDays, getRunningWeekday, parseShowtimes } from '@/utils/cultureShowtimes';

import { useEffect, useState } from 'react';

import clsx from 'clsx';

interface CultureShowtimesProps {
  eventTime: string;
  startDate: Date | string;
  endDate: Date | string;
}

/** A weekly schedule becomes rows of times; anything else stays as registered. */
const CultureShowtimes = ({ eventTime, startDate, endDate }: CultureShowtimesProps) => {
  const { locale, t } = useI18n();
  const groups = parseShowtimes(eventTime);
  // Decided after mount: a cached page may have been rendered on another day.
  const [today, setToday] = useState<number | null>(null);

  useEffect(() => {
    setToday(getRunningWeekday(startDate, endDate));
  }, [startDate, endDate]);

  if (!groups) {
    return (
      <p className='whitespace-pre-line break-words font-bold'>
        {formatCultureDetailText(eventTime).replace(/HOL(?=\s*\()/g, t('공휴일', 'Holidays'))}
      </p>
    );
  }

  const hasHolidayTimes = groups.length > 1 && groups.some(group => group.days.includes(SHOWTIME_HOLIDAY));

  return (
    <>
      <ul>
        {groups.map(({ days, times }) => {
          const isToday = today !== null && days.includes(today);
          return (
            <li key={days.join()} className='grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-2 py-1'>
              <span className={clsx('font-bold', !isToday && 'text-[var(--color-text-secondary)]')}>
                {formatShowtimeDays(days, locale)}
                {isToday && (
                  <span className='block text-xs font-extrabold text-[var(--color-accent-text)]'>{t('오늘', 'Today')}</span>
                )}
              </span>
              <span className='flex flex-wrap gap-1.5'>
                {times.map(time => (
                  <span key={time} className={clsx('walk-time', isToday && 'walk-badge-urgent')}>
                    {time}
                  </span>
                ))}
              </span>
            </li>
          );
        })}
      </ul>
      {hasHolidayTimes && (
        <p className='mt-1 text-xs text-[var(--color-text-secondary)]'>
          {t('공휴일에는 공휴일 회차를 확인하세요.', 'On public holidays, check the holiday times.')}
        </p>
      )}
    </>
  );
};

export default CultureShowtimes;
