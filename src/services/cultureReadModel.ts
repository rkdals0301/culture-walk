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
import { mapCultureRowToCulture } from '@/services/cultureService';
import type { D1Binding } from '@/services/cultureSyncTypes';
import { parseStoredTourApiDetails } from '@/services/tourApiDetails';
import type { Culture } from '@/types/culture';
import { getKoreaDateStartIso } from '@/utils/dateUtils';

export type CulturePublicReadSource = 'd1';

export interface CulturePublicReadResult {
  culture: Culture | null;
  source: CulturePublicReadSource | null;
  available: boolean;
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

/**
 * One event is a primary key lookup in D1, and Cloudflare Edge Cache in front
 * of it absorbs repeat visits.
 */
export const getCulturePublicRead = async (
  id: number,
  { d1 }: RuntimeDeps
): Promise<CulturePublicReadResult> => {
  if (!d1) return { culture: null, source: null, available: false };

  const readStartedAt = Date.now();
  try {
    const culture = await readCultureDetailFromD1(d1, id);
    return culture
      ? { culture, source: 'd1', available: true }
      : { culture: null, source: null, available: true };
  } catch (error) {
    logEvent('error', 'culture.detail.read_failed', { id, durationMs: Date.now() - readStartedAt }, error);
    return { culture: null, source: null, available: false };
  }
};
