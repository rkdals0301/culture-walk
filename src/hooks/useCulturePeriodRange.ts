import { type CultureDateRange, type CulturePeriodKey, getCulturePeriodRange, getKoreaTodayKey } from '@/utils/culturePeriod';

import { useMemo, useSyncExternalStore } from 'react';

const subscribe = (listener: () => void) => {
  document.addEventListener('visibilitychange', listener);
  window.addEventListener('focus', listener);
  return () => {
    document.removeEventListener('visibilitychange', listener);
    window.removeEventListener('focus', listener);
  };
};

const getToday = () => getKoreaTodayKey();

/** Follows the Korean date when the visitor comes back to a tab left open overnight. */
export const useCulturePeriodRange = (period: CulturePeriodKey): CultureDateRange => {
  const today = useSyncExternalStore(subscribe, getToday, getToday);
  return useMemo(() => getCulturePeriodRange(period, new Date(`${today}T00:00:00+09:00`)), [period, today]);
};
