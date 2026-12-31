import { getCulturePriceTone } from '@/utils/cultureDisplayUtils';
import type { CultureDateRange } from '@/utils/culturePeriod';
import { toDateOrNull } from '@/utils/dateUtils';

export type SavedFilterKey = 'all' | 'today' | 'weekend' | 'free';

interface FilterableCulture {
  startDate: Date | string;
  endDate: Date | string;
  isFree: string;
  useFee: string;
}

const toDateKey = (value: Date | string) => toDateOrNull(value)?.toISOString().slice(0, 10) ?? null;

/** Whether the event runs on any day of the range. Event dates are calendar days stored at UTC midnight. */
export const runsDuring = (culture: FilterableCulture, { dateFrom, dateTo }: CultureDateRange) => {
  const start = toDateKey(culture.startDate);
  const end = toDateKey(culture.endDate);
  if (!start || !end) return false;
  return (!dateTo || start <= dateTo) && (!dateFrom || end >= dateFrom);
};

export const filterSavedCultures = <T extends FilterableCulture>(
  cultures: readonly T[],
  ranges: { today: CultureDateRange; weekend: CultureDateRange }
): Record<SavedFilterKey, T[]> => ({
  all: [...cultures],
  today: cultures.filter(culture => runsDuring(culture, ranges.today)),
  weekend: cultures.filter(culture => runsDuring(culture, ranges.weekend)),
  free: cultures.filter(culture => getCulturePriceTone(culture) === 'free'),
});
