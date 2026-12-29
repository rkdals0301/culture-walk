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

type TitledRow = { row: NewCultureRow; title: string };

/**
 * Finds rows whose title equals the given one, or contains it, or is contained in
 * it. Comparing thousands of titles with each other takes seconds, so titles are
 * looked up by their six-character pieces first: a title can only contain another
 * one when it has that title's first piece.
 */
export const createTitleLookup = (rows: readonly NewCultureRow[]) => {
  const byTitle = new Map<string, TitledRow[]>();
  const byFirstPiece = new Map<string, TitledRow[]>();
  const byAnyPiece = new Map<string, TitledRow[]>();
  const add = (map: Map<string, TitledRow[]>, key: string, entry: TitledRow) => {
    const entries = map.get(key);
    if (entries) entries.push(entry);
    else map.set(key, [entry]);
  };
  const getPieces = (title: string) =>
    new Set(
      Array.from({ length: Math.max(0, title.length - MIN_PARTIAL_TITLE_LENGTH + 1) }, (_, index) =>
        title.slice(index, index + MIN_PARTIAL_TITLE_LENGTH)
      )
    );

  for (const row of rows) {
    const title = normalizeCultureTitle(row.title);
    if (!title) continue;
    const entry = { row, title };
    add(byTitle, title, entry);
    const pieces = getPieces(title);
    if (pieces.size > 0) add(byFirstPiece, title.slice(0, MIN_PARTIAL_TITLE_LENGTH), entry);
    pieces.forEach(piece => add(byAnyPiece, piece, entry));
  }

  return (title: string, matches: (row: NewCultureRow) => boolean) => {
    if (!title) return false;
    if (byTitle.get(title)?.some(({ row }) => matches(row))) return true;
    if (title.length < MIN_PARTIAL_TITLE_LENGTH) return false;
    const containing = byAnyPiece.get(title.slice(0, MIN_PARTIAL_TITLE_LENGTH));
    if (containing?.some(other => other.title.includes(title) && matches(other.row))) return true;
    return Array.from(getPieces(title)).some(piece =>
      byFirstPiece.get(piece)?.some(other => title.includes(other.title) && matches(other.row))
    );
  };
};

/**
 * Removes rows already covered by the preferred source, and repeated
 * registrations inside the source itself. The same title at another venue
 * (a touring show) or in a separate period stays a separate event.
 */
export const excludeDuplicateCultures = (rows: readonly NewCultureRow[], preferredRows: readonly NewCultureRow[]) => {
  const hasPreferred = createTitleLookup(preferredRows);
  const keptByTitle = new Map<string, NewCultureRow[]>();

  return rows.filter(row => {
    const title = normalizeCultureTitle(row.title);
    if (hasPreferred(title, other => isSamePlaceAndTime(row, other))) return false;

    const sameTitle = keptByTitle.get(title);
    if (title && sameTitle?.some(other => isSamePlaceAndTime(row, other))) return false;
    if (sameTitle) sameTitle.push(row);
    else keptByTitle.set(title, [row]);
    return true;
  });
};
