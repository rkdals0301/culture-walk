import type { RuntimeDeps } from '@/server/runtimeTypes';
import { logEvent } from '@/server/structuredLog';
import {
  CULTURE_ACCESSIBILITY_JOIN,
  CULTURE_ACCESSIBILITY_SELECT,
  CULTURE_CONTENT_SELECT,
  CULTURE_DETAIL_SELECT,
  CULTURE_ENGLISH_JOIN,
  CULTURE_ENGLISH_SUMMARY_SELECT,
  toCultureAccessibility,
  toCultureContentRow,
  toCultureEnglish,
  toCultureTourApiDetailsRow,
} from '@/services/cultureD1Repository';
import { getCulturePublicListSnapshot } from '@/services/cultureList';
import { mapCultureListItemToCulture, mapCultureRowToCulture } from '@/services/cultureService';
import type { D1Binding } from '@/services/cultureSyncTypes';
import { parseStoredTourApiDetails } from '@/services/tourApiDetails';
import type { Culture, CultureListItem } from '@/types/culture';
import { getKoreaDateStartIso } from '@/utils/dateUtils';

export type CulturePublicReadSource = 'd1' | 'kv-read-model';

export interface CulturePublicReadResult {
  culture: Culture | null;
  source: CulturePublicReadSource | null;
  readModelAvailable: boolean;
}

const readCultureDetailFromD1 = async (d1: D1Binding, id: number) => {
  const result = await d1
    .prepare(
      `SELECT ${CULTURE_CONTENT_SELECT}, ${CULTURE_DETAIL_SELECT}, ${CULTURE_ENGLISH_SUMMARY_SELECT},
              english.texts_json AS "enTextsJson", ${CULTURE_ACCESSIBILITY_SELECT}
       FROM cultures
       LEFT JOIN culture_tour_api_details details
         ON details.source_key = cultures.source_key
        AND details.is_complete = 1
        AND details.source_modified_at IS cultures.registration_date
       ${CULTURE_ENGLISH_JOIN}
       ${CULTURE_ACCESSIBILITY_JOIN}
       WHERE cultures.id = ?
         AND cultures.is_active = 1
         AND cultures.end_date >= ?
       LIMIT 1`
    )
    .bind(id, getKoreaDateStartIso())
    .all();

  const row = result.results?.[0];
  if (!row) return null;

  const contentRow = toCultureContentRow(row);
  if (!contentRow) return null;
  const detailRow = toCultureTourApiDetailsRow(row);
  return mapCultureRowToCulture(
    contentRow,
    detailRow ? parseStoredTourApiDetails(detailRow) : undefined,
    toCultureEnglish(row),
    toCultureAccessibility(row)
  );
};

const listIndexByItems = new WeakMap<readonly CultureListItem[], Map<number, CultureListItem>>();

const findCultureListItemById = (items: readonly CultureListItem[], id: number) => {
  let byId = listIndexByItems.get(items);
  if (!byId) {
    byId = new Map(items.map(item => [item.id, item]));
    listIndexByItems.set(items, byId);
  }
  return byId.get(id) ?? null;
};

/**
 * One event is a primary key lookup in D1, and the edge cache in front of it
 * absorbs repeat visits, so details need no second copy in KV. When D1 fails,
 * the published list still supplies title, dates, venue and price.
 */
export const getCulturePublicRead = async (
  id: number,
  { cache, d1 }: RuntimeDeps
): Promise<CulturePublicReadResult> => {
  const snapshot = await getCulturePublicListSnapshot({ cache, d1 });
  const item = snapshot ? findCultureListItemById(snapshot.items, id) : null;

  // The published list is the source of truth for currently public events.
  // Once it is available, an ID outside the list is a definitive miss that
  // must not cost a D1 read.
  if (snapshot && !item) return { culture: null, source: null, readModelAvailable: true };

  if (d1) {
    const readStartedAt = Date.now();
    try {
      const culture = await readCultureDetailFromD1(d1, id);
      if (culture) return { culture, source: 'd1', readModelAvailable: Boolean(snapshot) };
    } catch (error) {
      logEvent('error', 'culture.detail.read_failed', { id, durationMs: Date.now() - readStartedAt }, error);
    }
  }

  return item
    ? { culture: mapCultureListItemToCulture(item), source: 'kv-read-model', readModelAvailable: true }
    : { culture: null, source: null, readModelAvailable: Boolean(snapshot) };
};
