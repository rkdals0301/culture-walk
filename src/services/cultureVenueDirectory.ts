import { type GeoPoint, calculateDistanceMeters } from '@/utils/geo';

import { getVenueNames, normalizeVenueTitle } from './cultureAccessibilityMatch';
import { KOPIS_SOURCE_KEY_PREFIX } from './cultureIdentity';
import { fetchTourApiPage } from './cultureSyncSource';
import {
  type D1Binding,
  KOREA_LAT_MAX,
  KOREA_LAT_MIN,
  KOREA_LNG_MAX,
  KOREA_LNG_MIN,
  type TourApiConfig,
} from './cultureSyncTypes';
import { resolveRegionName } from './cultureTourApiMapper';
import { normalizeTourApiText } from './tourApiDetails';

/** Attractions such as parks, and cultural facilities. */
const CONTENT_TYPE_IDS = ['14', '12'];
const PAGE_SIZE = 1_000;
const PAGE_LIMIT = 30;
const DEADLINE_MS = 90_000;
const SAME_VENUE_METERS = 1_000;

export interface Venue extends GeoPoint {
  title: string;
  /** Region and district, such as "대구 수성구". */
  guName: string;
}

type TourPlaceItem = { title?: string; addr1?: string; mapx?: string; mapy?: string };

/**
 * Venues with a position we are allowed to store. Map services forbid keeping
 * their geocoding results, so public data has to supply the coordinates.
 */
export const fetchVenues = async (config: TourApiConfig, d1: D1Binding, areaCode?: string): Promise<Venue[]> => {
  const deadlineAt = Date.now() + DEADLINE_MS;
  const venues: Venue[] = [];
  for (const contentTypeId of CONTENT_TYPE_IDS) {
    let totalCount = 0;
    for (let pageNo = 1; pageNo === 1 || (pageNo - 1) * PAGE_SIZE < totalCount; pageNo += 1) {
      if (pageNo > PAGE_LIMIT) throw new Error(`장소 목록이 수집 한도를 넘었습니다. type=${contentTypeId}`);
      const page = await fetchTourApiPage<TourPlaceItem>(
        config,
        'areaBasedList2',
        { contentTypeId, ...(areaCode ? { areaCode } : {}), arrange: 'A', numOfRows: PAGE_SIZE, pageNo },
        1,
        { deadlineAt }
      );
      totalCount = page.totalCount;
      for (const item of page.items) {
        venues.push({
          title: normalizeTourApiText(item.title),
          guName: resolveRegionName(item.addr1) ?? '',
          lat: Number(item.mapy),
          lng: Number(item.mapx),
        });
      }
    }
  }

  const known = await d1
    .prepare(
      `SELECT DISTINCT place AS title, gu_name AS guName, lat, lng FROM cultures
       WHERE source_key GLOB '${KOPIS_SOURCE_KEY_PREFIX}*'
         AND place IS NOT NULL AND gu_name IS NOT NULL AND lat IS NOT NULL AND lng IS NOT NULL`
    )
    .all();
  venues.push(...((known.results ?? []) as unknown as Venue[]));

  return venues.filter(
    ({ lat, lng }) => lat >= KOREA_LAT_MIN && lat <= KOREA_LAT_MAX && lng >= KOREA_LNG_MIN && lng <= KOREA_LNG_MAX
  );
};

/** Finds venues of one region by name. A name shared by distant places is left unresolved. */
export const createVenueLocator = (venues: readonly Venue[], region: string) => {
  const byName = new Map<string, Venue[]>();
  for (const venue of venues) {
    if (venue.guName.split(' ')[0] !== region) continue;
    const name = normalizeVenueTitle(venue.title);
    // Sources disagree on the prefix: "대구 서구문화회관" and "서구문화회관".
    for (const key of Array.from(new Set([name, name.replace(new RegExp(`^${region}(?:광역시)?`), '')]))) {
      byName.set(key, [...(byName.get(key) ?? []), venue]);
    }
  }

  return (place: string): Venue | null => {
    for (const name of getVenueNames(place)) {
      const [first, ...others] = byName.get(name) ?? [];
      if (first && others.every(other => calculateDistanceMeters(first, other) <= SAME_VENUE_METERS)) return first;
    }
    return null;
  };
};
