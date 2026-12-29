import { type GeoPoint, calculateDistanceMeters } from '@/utils/geo';

import { createTourApiSourceKey } from './cultureIdentity';

export interface AccessiblePlace extends GeoPoint {
  contentId: string;
  /** contentTypeId: 15 is an event, everything else is a place. */
  typeId: string;
  title: string;
  modifiedTime: string;
}

export interface AccessibilityCandidate extends GeoPoint {
  sourceKey: string;
  venue: string;
}

export interface AccessibilityMatch {
  basis: 'event' | 'venue';
  place: AccessiblePlace;
}

const EVENT_TYPE_ID = '15';
const MAX_VENUE_DISTANCE_METERS = 1_000;
const MIN_NAME_LENGTH = 3;
const MAX_VENUE_WORDS = 6;

const BRACKETED = /[([（【][^)\]）】]*[)\]）】]/g;
const VENUE_SEPARATORS = /[,·ㆍ/&~()[\]\n]|\s(?:및|와|과)\s/;
// Too large for one description to hold wherever the event takes place, such as a mountain, a stream or a district.
const AREA_NAME = /(?:산|봉|강|천|계곡)$|^[가-힣]{2,4}(?:동|읍|면|리|군|시|구|로|길)$/;

// A park's own entry describes its gates and car parks, not the hall inside it that the event uses.
const PARK_NAME = /공원$/;
// Every building of a campus would share one description.
const CAMPUS_NAME = /대학교$/;
const INDOOR_VENUE = /홀|센터|극장|경기장|체육관|미술관|박물관|아레나|돔|dome/i;
// Separate buildings whose name starts with the whole name of another venue nearby.
const SEPARATE_VENUES = [
  '국립정동극장세실',
  '서울역사박물관딜쿠샤',
  '서울역사박물관경교장',
  '서울역사박물관백인제가옥',
];

const normalizeName = (value: string) => value.replace(/[^가-힣A-Za-z0-9]/g, '').toLowerCase();

export const normalizeVenueTitle = (title: string) => normalizeName(title.replace(BRACKETED, ' '));

/** Every run of whole words, so "서울광장 야외무대" contains "서울광장" but "광안리 해변" never becomes "광안리해수욕장". */
export const getVenueNames = (venue: string) => {
  const names = new Set<string>();
  for (const segment of venue.split(VENUE_SEPARATORS)) {
    const words = segment.split(/\s+/).map(normalizeName).filter(Boolean);
    for (let start = 0; start < words.length; start += 1) {
      for (let end = start + 1; end <= Math.min(words.length, start + MAX_VENUE_WORDS); end += 1) {
        names.add(words.slice(start, end).join(''));
      }
    }
  }
  return Array.from(names)
    .filter(name => name.length >= MIN_NAME_LENGTH && !AREA_NAME.test(name))
    .sort((left, right) => right.length - left.length);
};

const isAnotherBuilding = (name: string, venue: string) =>
  CAMPUS_NAME.test(name) ||
  (PARK_NAME.test(name) && INDOOR_VENUE.test(venue)) ||
  SEPARATE_VENUES.some(
    separate => separate !== name && separate.startsWith(name) && normalizeName(venue).includes(separate)
  );

/** Wrong accessibility information can strand a visitor, so a venue needs both the same name and the same location. */
export const matchAccessiblePlaces = (
  places: readonly AccessiblePlace[],
  candidates: readonly AccessibilityCandidate[]
) => {
  const events = new Map<string, AccessiblePlace>();
  const venues = new Map<string, AccessiblePlace[]>();
  for (const place of places) {
    if (place.typeId === EVENT_TYPE_ID) {
      events.set(createTourApiSourceKey(place.contentId), place);
      continue;
    }
    const name = normalizeVenueTitle(place.title);
    const sameName = venues.get(name);
    if (sameName) sameName.push(place);
    else venues.set(name, [place]);
  }

  const matches = new Map<string, AccessibilityMatch>();
  for (const candidate of candidates) {
    const event = events.get(candidate.sourceKey);
    if (event) {
      matches.set(candidate.sourceKey, { basis: 'event', place: event });
      continue;
    }
    for (const name of getVenueNames(candidate.venue)) {
      if (isAnotherBuilding(name, candidate.venue)) continue;
      const nearest = (venues.get(name) ?? [])
        .map(place => ({ place, distance: calculateDistanceMeters(candidate, place) }))
        .filter(({ distance }) => distance <= MAX_VENUE_DISTANCE_METERS)
        .sort((left, right) => left.distance - right.distance)[0];
      if (!nearest) continue;
      matches.set(candidate.sourceKey, { basis: 'venue', place: nearest.place });
      break;
    }
  }
  return matches;
};
