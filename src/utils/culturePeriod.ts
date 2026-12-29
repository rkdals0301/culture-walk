import { DAY_MILLISECONDS, getKoreaDayTimestamp } from '@/utils/dateUtils';

export type CulturePeriodKey = 'all' | 'today' | 'weekend' | 'month';

export interface CultureDateRange {
  dateFrom: string | null;
  dateTo: string | null;
}

export const CULTURE_PERIOD_OPTIONS: ReadonlyArray<{ key: CulturePeriodKey; label: string; labelEn: string }> = [
  { key: 'all', label: '전체 일정', labelEn: 'Any date' },
  { key: 'today', label: '오늘', labelEn: 'Today' },
  { key: 'weekend', label: '이번 주말', labelEn: 'This weekend' },
  { key: 'month', label: '이번 달', labelEn: 'This month' },
];

export const isCulturePeriodKey = (value: unknown): value is CulturePeriodKey =>
  CULTURE_PERIOD_OPTIONS.some(option => option.key === value);

const toDateKey = (timestamp: number) => new Date(timestamp).toISOString().slice(0, 10);

/** Accepts only real calendar dates in YYYY-MM-DD form. */
export const normalizeDateKey = (value: string | null | undefined): string | null => {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const timestamp = Date.parse(`${value}T00:00:00.000Z`);
  return Number.isFinite(timestamp) && toDateKey(timestamp) === value ? value : null;
};

export const getKoreaTodayKey = (now: Date = new Date()) => toDateKey(getKoreaDayTimestamp(now) ?? now.getTime());

/**
 * Resolve a relative period to Korean calendar dates. The resolved dates, not
 * the relative name, are sent to the API: its responses stay in the edge cache
 * for hours, so a cached "today" would still show yesterday after midnight.
 */
export const getCulturePeriodRange = (period: CulturePeriodKey, now: Date = new Date()): CultureDateRange => {
  const today = getKoreaDayTimestamp(now);
  if (period === 'all' || today === null) return { dateFrom: null, dateTo: null };

  if (period === 'today') return { dateFrom: toDateKey(today), dateTo: toDateKey(today) };

  if (period === 'weekend') {
    const weekday = new Date(today).getUTCDay();
    const sunday = weekday === 0 ? today : today + (7 - weekday) * DAY_MILLISECONDS;
    // On Sunday only today is left of the weekend.
    const from = weekday === 0 ? today : sunday - DAY_MILLISECONDS;
    return { dateFrom: toDateKey(from), dateTo: toDateKey(sunday) };
  }

  const date = new Date(today);
  return {
    dateFrom: toDateKey(today),
    dateTo: toDateKey(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)),
  };
};
