import type { Locale } from '@/i18n/locale';
import { getKoreaDayTimestamp, getUtcDayTimestamp, toDateOrNull } from '@/utils/dateUtils';

/** Monday is 0. Holidays have no weekday, so they sort after Sunday. */
export const SHOWTIME_HOLIDAY = 7;

export interface ShowtimeGroup {
  days: number[];
  times: string[];
}

const WEEKDAYS = '월화수목금토일';
const ENGLISH_WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const TIME = '\\d{1,2}:\\d{2}';
const ENTRY = `(?:[${WEEKDAYS}]요일(?:\\s*~\\s*[${WEEKDAYS}]요일)?|HOL)\\s*\\(\\s*${TIME}(?:\\s*,\\s*${TIME})*\\s*\\)`;
const SCHEDULE_PATTERN = new RegExp(`^${ENTRY}(?:\\s*,\\s*${ENTRY})*$`);
const ENTRY_PATTERN = new RegExp(`(HOL|[${WEEKDAYS}])(?:요일)?(?:\\s*~\\s*([${WEEKDAYS}])요일)?\\s*\\(([^)]*)\\)`, 'g');

const getDays = (from: string, to?: string) => {
  if (from === 'HOL') return [SHOWTIME_HOLIDAY];

  const start = WEEKDAYS.indexOf(from);
  const length = to ? ((WEEKDAYS.indexOf(to) - start + 7) % 7) + 1 : 1;
  return Array.from({ length }, (_, offset) => (start + offset) % 7);
};

/**
 * Reads the performance source's weekly schedule, such as `화요일 ~ 금요일(20:00), HOL(15:00)`.
 * Anything written another way returns null and is shown as registered.
 */
export const parseShowtimes = (value?: string | null): ShowtimeGroup[] | null => {
  const text = (value ?? '').replace(/\s+/g, ' ').trim();
  if (!SCHEDULE_PATTERN.test(text)) return null;

  const groups: ShowtimeGroup[] = [];
  const seenDays = new Set<number>();
  for (const [, from, to, list] of Array.from(text.matchAll(ENTRY_PATTERN))) {
    const days = getDays(from, to);
    if (days.some(day => seenDays.has(day))) return null;
    days.forEach(day => seenDays.add(day));

    const times = list.split(',').map(time => time.trim());
    const same = groups.find(group => group.times.join() === times.join());
    if (same) same.days.push(...days);
    else groups.push({ days, times });
  }

  groups.forEach(group => group.days.sort((left, right) => left - right));
  return groups.sort((left, right) => left.days[0] - right.days[0]);
};

export const formatShowtimeDays = (days: number[], locale: Locale = 'ko') => {
  const names = locale === 'en' ? ENGLISH_WEEKDAYS : Array.from(WEEKDAYS);
  const runs: number[][] = [];
  for (const day of days.filter(day => day !== SHOWTIME_HOLIDAY)) {
    const run = runs[runs.length - 1];
    if (run && run[run.length - 1] === day - 1) run.push(day);
    else runs.push([day]);
  }

  const labels = runs.flatMap(run =>
    run.length > 2
      ? [`${names[run[0]]}${locale === 'en' ? '–' : '~'}${names[run[run.length - 1]]}`]
      : run.map(day => names[day])
  );
  if (days.includes(SHOWTIME_HOLIDAY)) labels.push(locale === 'en' ? 'Holidays' : '공휴일');

  return labels.join(locale === 'en' ? ', ' : '·');
};

/** The weekday of today in Korea, only while the event is running. */
export const getRunningWeekday = (
  startDate?: Date | string | null,
  endDate?: Date | string | null,
  referenceDate: Date = new Date()
): number | null => {
  const start = toDateOrNull(startDate);
  const end = toDateOrNull(endDate);
  const today = getKoreaDayTimestamp(referenceDate);
  if (!start || !end || today === null) return null;

  const startDay = getUtcDayTimestamp(start);
  const endDay = getUtcDayTimestamp(end);
  if (startDay === null || endDay === null || today < startDay || today > endDay) return null;

  return (new Date(today).getUTCDay() + 6) % 7;
};
