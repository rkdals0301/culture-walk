import type { NewCultureRow } from '@/db/schema';
import { calculateDistanceMeters } from '@/utils/geo';

const SAME_VENUE_METERS = 1_000;
const MIN_PARTIAL_TITLE_LENGTH = 6;
const NON_WORD_PATTERN = new RegExp('[^\\p{L}\\p{N}]', 'gu');

/** Drops bracketed labels such as [서울], years, edition numbers and punctuation. */
export const normalizeCultureTitle = (title?: string | null) => {
  const compact = (value: string) =>
    value
      .toLowerCase()
      .replace(/(?:19|20)\d{2}\s*년?/g, '')
      .replace(/제?\s*\d+\s*회/g, '')
      .replace(NON_WORD_PATTERN, '');
  const value = title ?? '';
  return compact(value.replace(/\[[^\]]*\]|\([^)]*\)/g, ' ')) || compact(value);
};

const MIN_PLACE_LENGTH = 4;

const isSameVenue = (a: NewCultureRow, b: NewCultureRow) => {
  if (a.lat != null && a.lng != null && b.lat != null && b.lng != null) {
    return calculateDistanceMeters({ lat: a.lat, lng: a.lng }, { lat: b.lat, lng: b.lng }) <= SAME_VENUE_METERS;
  }
  // Some sources learn the position later. Until then the venue name decides.
  const [short, long] = [normalizeCultureTitle(a.place), normalizeCultureTitle(b.place)].sort(
    (left, right) => left.length - right.length
  );
  return short.length >= MIN_PLACE_LENGTH && long.includes(short);
};

const datesOverlap = (a: NewCultureRow, b: NewCultureRow) =>
  (a.startDate ?? '') <= (b.endDate ?? '') && (b.startDate ?? '') <= (a.endDate ?? '');

const isSamePlaceAndTime = (a: NewCultureRow, b: NewCultureRow) => datesOverlap(a, b) && isSameVenue(a, b);

const titlesMatch = (a: string, b: string) => {
  if (!a || !b) return false;
  if (a === b) return true;
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  return short.length >= MIN_PARTIAL_TITLE_LENGTH && long.includes(short);
};

/**
 * Removes rows already covered by the preferred source, and repeated
 * registrations inside the source itself. The same title at another venue
 * (a touring show) or in a separate period stays a separate event.
 */
export const excludeDuplicateCultures = (rows: readonly NewCultureRow[], preferredRows: readonly NewCultureRow[]) => {
  const preferred = preferredRows.map(row => ({ row, title: normalizeCultureTitle(row.title) }));
  const keptByTitle = new Map<string, NewCultureRow[]>();

  return rows.filter(row => {
    const title = normalizeCultureTitle(row.title);
    if (preferred.some(other => titlesMatch(title, other.title) && isSamePlaceAndTime(row, other.row))) return false;

    const sameTitle = keptByTitle.get(title) ?? [];
    if (title && sameTitle.some(other => isSamePlaceAndTime(row, other))) return false;
    keptByTitle.set(title, [...sameTitle, row]);
    return true;
  });
};
